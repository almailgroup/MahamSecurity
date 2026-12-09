import "server-only";

import { lng } from "next/root-params";
import { cache } from "react";

import { defaultLocale, isLocale, type Locale } from "./config";
import { getDictionary } from "./dictionaries";
import { createTranslator, type Translator } from "./translate";

/** Translator for a language, made once per request. */
export const getTranslator = cache((locale: Locale): Translator => createTranslator(locale, getDictionary(locale)));

/** The language of the current route (`/[lng]/...`). Server Components only. */
export async function getLocale(): Promise<Locale> {
  const value = await lng();
  return isLocale(value) ? value : defaultLocale;
}

/** `const { t } = await getI18n()` in any Server Component, page or generateMetadata. */
export async function getI18n(): Promise<Translator> {
  return getTranslator(await getLocale());
}
