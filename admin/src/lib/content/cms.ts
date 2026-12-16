/**
 * Website pages (inventory §10, backend cms): Privacy policy (type 1), Terms and conditions (2)
 * and End user licence agreement (3), each in four languages. The server's rule for every
 * language: some text or a picture, and at most 5000 characters of text.
 */
import type { MessageKey } from "@/i18n/types";

import { hasImage, plainLength } from "./html";
import { CONTENT_LANGS, emptyLangText, type LangText } from "./languages";

export const CMS_PAGES = [
  { slug: "privacy", type: 1, publicPath: "privacy-policy" },
  { slug: "terms", type: 2, publicPath: "terms-conditions" },
  { slug: "licence", type: 3, publicPath: "end-user-license" },
] as const;

export type CmsSlug = (typeof CMS_PAGES)[number]["slug"];

export const CMS_TEXT_MAX = 5000;

export function cmsPage(slug: string) {
  return CMS_PAGES.find((page) => page.slug === slug) ?? null;
}

/** GET /cms/get-cms?type= without `lang`: `{ en: { description }, ar: …, hi: …, ur: … }`, or `{}`. */
export function readCms(data: unknown): LangText {
  const record = typeof data === "object" && data !== null ? (data as Record<string, unknown>) : {};
  const out = emptyLangText();
  for (const lang of CONTENT_LANGS) {
    const entry = record[lang];
    const description =
      typeof entry === "object" && entry !== null ? (entry as Record<string, unknown>).description : undefined;
    out[lang] = typeof description === "string" ? description : "";
  }
  return out;
}

/** The server's count (cmsValidator): tags removed, `&nbsp;` as a space, trimmed. */
export function cmsTextLength(html: string): number {
  return String(html ?? "").replace(/<[^>]*>/g, "").replace(/&nbsp;/gi, " ").trim().length;
}

/** Fields: `text.<lang>`. */
export function checkCms(text: LangText): Partial<Record<string, MessageKey>> {
  const errors: Partial<Record<string, MessageKey>> = {};
  for (const lang of CONTENT_LANGS) {
    const html = text[lang] ?? "";
    const length = plainLength(html);
    if (length === 0 && !hasImage(html)) errors[`text.${lang}`] = "cms.errors.required";
    else if (cmsTextLength(html) > CMS_TEXT_MAX) errors[`text.${lang}`] = "cms.errors.tooLong";
  }
  return errors;
}

/** How many languages have text (for the page cards: "3 of 4 languages written"). */
export function writtenLangs(text: LangText): number {
  return CONTENT_LANGS.filter((lang) => plainLength(text[lang]) > 0 || hasImage(text[lang])).length;
}
