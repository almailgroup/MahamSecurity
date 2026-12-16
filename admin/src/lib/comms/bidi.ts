/**
 * Names and titles that people type go into sentences of the other language too: “Close the ticket
 * «لا يمكن …»?” or «حذف المجموعة Night shift؟». Wrapped in Unicode isolates (FSI … PDI) when their
 * script runs the other way from the page, they keep their own order and do not pull the quotes and
 * words around them along. Text in the page's own direction is left as it is.
 */
const RTL_LETTER = /[֐-ࣿיִ-﷿ﹰ-﻿]/;
const LTR_LETTER = /[A-Za-zÀ-ɏ]/;

export function isolate(text: string, locale: string): string {
  if (!text) return text;
  const foreign = locale === "ar" ? LTR_LETTER.test(text) : RTL_LETTER.test(text);
  return foreign ? `⁨${text}⁩` : text;
}
