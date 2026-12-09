"use client";

import { createContext, use, useMemo, type ReactNode } from "react";

import { defaultLocale, type Locale } from "./config";
import { createTranslator, type Translator } from "./translate";
import type { Dictionary } from "./types";

const I18nContext = createContext<Translator | null>(null);

/** Gives Client Components the current language. The root layout passes the dictionary in. */
export function I18nProvider({
  locale,
  messages,
  children,
}: {
  locale: Locale;
  messages: Dictionary;
  children: ReactNode;
}) {
  const value = useMemo(() => createTranslator(locale, messages), [locale, messages]);
  return <I18nContext value={value}>{children}</I18nContext>;
}

/** `const { t, locale } = useI18n()` in Client Components. */
export function useI18n(): Translator {
  const value = use(I18nContext);
  if (!value) throw new Error("useI18n() needs an <I18nProvider> above it.");
  return value;
}

/** The current language, or English outside a provider (handy in tests). */
export function useLocale(): Locale {
  return use(I18nContext)?.locale ?? defaultLocale;
}
