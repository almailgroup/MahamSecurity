/**
 * Public pages (ops inventory §9): the legal pages and the visitor pass open without signing in,
 * on every address. Also the addresses whose first part is not one of this portal's languages
 * (en, ar): no language at all, or a language only the old portal had (hi, ne, ta, ur). Pure, so
 * the proxy and the tests share one rule.
 */
import { isLocale, type Locale } from "@/i18n/config";
import { CMS_PAGES } from "@/lib/content/cms";

import { oldPortalTarget } from "./old-portal";

/** `/privacy-policy`, `/terms-conditions`, `/end-user-license` (without the language). */
export const LEGAL_PATHS: readonly string[] = CMS_PAGES.map((page) => `/${page.publicPath}`);

export const VISITOR_PASS_PATH = "/visitor-pass";

/**
 * The query the proxy adds when it shows `/hi/...` and `/ur/...` legal pages as the English or
 * Arabic page (`/en/privacy-policy?text=hi`; the address in the browser stays `/hi/...`). A request
 * header does not reach the page after a rewrite in Next 16.4.6 (tried), a query does.
 */
export const TEXT_LANG_PARAM = "text";

/** The old portal's languages that this portal does not speak: their pages open in English. */
export const OLD_ONLY_LANGS = ["hi", "ne", "ta", "ur"] as const;

/** Languages of the legal texts beyond English and Arabic (the backend keeps en, ar, hi, ur). */
export const TEXT_ONLY_LANGS = ["hi", "ur"] as const;
export type TextOnlyLang = (typeof TEXT_ONLY_LANGS)[number];

export const isTextOnlyLang = (value: unknown): value is TextOnlyLang =>
  typeof value === "string" && (TEXT_ONLY_LANGS as readonly string[]).includes(value);

/**
 * The page around a Hindi or Urdu text: Hindi in the English page (left to right), Urdu in the
 * Arabic page (right to left, like Urdu itself). The portal itself speaks only English and Arabic.
 */
export const TEXT_PAGE_LOCALE: Record<TextOnlyLang, Locale> = { hi: "en", ur: "ar" };

const isOldOnlyLang = (value: string) => (OLD_ONLY_LANGS as readonly string[]).includes(value);

const trimSlash = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path);

export function isLegalPath(path: string): boolean {
  return LEGAL_PATHS.includes(trimSlash(path));
}

/**
 * Pages anyone may open, signed in or not, on any address (path without the language): the three
 * legal pages, everything under `/visitor-pass` (a wrong pass number shows "not found") and the old
 * portal's `/not-found`.
 */
export function isPublicPath(path: string): boolean {
  const clean = trimSlash(path);
  return isLegalPath(clean) || clean === "/not-found" || clean === VISITOR_PASS_PATH || clean.startsWith(`${VISITOR_PASS_PATH}/`);
}

export type LanguageRoute =
  /** Show `pathname` (an English or Arabic page) at this address, with the text in `textLang`. */
  | { kind: "rewrite"; pathname: string; textLang: TextOnlyLang }
  /** A path on this host. */
  | { kind: "redirect"; location: string };

/**
 * A request whose first part is not `en` or `ar`:
 * - a public page without a language (`/privacy-policy`, `/visitor-pass/VS-…`) opens in English,
 *   whatever the browser asks for: the store listings and printed passes use these links;
 * - `/hi/…` and `/ur/…` legal pages stay at their address and show the Hindi or Urdu text (in
 *   the English or the Arabic page, `TEXT_PAGE_LOCALE`);
 * - any other page in an old-only language opens in English (an old portal address is also
 *   turned into its new page in the same step);
 * - anything else gives null: the proxy then adds the browser's language as before.
 */
export function languageRoute(pathname: string, search = ""): LanguageRoute | null {
  const parts = pathname.split("/");
  const first = parts[1] ?? "";
  if (isLocale(first)) return null;
  if (isPublicPath(pathname)) return { kind: "redirect", location: `/en${trimSlash(pathname)}${search}` };
  if (!isOldOnlyLang(first)) return null;
  const rest = trimSlash(`/${parts.slice(2).join("/")}`);
  if (isTextOnlyLang(first) && isLegalPath(rest)) {
    return { kind: "rewrite", pathname: `/${TEXT_PAGE_LOCALE[first]}${rest}`, textLang: first };
  }
  const mapped = oldPortalTarget(rest, search);
  if (mapped) return { kind: "redirect", location: `/en${mapped}` };
  return { kind: "redirect", location: `/en${rest === "/" ? "" : rest}${search}` };
}
