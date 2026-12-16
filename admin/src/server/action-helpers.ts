import "server-only";

import { getTranslator } from "@/i18n/server";
import type { Translator } from "@/i18n/translate";
import type { Locale } from "@/i18n/config";
import { fail, type ActionError } from "@/lib/action-result";

import { requestLocale } from "./request";

/** The language and translator inside a Server Action. */
export async function actionContext(): Promise<{ lang: Locale; t: Translator["t"] }> {
  const lang = await requestLocale();
  return { lang, t: getTranslator(lang).t };
}

/** A failure with our own sentence (already translated). */
export const failWith = (message: string): { ok: false; error: ActionError } =>
  fail({ kind: "message", message });

/** Field messages (already translated), shown under the fields like a 422 from the server. */
export const failFields = (fields: Record<string, string>): { ok: false; error: ActionError } =>
  fail({ kind: "fields", fields });

/** A plain object from what the browser sent, or an empty one. */
export function record(input: unknown): Record<string, unknown> {
  return typeof input === "object" && input !== null && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
}

export function text(value: unknown, max = 500): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}
