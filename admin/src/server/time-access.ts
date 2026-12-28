import "server-only";

import type { PanelName } from "@/config/company-panel";
import { canTime, type TimeKey } from "@/config/company-time";
import { fail, ok, type ActionResult } from "@/lib/action-result";

import { actionContext } from "./action-helpers";
import { actionApi } from "./api/client";
import { viewerOf } from "./auth";
import { readSessionUncached } from "./session/store";
import type { SessionData } from "./session/types";
import type { Refused } from "./team-access";

/*
 * Server Actions of the time and attendance pages check `canTime` again (the same key as the button)
 * before calling the backend, which checks a third time. Admin's `sessionAllowedTo` only knows the
 * Admin panel's types, so the panels have their own check here.
 */

export async function timeSession(key: TimeKey, panel: PanelName = "company"): Promise<SessionData | Refused> {
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  if (!canTime(viewerOf(session), key, panel)) return fail({ kind: "permission" });
  return session;
}

type Call = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: Record<string, string | number | boolean | null | undefined>;
  body?: unknown;
};

/** One backend call for a Server Action: the check, the call, and the answer in the one result shape. */
export async function timeCall<T = unknown>(
  key: TimeKey,
  path: string,
  call: Call,
): Promise<ActionResult<{ data: T | null; message: string }>> {
  const { lang } = await actionContext();
  const session = await timeSession(key);
  if ("ok" in session) return session;
  const result = await actionApi<T>(path, { method: call.method ?? "GET", lang, query: call.query, body: call.body }, session);
  if (!result.ok) return fail(result.error);
  return ok({ data: (result.data ?? null) as T | null, message: result.message ?? "" });
}
