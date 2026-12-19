// Readers copy titles from cards or type them on a different keyboard.
// Keep dots, dashes and underscores in versions, slugs and filenames.
export function normalizeSearch(value: string) {
  const lower = value.toLowerCase().trim();
  return lower.replace(/[，,？?！!：:“”《》]/g, "").trim() || lower;
}

// A pasted link should match its destination, even inside quotation marks.
// An external URL must not become a local match through its basename or query.
export function copiedResourcePath(value: string) {
  const text = value.trim().replace(/^[“"‘']|[”"’'。，、！；,.!;]+$/g, "");
  const absolute = text.match(/^((?:https?:)?\/\/[^/?#\s]+)([^\s]*)$/i);
  if (!absolute && !/^\/(?:cases|templates)\/\S+$/i.test(text)) return undefined;
  if (absolute && absolute[1].toLowerCase() !== "https://codex.modelsp.com") return "";
  const path = (absolute ? absolute[2] : text).split(/[?#]/, 1)[0];
  return path.startsWith("/cases/") ? path.replace(/\/$/, "") : path;
}
