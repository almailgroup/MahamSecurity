import "server-only";

import { headers } from "next/headers";

import { defaultLocale, isLocale, type Locale } from "@/i18n/config";

/** Set by the proxy on every page and Server Action request. */
export const PATH_HEADER = "x-maham-path";
export const LANG_HEADER = "x-maham-lang";

/**
 * The page language inside Server Actions and Route Handlers, where `next/root-params` does not
 * work. The proxy copies it from the address (`/ar/...`).
 */
export async function requestLocale(): Promise<Locale> {
  const value = (await headers()).get(LANG_HEADER);
  return isLocale(value) ? value : defaultLocale;
}

/** The page being shown (`/en/companies?page=2`), or null. */
export async function requestPath(): Promise<string | null> {
  return (await headers()).get(PATH_HEADER);
}
