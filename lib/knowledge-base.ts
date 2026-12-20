import "server-only";

import editorial from "@/content/editorial/site.json";
import { cases, knowledge, startArticles, themes, tutorials, updates, type SourceLink } from "@/lib/content";
import { copiedResource, normalizeSearch } from "@/lib/search-input";

export type KnowledgeKind = "assistant" | "start" | "case" | "theme" | "tutorial" | "community-update";

export type KnowledgeEntry = {
  id: string;
  kind: KnowledgeKind;
  title: string;
  summary: string;
  content: string;
  href: string;
  terms: string[];
  sources: SourceLink[];
};

export type KnowledgeMatch = {
  entry: KnowledgeEntry;
  score: number;
};

const stopWords = new Set([
  "一个",
  "什么",
  "可以",
  "如何",
  "怎么",
  "帮我",
  "应该",
  "使用",
  "这个",
  "目前",
  "当前",
  "请问",
  "codex",
]);

function normalize(value: string) {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function queryTokens(question: string) {
  const chunks = normalize(question).match(/[a-z0-9_.+-]+|[\u3400-\u9fff]+/g) || [];
  const tokens = new Set<string>();

  for (const chunk of chunks) {
    if (/^[\u3400-\u9fff]+$/.test(chunk)) {
      if (chunk.length >= 2 && !stopWords.has(chunk)) tokens.add(chunk);
      for (let index = 0; index < chunk.length - 1; index += 1) {
        const pair = chunk.slice(index, index + 2);
        if (!stopWords.has(pair)) tokens.add(pair);
      }
    } else if (chunk.length >= 2 && !stopWords.has(chunk)) {
      tokens.add(chunk);
    }
  }

  return [...tokens];
}

function plainText(markdown: string) {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/^:::(?:\s*\w+.*)?$/gm, " ")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/^[-*+]\s+/gm, "")
    .replace(/^\d+\.\s+/gm, "")
    .replace(/[`*~|]/g, "")
    // Strip emphasis markers without turning register_report into registerreport.
    .replace(/(?<!\w)_|_(?!\w)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Index command prefixes separately from prose. Quoted arguments and arbitrary
// code are not search terms; this is a documentation lookup, not a shell parser.
function codexCommandTokens(value: string) {
  const command = value.match(/^codex(?:[ \t]+[a-z0-9_.:/@%+=-]+)+/i)?.[0];
  if (!command) return [];
  const [executable, ...args] = command.split(/[ \t]+/);
  return [executable.toLowerCase(), ...args];
}

function documentedCommands(markdown: string) {
  const commands: string[][] = [];
  const addCommand = (value: string) => {
    const tokens = codexCommandTokens(value.trim().replace(/^\$ /, ""));
    if (tokens.length > 1) commands.push(tokens);
  };
  const prose = markdown.replace(/```([^\n]*)\n([\s\S]*?)```/g, (_block, language: string, body: string) => {
    if (/^(?:bash|sh|shell|zsh|console|powershell|ps1|pwsh|cmd|bat)?$/i.test(language.trim())) {
      body.split("\n").forEach(addCommand);
    }
    return " ";
  });
  for (const match of prose.matchAll(/`([^`\n]+)`/g)) addCommand(match[1]);
  return commands;
}

function questionCommands(question: string) {
  return [...question.matchAll(/(?:^|[^a-z0-9_./:@%+=-])(codex(?:[ \t]+[a-z0-9_.:/@%+=-]+)+)/gi)]
    .map((match) => codexCommandTokens(match[1]));
}

export const knowledgeBase: KnowledgeEntry[] = [
  ...knowledge.map((item) => ({
    id: `assistant:${item.slug}`,
    kind: "assistant" as const,
    title: item.title,
    summary: plainText(item.answer).slice(0, 180),
    content: item.answer,
    href: item.sources.find((source) => source.href.startsWith("/"))?.href || "/",
    terms: item.terms,
    sources: item.sources,
  })),
  ...startArticles.map((item) => ({
    id: `start:${item.slug}`,
    kind: "start" as const,
    title: item.title,
    summary: item.description,
    content: item.markdown,
    href: `/start/${item.slug}`,
    terms: [item.title, item.track, "新手教程"],
    sources: [{ label: `新手教程：${item.title}`, href: `/start/${item.slug}` }],
  })),
  ...tutorials.map((item) => ({
    id: `tutorial:${item.slug}`,
    kind: "tutorial" as const,
    title: item.title,
    summary: item.description,
    content: item.markdown,
    href: `/learn/${item.slug}`,
    terms: [item.title, item.level || "", "教程", "入门"].filter(Boolean),
    sources: [{ label: `教程：${item.title}`, href: `/learn/${item.slug}` }],
  })),
  ...themes.map((item) => ({
    id: `theme:${item.slug}`,
    kind: "theme" as const,
    title: item.title,
    summary: item.description,
    content: item.markdown,
    href: "/themes",
    terms: [item.title, "Codex 主题", "Codex 换皮", "Dream Skin", "桌面主题"],
    sources: [{ label: `主题：${item.title}`, href: "/themes" }],
  })),
  ...cases.map((item) => ({
    id: `case:${item.slug}`,
    kind: "case" as const,
    title: item.title,
    summary: item.summary,
    content: item.markdown,
    href: `/cases/${item.slug}`,
    terms: [item.title, item.category, item.level || "", item.surface || ""].filter(Boolean),
    sources: [{ label: `案例：${item.title}`, href: `/cases/${item.slug}` }],
  })),
  ...updates.map((item) => ({
    id: `community-update:${item.slug}`,
    kind: "community-update" as const,
    title: item.title,
    summary: item.excerpt,
    content: item.markdown,
    href: `/community/updates/${item.slug}`,
    terms: [item.title, ...item.topics],
    sources: [{ label: `社群动态：${item.title}`, href: `/community/updates/${item.slug}` }],
  })),
];

const commandsByEntry = new Map(knowledgeBase.map((entry) => [entry.id, documentedCommands(entry.content)]));

const guideTitles = [
  ...editorial.toolkits,
  ...editorial.practice.flatMap(({ title, href, label }) => [{ title, source: href }, { title: label, source: href }]),
  ...editorial.articles.map(({ title, href }) => ({ title, source: href })),
]
  .map(({ title, source }) => ({ title: normalizeSearch(title), source }))
  .filter((pack) => pack.title.length >= 2);

// Preserve exact documented snake_case names independently of prose formatting.
// plainText removes Markdown underscores, which would lose names such as use_snapshot.
const identifiersByEntry = new Map(knowledgeBase.map((entry) => {
  const prose = entry.content.replace(/```[\s\S]*?```/g, " ");
  const identifiers = [...prose.matchAll(/`([^`\n]+)`/g)]
    .flatMap((match) => normalize(match[1]).match(/\b[a-z][a-z0-9]*_[a-z0-9_]+\b/g) || []);
  return [entry.id, new Set(identifiers)] as const;
}));

// A downloadable artifact name is an explicit lookup, like a documented command.
// Only index actual local template links, not arbitrary file names inside code.
const artifactPathsByEntry = new Map(knowledgeBase.map((entry) => {
  const prose = entry.content.replace(/```[\s\S]*?```/g, " ").replace(/`[^`\n]*`/g, " ");
  const paths = [...prose.matchAll(/(?:\]\(|\bhref=["'])(\/templates\/[^)\s"'?#]+)/g)].map((match) => match[1]);
  return [entry.id, new Set(paths)] as const;
}));
const artifactNamesByEntry = new Map([...artifactPathsByEntry].map(([id, paths]) =>
  [id, new Set([...paths].map((path) => normalize(path.split("/").pop() || "")))] as const
));
const artifactNames = [...new Set([...artifactNamesByEntry.values()].flatMap((names) => [...names]))];

// A trailing period can end a sentence. A second extension changes the
// filename, so don't let substring terms like "skill" or "n8n" match it.
function cleanArtifactTokens(question: string) {
  return normalize(question).replace(/[a-z0-9_.+-]+/g, (token) => {
    if (!token.includes(".")) return token;
    const name = token.replace(/\.$/, "");
    if (artifactNames.includes(name)) return name;
    if (artifactNames.some((file) => name.startsWith(`${file}.`))) return " ";
    return token;
  });
}

function scoreEntry(entry: KnowledgeEntry, normalizedQuestion: string, tokens: string[], commands: string[][], guides: Set<string>) {
  const title = normalize(entry.title);
  const summary = normalize(entry.summary);
  const content = normalize(plainText(entry.content));
  let score = 0;

  for (const term of entry.terms) {
    const normalizedTerm = normalize(term);
    if (normalizedTerm.length >= 2 && normalizedQuestion.includes(normalizedTerm)) score += 18;
  }

  // A full card title identifies its guide. Give dedicated answers that cite
  // the same guide the same boost so their relative ranking stays intact.
  if (guides.has(entry.href)) score += 36;

  for (const token of tokens) {
    if (title.includes(token)) score += 8;
    if (summary.includes(token)) score += 4;
    if (content.includes(token)) score += 1;
  }

  if (tokens.some((token) => identifiersByEntry.get(entry.id)?.has(token))) {
    // A complete code name is more specific than a generic intent like "区别".
    score += 36;
  }

  if (tokens.some((token) => artifactNamesByEntry.get(entry.id)?.has(token))) {
    score += 36;
  }

  const examples = commandsByEntry.get(entry.id) || [];
  if (commands.some((command) => examples.some((example) =>
    command.length <= example.length && command.every((token, index) => token === example[index])
  ))) {
    // A complete command token match is as explicit as an editorial search term.
    // Prefer teaching chapters to incidental command quotations in case studies.
    score += entry.kind === "start" ? 36 : 18;
  }

  return score;
}

export function searchKnowledgeBase(question: string, limit = 4): KnowledgeMatch[] {
  const resource = copiedResource(question);
  if (resource) {
    return knowledgeBase
      .filter((entry) => {
        if (resource.filename !== undefined) return artifactNamesByEntry.get(entry.id)?.has(resource.filename);
        return (entry.kind !== "assistant" && entry.href === resource.path) || artifactPathsByEntry.get(entry.id)?.has(resource.path);
      })
      .slice(0, limit)
      .map((entry) => ({ entry, score: 36 }));
  }
  const commands = questionCommands(question);
  const text = cleanArtifactTokens(question);
  const tokens = queryTokens(text);
  const cardText = normalizeSearch(text);
  const guides = new Set(guideTitles.filter(({ title }) => cardText.includes(title)).map(({ source }) => source));
  const ranked = knowledgeBase
    .map((entry) => ({ entry, score: scoreEntry(entry, text, tokens, commands, guides) }))
    .filter((match) => match.score > 0)
    .sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title));
  const minimumScore = Math.max(6, (ranked[0]?.score || 0) * 0.25);
  return ranked
    .filter((match) => match.score >= minimumScore)
    .slice(0, limit);
}

export function sourcesForMatches(matches: KnowledgeMatch[], limit = 4): SourceLink[] {
  const seen = new Set<string>();
  return matches
    .flatMap((match) => match.entry.sources)
    .filter((source) => {
      if (seen.has(source.href)) return false;
      seen.add(source.href);
      return true;
    })
    .slice(0, limit);
}

export function knowledgeContext(matches: KnowledgeMatch[]) {
  return matches
    .map((match, index) => {
      const content = match.entry.content.trim().slice(0, 6000);
      return `[资料 ${index + 1}]\n标题：${match.entry.title}\n类型：${match.entry.kind}\n站内地址：${match.entry.href}\n摘要：${match.entry.summary}\n正文：\n${content}`;
    })
    .join("\n\n");
}

export function localKnowledgeAnswer(matches: KnowledgeMatch[]) {
  const best = matches[0];
  if (!best) {
    return "本地资料库暂时没有找到直接相关的内容。请补充你使用的是 Codex App、CLI、IDE 还是 Cloud，以及已经做过什么、出现了什么结果。";
  }

  if (best.entry.kind === "assistant") return best.entry.content;

  const text = plainText(best.entry.content);
  const prefix = text.slice(0, 520);
  const end = Math.max(prefix.lastIndexOf("。"), prefix.lastIndexOf("？"), prefix.lastIndexOf("！"));
  const excerpt = text.length > prefix.length && end >= 260 ? prefix.slice(0, end + 1) : prefix;
  return [
    `本地资料库中最相关的是《${best.entry.title}》。`,
    best.entry.summary,
    excerpt && excerpt !== best.entry.summary ? excerpt : "",
    "可以打开下方资料查看完整内容。",
  ]
    .filter(Boolean)
    .join("\n\n");
}
