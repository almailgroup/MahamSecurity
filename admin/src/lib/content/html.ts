/**
 * Plain-text measures of the HTML the rich text editor makes, the way the backend and the old
 * portal count it. Pure, so the browser, the server actions and the tests share one rule.
 */

const ENTITIES: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  "#39": "'",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#\d+|#x[\da-f]+|\w+);/gi, (match, name: string) => {
    const lower = name.toLowerCase();
    if (lower in ENTITIES) return ENTITIES[lower];
    if (lower.startsWith("#x")) return String.fromCodePoint(Number.parseInt(lower.slice(2), 16) || 32);
    if (lower.startsWith("#")) return String.fromCodePoint(Number.parseInt(lower.slice(1), 10) || 32);
    return match;
  });
}

/**
 * The words people read: tags removed (block ends become spaces), entities decoded, spaces
 * collapsed and trimmed. Like the backend's `stripHtmlToText` for emails.
 */
export function plainText(html: string): string {
  return decodeEntities(
    String(html ?? "")
      .replace(/<(br|\/p|\/h\d|\/li|\/div)\b[^>]*>/gi, " ")
      .replace(/<[^>]*>/g, ""),
  )
    .replace(/ /g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Number of characters people read (the limit the server checks for emails and pages). */
export function plainLength(html: string): number {
  return plainText(html).length;
}

/** An image with a real address counts as content (the CMS rule of the backend). */
export function hasImage(html: string): boolean {
  const tags = String(html ?? "").match(/<img\b[^>]*>/gi) ?? [];
  return tags.some((tag) => {
    const src = tag.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+))/i);
    return (src?.[1] ?? src?.[2] ?? src?.[3] ?? "").trim().length > 0;
  });
}

/** True when there is nothing to read and no picture (an empty editor gives `<p></p>`). */
export function isHtmlEmpty(html: string): boolean {
  return !hasImage(html) && plainText(html).length === 0;
}

/** A short one-line summary for lists: the words only, cut at a word near `max` characters. */
export function summary(html: string, max = 120): string {
  const text = plainText(html);
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** The editor's empty value counts as nothing, so an untouched editor sends "". */
export function normaliseEditorHtml(html: string): string {
  return isHtmlEmpty(html) ? "" : String(html ?? "").trim();
}
