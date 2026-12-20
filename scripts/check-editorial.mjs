import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(fs.readFileSync(path.join(root, "content/editorial/site.json"), "utf8"));
const content = JSON.parse(fs.readFileSync(path.join(root, "lib/generated-content.json"), "utf8"));
const documents = new Map([
  ...content.cases.map((item) => [`/cases/${item.slug}`, item]),
  ...content.updates.map((item) => [`/community/updates/${item.slug}`, item]),
  ...content.startArticles.map((item) => [`/start/${item.slug}`, item]),
]);
function unique(items, key) { assert.equal(new Set(items.map((item) => item[key])).size, items.length, `Duplicate ${key}`); }
unique(data.articles, "href"); unique(data.paths, "id"); unique(data.toolkits, "id");
for (const item of data.articles) {
  assert.ok(documents.has(item.href), `Unknown reading: ${item.href}`);
  assert.ok(["源码研究", "SDK 实验", "CLI 实验", "工具实践", "方法指南"].includes(item.kind), `Unknown reading kind: ${item.kind}`);
  assert.ok(item.scope && item.outcome && item.description, `Incomplete reading: ${item.href}`);
}
for (const item of data.paths) {
  assert.ok(/^[a-z-]+$/.test(item.id), `Invalid path id: ${item.id}`);
  for (const href of item.links) assert.ok(documents.has(href), `Unknown path reference: ${href}`);
}
for (const pack of data.toolkits) {
  assert.match(pack.id, /^[a-z][a-z0-9-]*$/, "Invalid toolkit anchor");
  assert.ok(["任务模板", "只读工具", "复现实验"].includes(pack.category), `Unknown toolkit category: ${pack.category}`);
  const source = documents.get(pack.source);
  assert.ok(source, `Unknown toolkit source: ${pack.source}`);
  assert.ok(pack.environment && pack.files.length, `Incomplete toolkit: ${pack.id}`);
  for (const file of pack.files) {
    assert.ok(file.href.startsWith("/templates/") && !file.href.includes(".."), `Invalid artifact path: ${file.href}`);
    assert.ok(fs.statSync(path.join(root, "public", file.href)).isFile(), `Missing artifact: ${file.href}`);
    const linked = pack.source.startsWith("/cases/")
      ? source.templateLinks?.includes(file.href)
      : source.markdown.includes(file.href);
    assert.ok(linked, `Artifact absent from source guide: ${file.href}`);
  }
}
unique(data.practice, "id");
unique(data.practice, "href");
assert.ok(data.practice.length > 0, "No practice tasks");
assert.equal(new Set(data.picks).size, data.picks.length, "Duplicate homepage reading");
for (const href of data.picks) assert.ok(data.articles.some(item => item.href === href), `Unknown pick: ${href}`);
for (const item of data.practice) {
  assert.match(item.id, /^[a-z][a-z-]*$/);
  assert.ok(data.picks.includes(item.href) && data.paths.some(p => p.links.includes(item.href)), `Unlisted task: ${item.id}`);
  assert.ok(item.label && item.title && item.caption && item.result && item.note && item.action, `Incomplete preview: ${item.id}`);
  assert.ok(item.rows.length && item.rows.every(row => row.length === 3 && row.every(Boolean)), `Invalid preview rows: ${item.id}`);
  assert.ok(data.toolkits.some(pack => pack.source === item.href && pack.files.some(file => file.href === item.task)), `Missing task download: ${item.id}`);
  assert.equal(content.practicePrompts[item.id], fs.readFileSync(path.join(root, "public", item.task), "utf8").trim());
}
console.log(`Editorial index valid: ${data.articles.length} readings, ${data.paths.length} paths, ${data.toolkits.length} toolkits.`);
