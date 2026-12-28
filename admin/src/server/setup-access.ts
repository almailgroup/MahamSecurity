import "server-only";

import { canSetup, type SetupKey } from "@/config/company-setup";
import { fail, ok, type ActionResult } from "@/lib/action-result";

import { actionContext } from "./action-helpers";
import { actionApi } from "./api/client";
import { viewerOf } from "./auth";
import { readSessionUncached } from "./session/store";
import type { SessionData } from "./session/types";
import type { Refused } from "./team-access";

/*
 * Server Actions of the request and settings pages check `canSetup` again (the same key as the
 * button) before calling the backend, which checks a third time. Site management has none.
 */

export async function setupSession(key: SetupKey): Promise<SessionData | Refused> {
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  if (!canSetup(viewerOf(session), key)) return fail({ kind: "permission" });
  return session;
}

type Call = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: Record<string, string | number | boolean | null | undefined>;
  body?: unknown;
};

/** One backend call for a Server Action: the check, the call, and the answer in the one result shape. */
export async function setupCall<T = unknown>(
  key: SetupKey,
  path: string,
  call: Call,
  given?: SessionData,
): Promise<ActionResult<{ data: T | null; message: string; meta: unknown }>> {
  const { lang } = await actionContext();
  const session = given ?? (await setupSession(key));
  if ("ok" in session) return session;
  const result = await actionApi<T>(path, { method: call.method ?? "GET", lang, query: call.query, body: call.body }, session);
  if (!result.ok) return fail(result.error);
  return ok({ data: (result.data ?? null) as T | null, message: result.message ?? "", meta: result.meta });
}
