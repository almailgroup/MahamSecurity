import "server-only";

import { canAccess, featureAccess, type AccessRule } from "@/config/access";
import type { MessageKey } from "@/i18n/types";
import { fail, type ActionError } from "@/lib/action-result";

import { viewerOf } from "./auth";
import { readSessionUncached } from "./session/store";
import type { SessionData } from "./session/types";

/*
 * Server Actions check the same rules as the pages and buttons, again, before calling the backend
 * (the backend checks them a third time).
 */

export type Refused = { ok: false; error: ActionError };

export const isRefused = (value: SessionData | Refused): value is Refused => "ok" in value;

/** The session when the signed-in person passes `rule` (a featureAccess name or a rule). */
export async function sessionAllowedTo(rule: keyof typeof featureAccess | AccessRule): Promise<SessionData | Refused> {
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  const check = typeof rule === "string" ? featureAccess[rule] : rule;
  if (!canAccess(viewerOf(session), check)) return fail({ kind: "permission" });
  return session;
}

/** The first problem of each field from a zod check whose messages are dictionary keys, translated. */
export function fieldMessages(issues: readonly { path: readonly PropertyKey[]; message: string }[], t: (key: MessageKey) => string): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of issues) {
    const field = String(issue.path[0] ?? "");
    if (field && !fields[field]) fields[field] = t(issue.message as MessageKey);
  }
  return fields;
}

/** A 422 from the backend names its own fields; the form's fields may have other names. */
export function renameFields(error: ActionError, names: Record<string, string>): ActionError {
  if (error.kind !== "fields") return error;
  const fields: Record<string, string> = {};
  for (const [field, message] of Object.entries(error.fields)) fields[names[field] ?? field] = message;
  return { kind: "fields", fields };
}
