/**
 * The three public legal pages (ops inventory §9.1): their CMS type, title and text language.
 * The text comes from GET /cms/public-cms?type= with the `lang` header (the Admin's own record).
 */
import type { Locale } from "@/i18n/config";
import type { MessageKey } from "@/i18n/types";
import { CMS_PAGES, type CmsSlug } from "@/lib/content/cms";
import { CONTENT_LANGS, type ContentLang } from "@/lib/content/languages";
import { obj, str } from "@/lib/time/read";

import { isTextOnlyLang, TEXT_PAGE_LOCALE } from "./paths";

export type LegalPage = (typeof CMS_PAGES)[number];

export const legalPage = (slug: CmsSlug): LegalPage => CMS_PAGES.find((page) => page.slug === slug) ?? CMS_PAGES[0];

/** The page names the Admin's "Website pages" use. */
export const legalTitleKey = (slug: CmsSlug): MessageKey => `cms.names.${slug}`;

/**
 * The language of the text: Hindi in the English page or Urdu in the Arabic page when the proxy
 * says so (`/hi/…`, `/ur/…`, shown as `?text=`), else the page's own language. The backend is
 * always asked in this language: without the `lang` header it answers in Arabic.
 */
export function textLangOf(param: unknown, locale: Locale): ContentLang {
  const value = Array.isArray(param) ? param[0] : param;
  return isTextOnlyLang(value) && TEXT_PAGE_LOCALE[value] === locale ? value : locale;
}

/** The address of a legal page in a text language: `/ur/privacy-policy`. */
export const legalHref = (page: LegalPage, lang: ContentLang) => `/${lang}/${page.publicPath}`;

/** Every text language, each named in its own language and script (for the language links). */
export const TEXT_LANG_NAMES: Record<ContentLang, string> = {
  en: "English",
  ar: "العربية",
  hi: "हिन्दी",
  ur: "اردو",
};

export const TEXT_LANGS: readonly ContentLang[] = CONTENT_LANGS;

/**
 * GET /cms/public-cms with `lang`: `{ description, type, user }`, or `{}` when the Admin has not
 * written the page. Only the text is kept (the reply also names the Admin's account).
 */
export function readPublicCms(data: unknown): string {
  return str(obj(data).description);
}
