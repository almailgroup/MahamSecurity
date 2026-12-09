import type { ReactNode } from "react";

/**
 * Upper-cases only the first letter, with the rules of the given language.
 * Languages without letter case (Arabic, Urdu) are unchanged.
 */
export function capitalizeFirst(text: string, locale: string): string {
  const first = text.codePointAt(0);
  if (first === undefined) return text;
  const firstChar = String.fromCodePoint(first);
  return firstChar.toLocaleUpperCase(locale) + text.slice(firstChar.length);
}

/** Same as capitalizeFirst for a React label: only plain text is changed. */
export function capitalizeLabel(label: ReactNode, locale: string): ReactNode {
  return typeof label === "string" ? capitalizeFirst(label, locale) : label;
}
