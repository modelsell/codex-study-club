import "server-only";
import data from "@/content/editorial/site.json";
import { cases, practicePrompts, startArticles, updates } from "@/lib/content";

const documents = [
  ...cases.map((item) => ({ href: `/cases/${item.slug}`, title: item.title, date: item.checkedAt || "" })),
  ...updates.map((item) => ({ href: `/community/updates/${item.slug}`, title: item.title, date: item.date })),
  ...startArticles.map((item) => ({ href: `/start/${item.slug}`, title: item.title, date: item.checkedAt || "" })),
];
export function editorialDocument(href: string) {
  const document = documents.find((item) => item.href === href);
  if (!document) throw new Error(`Missing editorial document: ${href}`);
  return document;
}
export const editorial = data;
export const readings = data.articles.map((item) => ({ ...item, date: editorialDocument(item.href).date }));
export const practice = data.practice.map((item) => ({ ...item, prompt: practicePrompts[item.id] }));
export const homeReadings = data.picks.map((href) => {
  const reading = readings.find((item) => item.href === href);
  if (!reading) throw new Error(`Missing home reading: ${href}`);
  return reading;
});
export const readingPaths = data.paths.map((item) => ({ ...item, documents: item.links.map(editorialDocument) }));
export const toolkitGroups = [
  { id: "templates", label: "任务模板", example: "述职模板与差旅费用表", description: "写清任务，留下判断与交接依据。" },
  { id: "checks", label: "只读工具", example: "项目规则与邮件查漏", description: "先了解现场，再决定要修改什么。" },
  { id: "experiments", label: "复现实验", example: "双工作树网页预览", description: "在文章规定的环境中重做观察与失败对照。" },
] as const;
export const toolkits = data.toolkits.map((item) => ({ ...item, document: editorialDocument(item.source) }));
export function toolkitsFor(source: string) {
  return toolkits.filter((pack) => pack.source === source);
}
export type EditorialReading = (typeof readings)[number];
