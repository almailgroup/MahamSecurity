import { ar } from "./ar/index";
import type { Locale } from "./config";
import { en } from "./en/index";
import type { Dictionary } from "./types";

const dictionaries: Record<Locale, Dictionary> = { en, ar };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}
