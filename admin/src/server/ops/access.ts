import "server-only";

import type { Viewer } from "@/config/access";
import type { PanelName } from "@/config/company-panel";
import { canOps, type OpsKey } from "@/config/company-ops";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import type { Me } from "@/lib/ops/incidents";

import { actionContext } from "../action-helpers";
import { actionApi } from "../api/client";
import { viewerOf } from "../auth";
import { readSessionUncached } from "../session/store";
import type { SessionData } from "../session/types";
import type { Refused } from "../team-access";

/*
 * Server Actions of the operations pages check `canOps` again (the same key as the button) before
 * calling the backend, which checks a third time. The panel comes from the signed-in account
 * (site management 6 → Site panel, owner and staff → Company panel), never from the browser.
 */

export type OpsSession = { session: SessionData; panel: PanelName; viewer: Viewer; me: Me };

export const panelOfType = (userType: number): PanelName | null => (userType === 6 ? "site" : userType === 3 || userType === 4 ? "company" : null);

export const meOf = (session: SessionData): Me => ({ id: session.user.id, userType: session.user.userType, roleId: session.user.roleId ?? "" });

export async function opsSession(...keys: OpsKey[]): Promise<OpsSession | Refused> {
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  const panel = panelOfType(session.user.userType);
  if (!panel) return fail({ kind: "permission" });
  const viewer = viewerOf(session);
  if (!keys.every((key) => canOps(viewer, key, panel))) return fail({ kind: "permission" });
  return { session, panel, viewer, me: meOf(session) };
}

export const refused = (value: OpsSession | Refused): value is Refused => "ok" in value;

export type Call = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: Record<string, string | number | boolean | null | undefined>;
  body?: unknown;
};

/** One backend call for a Server Action of an already checked session. */
export async function opsApi<T = unknown>(
  access: Pick<OpsSession, "session">,
  path: string,
  call: Call = {},
): Promise<ActionResult<T | null>> {
  const { lang } = await actionContext();
  const result = await actionApi<T>(path, { method: call.method ?? "GET", lang, query: call.query, body: call.body }, access.session);
  if (!result.ok) return fail(result.error);
  return ok((result.data ?? null) as T | null, result.message ?? undefined);
}

/** The check and the call in one: `opsCall("incidentAssign", "/incident-report/assign-incident-report", { … })`. */
export async function opsCall<T = unknown>(key: OpsKey | OpsKey[], path: string, call: Call = {}) {
  const access = await opsSession(...(Array.isArray(key) ? key : [key]));
  if (refused(access)) return access;
  return opsApi<T>(access, path, call);
}
