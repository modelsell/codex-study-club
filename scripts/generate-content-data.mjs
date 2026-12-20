import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";
import MarkdownIt from "markdown-it";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const contentRoot = path.join(root, "content");
const outputPath = path.join(root, "lib", "generated-content.json");

function listMarkdownFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return listMarkdownFiles(fullPath);
    return entry.isFile() && entry.name.endsWith(".md") ? [fullPath] : [];
  });
}

function listHtmlFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".html")) return [];
    return [path.join(directory, entry.name)];
  });
}

function getHtmlMetadata(html, filePath) {
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim();
  const description = html.match(
    /<meta\s+[^>]*name=["']description["'][^>]*content=["']([^"']*)["'][^>]*>/i,
  )?.[1]?.trim();

  return {
    title: title || path.basename(filePath, path.extname(filePath)),
    description: description || "行业趋势、组织方法与战略判断的深度解读。",
  };
}

function parseMarkdown(filePath) {
  const parsed = matter(fs.readFileSync(filePath, "utf8"));
  const heading = parsed.content.match(/^#\s+(.+)$/m)?.[1]?.trim();
  return {
    data: parsed.data,
    title: String(parsed.data.title || heading || path.basename(filePath, ".md")),
    markdown: parsed.content.replace(/^#\s+.+(?:\r?\n)+/m, ""),
  };
}

const caseMarkdown = new MarkdownIt({ html: true });

// Index actual links, including raw download anchors. Rendering first keeps code
// samples escaped, and a per-case set preserves references shared across guides.
function caseTemplateLinks(markdown) {
  if (!markdown.includes("/templates/")) return undefined;
  const html = caseMarkdown.render(markdown).replace(/<!--[\s\S]*?-->/g, "");
  const links = new Set();
  for (const match of html.matchAll(/<a\b[^>]*?\shref\s*=\s*["']?(\/templates\/[^"'?#\s>]+)/gi)) {
    links.add(match[1]);
  }
  return links.size ? [...links] : undefined;
}

function readCases() {
  return listMarkdownFiles(path.join(contentRoot, "cases"))
    .map((filePath) => {
      const parsed = parseMarkdown(filePath);
      const slug = path.basename(filePath, ".md");
      const firstImage = parsed.markdown.match(/!\[[^\]]*\]\((\/[^)]+)\)/)?.[1];
      const checkedInBody = parsed.markdown.match(/最后核对日期[：:]\s*(\d{4}-\d{2}-\d{2})/)?.[1];
      return {
        slug,
        title: parsed.title,
        summary: String(parsed.data.description || parsed.data.summary || "Codex 实战案例"),
        category: path.basename(path.dirname(filePath)),
        templateLinks: caseTemplateLinks(parsed.markdown),
        markdown: parsed.markdown,
        cover: parsed.data.cover ? String(parsed.data.cover) : firstImage,
        imageAlt: parsed.data.imageAlt ? String(parsed.data.imageAlt) : parsed.title,
        level: parsed.data.level ? String(parsed.data.level) : undefined,
        surface: parsed.data.surface ? String(parsed.data.surface) : undefined,
        duration: parsed.data.duration ? String(parsed.data.duration) : undefined,
        checkedAt: parsed.data.checkedAt ? String(parsed.data.checkedAt) : checkedInBody,
        number: /^(0[1-9]|1[0-7])-/.test(slug) ? slug.slice(0, 2) : undefined,
      };
    })
    .sort((a, b) => Number(Boolean(a.number)) - Number(Boolean(b.number)) || a.slug.localeCompare(b.slug));
}

function readUpdates() {
  return listMarkdownFiles(path.join(contentRoot, "community-updates"))
    .map((filePath) => {
      const parsed = parseMarkdown(filePath);
      const date = String(parsed.data.date || "2026-07-20");
      return {
        slug: path.basename(filePath, ".md"),
        title: parsed.title,
        excerpt: String(parsed.data.excerpt || parsed.data.description || "社群动态"),
        date,
        displayDate: String(parsed.data.displayDate || date.slice(5).replace("-", ".")),
        topics: Array.isArray(parsed.data.topics) ? parsed.data.topics.map(String) : [],
        markdown: parsed.markdown,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

function readTutorials() {
  return listMarkdownFiles(path.join(contentRoot, "tutorials"))
    .map((filePath) => {
      const parsed = parseMarkdown(filePath);
      return {
        slug: path.basename(filePath, ".md"),
        title: parsed.title,
        description: String(parsed.data.description || "Codex 入门教程"),
        level: parsed.data.level ? String(parsed.data.level) : undefined,
        duration: parsed.data.duration ? String(parsed.data.duration) : undefined,
        checkedAt: parsed.data.checkedAt ? String(parsed.data.checkedAt) : undefined,
        markdown: parsed.markdown,
      };
    })
    .sort((a, b) => a.slug.localeCompare(b.slug));
}

function readStartArticles() {
  return listMarkdownFiles(path.join(contentRoot, "start"))
    .map((filePath) => {
      const parsed = parseMarkdown(filePath);
      const slug = path.basename(filePath, ".md");
      const number = slug.match(/^(\d{2})-/)?.[1] || "00";
      const checkedInBody = parsed.markdown.match(/最后核对日期[：:]\s*(\d{4}-\d{2}-\d{2})/)?.[1];
      return {
        slug,
        number,
        title: parsed.title,
        description: String(parsed.data.description || "Codex 新手入门教程"),
        checkedAt: parsed.data.checkedAt ? String(parsed.data.checkedAt) : checkedInBody,
        markdown: parsed.markdown,
        track: Number(number) <= 9 ? "基础入门" : "开发者入门",
      };
    })
    .sort((a, b) => a.number.localeCompare(b.number));
}

function readThemes() {
  return listMarkdownFiles(path.join(contentRoot, "themes"))
    .map((filePath) => {
      const parsed = parseMarkdown(filePath);
      return {
        slug: path.basename(filePath, ".md"),
        title: parsed.title,
        description: String(parsed.data.description || "Codex Desktop 主题教程"),
        checkedAt: parsed.data.checkedAt ? String(parsed.data.checkedAt) : undefined,
        markdown: parsed.markdown,
      };
    })
    .sort((a, b) => a.slug.localeCompare(b.slug));
}

function readAssistantKnowledge() {
  return listMarkdownFiles(path.join(contentRoot, "assistant"))
    .map((filePath) => {
      const parsed = parseMarkdown(filePath);
      const sources = Array.isArray(parsed.data.sources)
        ? parsed.data.sources.flatMap((source) => {
            if (!source || typeof source !== "object") return [];
            return source.label && source.href
              ? [{ label: String(source.label), href: String(source.href) }]
              : [];
          })
        : [];
      return {
        slug: path.basename(filePath, ".md"),
        title: parsed.title,
        terms: Array.isArray(parsed.data.terms) ? parsed.data.terms.map(String) : [],
        answer: parsed.markdown.trim(),
        sources,
      };
    })
    .sort((a, b) => a.slug.localeCompare(b.slug));
}

function readIndustryInsights() {
  return listHtmlFiles(contentRoot)
    .map((filePath) => {
      const html = fs.readFileSync(filePath, "utf8");
      const metadata = getHtmlMetadata(html, filePath);
      return {
        slug: path.basename(filePath, path.extname(filePath)),
        title: metadata.title,
        description: metadata.description,
        html,
      };
    })
    .sort((a, b) => a.title.localeCompare(b.title, "zh-CN"));
}

// Embed only the public exercise texts needed by the static home page.
// Each copy button uses the same source as the corresponding download.
function readPracticePrompts() {
  const index = path.join(contentRoot, "editorial/site.json");
  if (!fs.existsSync(index)) return {};
  const { practice } = JSON.parse(fs.readFileSync(index, "utf8"));
  return Object.fromEntries(practice.map(({ id, task }) => {
    if (!/^\/templates\/[a-z0-9-]+\.txt$/.test(task)) throw new Error(`Invalid exercise: ${task}`);
    const text = fs.readFileSync(path.join(root, "public", task), "utf8").trim();
    if (!text) throw new Error(`Empty exercise: ${task}`);
    return [id, text];
  }));
}

const generated = {
  practicePrompts: readPracticePrompts(),
  cases: readCases(),
  updates: readUpdates(),
  tutorials: readTutorials(),
  startArticles: readStartArticles(),
  themes: readThemes(),
  knowledge: readAssistantKnowledge(),
  industryInsights: readIndustryInsights(),
};

const serialized = `${JSON.stringify(generated, null, 2)}\n`;
if (process.argv.includes("--check")) {
  const current = fs.existsSync(outputPath) ? fs.readFileSync(outputPath, "utf8") : null;
  if (current !== serialized) {
    console.error("Content snapshot is missing or stale: lib/generated-content.json");
    console.error("Run npm run generate:content, review the diff, and commit the intended content and snapshot together.");
    process.exitCode = 1;
  } else {
    console.log("Content snapshot is up to date (no files written).");
  }
} else {
  fs.writeFileSync(outputPath, serialized);
  console.log(`Generated ${path.relative(root, outputPath)}`);
}
