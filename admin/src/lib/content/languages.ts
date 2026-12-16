/**
 * The languages content is written in (inventory Fact 6): English, Arabic, Hindi and Urdu. The
 * panel itself is in English and Arabic; content forms show one tab per content language.
 */

export const CONTENT_LANGS = ["en", "ar", "hi", "ur"] as const;

export type ContentLang = (typeof CONTENT_LANGS)[number];

/** A text in every content language. */
export type LangText = Record<ContentLang, string>;

/** Arabic and Urdu are written right to left. */
export function isRtlLang(lang: ContentLang): boolean {
  return lang === "ar" || lang === "ur";
}

export function emptyLangText(): LangText {
  return { en: "", ar: "", hi: "", ur: "" };
}

/** A `{ en, ar, hi, ur }` object from the server (missing or odd values become ""). */
export function readLangText(value: unknown): LangText {
  const record = typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  const out = emptyLangText();
  for (const lang of CONTENT_LANGS) {
    const text = record[lang];
    out[lang] = typeof text === "string" ? text : "";
  }
  // Old rows can hold a plain string instead of the four languages.
  if (typeof value === "string") out.en = value;
  return out;
}

/** The text in the page's language, else English, else the first one that is filled in. */
export function pickLang(text: LangText, lang: string): string {
  const own = CONTENT_LANGS.find((code) => code === lang);
  if (own && text[own].trim()) return text[own];
  if (text.en.trim()) return text.en;
  return CONTENT_LANGS.map((code) => text[code]).find((value) => value.trim()) ?? "";
}

/** Copies only the four languages, trimmed, from what the browser sent. */
export function cleanLangText(value: unknown, max: number): LangText {
  const record = typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  const out = emptyLangText();
  for (const lang of CONTENT_LANGS) {
    const text = record[lang];
    out[lang] = typeof text === "string" ? text.slice(0, max).trim() : "";
  }
  return out;
}
