/**
 * Languages the Admin panel speaks. To add one later (the old portal also had Hindi, Nepali,
 * Tamil and Urdu): add it here, add `src/i18n/<code>.ts` with the same keys as `en.ts`,
 * and register it in `dictionaries.ts`. The key-parity test then checks it.
 */
export const locales = ["en", "ar"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

/** Cookie that remembers the language the person picked, so `/` opens in it next time. */
export const LOCALE_COOKIE = "maham_admin_lng";

type LocaleSettings = {
  /** Text direction for <html dir>. */
  dir: "ltr" | "rtl";
  /** Locale used with Intl for numbers, dates and plural rules. */
  intl: string;
  /** The language's own name, shown in the language switcher. */
  nativeName: string;
};

export const localeSettings: Record<Locale, LocaleSettings> = {
  en: { dir: "ltr", intl: "en-GB", nativeName: "English" },
  // Latin digits in Arabic too, as in the mobile apps.
  ar: { dir: "rtl", intl: "ar-u-nu-latn", nativeName: "العربية" },
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

/**
 * Picks the best supported language from an Accept-Language header,
 * honouring q-values. Falls back to English.
 */
export function matchLocale(acceptLanguage: string | null | undefined): Locale {
  if (!acceptLanguage) return defaultLocale;
  const ranked = acceptLanguage
    .split(",")
    .map((part, index) => {
      const [tag = "", ...params] = part.trim().split(";");
      const q = params
        .map((p) => p.trim())
        .find((p) => p.startsWith("q="));
      const quality = q ? Number.parseFloat(q.slice(2)) : 1;
      return { tag: tag.trim().toLowerCase(), quality: Number.isNaN(quality) ? 0 : quality, index };
    })
    .filter((entry) => entry.tag && entry.quality > 0)
    .sort((a, b) => b.quality - a.quality || a.index - b.index);

  for (const { tag } of ranked) {
    const base = tag.split("-")[0];
    if (isLocale(base)) return base;
  }
  return defaultLocale;
}

/** `/dashboard` → `/ar/dashboard`. Paths given to it never start with a language. */
export function localizePath(locale: Locale, path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return clean === "/" ? `/${locale}` : `/${locale}${clean}`;
}

/** `/en/companies?x=1` → `/ar/companies?x=1`. */
export function switchLocalePath(pathname: string, target: Locale): string {
  const parts = pathname.split("/");
  if (isLocale(parts[1])) {
    parts[1] = target;
    return parts.join("/") || `/${target}`;
  }
  return localizePath(target, pathname);
}

/** Removes the language prefix: `/ar/companies` → `/companies`. */
export function stripLocale(pathname: string): string {
  const parts = pathname.split("/");
  if (isLocale(parts[1])) {
    const rest = `/${parts.slice(2).join("/")}`;
    return rest === "/" ? "/" : rest.replace(/\/$/, "");
  }
  return pathname;
}
