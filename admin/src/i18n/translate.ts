import { localeSettings, type Locale } from "./config";
import type { Dictionary, MessageKey, MessageValues, PluralMessage } from "./types";

export type Translator = {
  locale: Locale;
  dir: "ltr" | "rtl";
  /** Locale string for Intl APIs (Latin digits in Arabic). */
  intlLocale: string;
  /** Text for a key, with `{name}` placeholders filled and the plural form picked by `count`. */
  t: (key: MessageKey, values?: MessageValues) => string;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
  formatDate: (value: Date | string | number, options?: Intl.DateTimeFormatOptions) => string;
};

function isPlural(value: unknown): value is PluralMessage {
  return typeof value === "object" && value !== null && typeof (value as PluralMessage).other === "string";
}

/** Reads `a.b.c` from a nested dictionary. Returns undefined when the key is missing. */
export function lookup(dictionary: Dictionary, key: string): string | PluralMessage | undefined {
  let node: unknown = dictionary;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null || !(part in node)) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  if (typeof node === "string" || isPlural(node)) return node;
  return undefined;
}

/** Replaces `{name}` with values. Numbers are formatted for the language. Unknown names stay as they are. */
export function interpolate(
  template: string,
  values: MessageValues | undefined,
  numberFormat: Intl.NumberFormat,
): string {
  if (!values) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = values[name];
    if (value === undefined) return match;
    return typeof value === "number" ? numberFormat.format(value) : value;
  });
}

/**
 * Picks the plural form. An explicit `zero` text wins for 0 in every language
 * (English has no zero form of its own); otherwise Intl.PluralRules decides.
 */
export function selectPlural(message: PluralMessage, count: number, rules: Intl.PluralRules): string {
  if (count === 0 && message.zero !== undefined) return message.zero;
  const category = rules.select(count);
  return message[category] ?? message.other;
}

export function createTranslator(locale: Locale, dictionary: Dictionary): Translator {
  const { intl, dir } = localeSettings[locale];
  const pluralRules = new Intl.PluralRules(intl);
  const numberFormat = new Intl.NumberFormat(intl);

  const t = (key: MessageKey, values?: MessageValues): string => {
    const message = lookup(dictionary, key);
    if (message === undefined) return key;
    if (typeof message === "string") return interpolate(message, values, numberFormat);
    const count = Number(values?.count ?? 0);
    return interpolate(selectPlural(message, count, pluralRules), values, numberFormat);
  };

  return {
    locale,
    dir,
    intlLocale: intl,
    t,
    formatNumber: (value, options) => new Intl.NumberFormat(intl, options).format(value),
    formatDate: (value, options = { day: "numeric", month: "long", year: "numeric" }) =>
      new Intl.DateTimeFormat(intl, options).format(value instanceof Date ? value : new Date(value)),
  };
}
