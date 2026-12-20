// Readers copy titles from cards or type them on a different keyboard.
// Keep dots, dashes and underscores in versions, slugs and filenames.
export function normalizeSearch(value: string) {
  const lower = value.toLowerCase().trim();
  return lower.replace(/[，,？?！!：:“”《》]/g, "").trim() || lower;
}

// Recognize a single copied resource, with or without a short request.
// Keep titles, commands and questions about multiple files in ordinary search.
export function copiedResource(value: string) {
  const input = value.trim().replace(/^请问[，,]?\s*/, "");
  const target = input
    .replace(/^(?:我?想要?|我?要|请(?:帮我)?)?下载[：:]?\s*/, "")
    .replace(/(?:(?:怎么|在哪里?)?下载|对应哪篇文章)[？?！!。]*$/, "")
    .trim();
  const text = target.replace(/^[“"‘']|[”"’'。，、！；,.!;？?]+$/g, "");
  const absolute = text.match(/^((?:https?:)?\/\/[^/?#\s]+)([^\s]*)$/i);
  if (!absolute && !/^\/(?:cases|templates)\/\S+$/i.test(text)) {
    if (target === input) return undefined;
    if (/^\/\S+\/\S+$/.test(text)) return { path: "" };
    if (/^[a-z0-9_+-][a-z0-9_.+-]*\.[a-z0-9]+$/i.test(text)) return { filename: text.toLowerCase() };
    return undefined;
  }
  // Never fall back to a local filename or generic download terms for an external URL.
  if (absolute && absolute[1].toLowerCase() !== "https://codex.modelsp.com") return { path: "" };
  const path = (absolute ? absolute[2] : text).split(/[?#]/, 1)[0];
  return { path: path.startsWith("/cases/") ? path.replace(/\/$/, "") : path };
}
