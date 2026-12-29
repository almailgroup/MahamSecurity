import "server-only";

import type { Locale } from "@/i18n/config";
import type { ContentLang } from "@/lib/content/languages";
import { readPublicCms } from "@/lib/public/legal";
import { toPublicPass, type PublicPass } from "@/lib/public/visitor-pass";

import { publicApi } from "./api/client";
import { cleanHtml } from "./sanitize";
import { imageBase } from "./time/load";

/*
 * Reads for the public pages (no session): the legal texts and the visitor pass. Both endpoints
 * need no sign-in on the backend. The `lang` header is always sent: without it the backend answers
 * the legal pages in Arabic.
 */

export type LegalText = { ok: true; html: string } | { ok: false };

/** GET /cms/public-cms?type= in one language, cleaned for showing ("" when not written yet). */
export async function loadLegalText(type: number, lang: ContentLang): Promise<LegalText> {
  const result = await publicApi<unknown>("/cms/public-cms", { query: { type }, lang });
  if (!result.ok) return { ok: false };
  return { ok: true, html: cleanHtml(readPublicCms(result.data)) };
}

/** `now`: when the pass was read, for Active or Expired. */
export type PassResult = { kind: "found"; pass: PublicPass; now: number } | { kind: "missing" } | { kind: "failed" };

/** GET /visitor/public/pass/:id with the record id or the pass number (already checked by passCodeOf). */
export async function loadPublicPass(code: string, lang: Locale): Promise<PassResult> {
  const result = await publicApi<unknown>(`/visitor/public/pass/${encodeURIComponent(code)}`, { lang });
  if (!result.ok) {
    // 404 visitor.visitor_not_found; a 400 or 422 for an id the server cannot read is not found too.
    return result.status === 404 || result.status === 400 || result.status === 422 ? { kind: "missing" } : { kind: "failed" };
  }
  const pass = toPublicPass(result.data, imageBase());
  return pass ? { kind: "found", pass, now: Date.now() } : { kind: "missing" };
}
