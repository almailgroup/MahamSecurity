import "server-only";

import { canAccess, type AccessRule, type Viewer } from "@/config/access";
import { canComms, type CommsKey } from "@/config/company-comms";
import type { PanelName } from "@/config/company-panel";
import { fail } from "@/lib/action-result";

import { viewerOf } from "./auth";
import { readSessionUncached } from "./session/store";
import type { SessionData } from "./session/types";
import type { Refused } from "./team-access";

/*
 * The Server Actions of support, SOS, notifications, news, announcements, sends and website pages
 * are shared by the Admin panel and the Company and Site panels (batch C6). An Admin session is
 * checked exactly as before (`canAccess` with the Admin rule); a company owner, staff member or
 * site management session is checked with `canComms` and the Company panel key. The panel comes
 * from the signed-in account, never from the browser.
 */

export const commsPanelOf = (userType: number): PanelName | null =>
  userType === 6 ? "site" : userType === 3 || userType === 4 ? "company" : null;

/** True for Admin accounts (platform owner 1, sub admin 2). */
export const isAdminType = (userType: number) => userType === 1 || userType === 2;

/** The check for one viewer: the Admin rule for Admin accounts, the panel key for company accounts. */
export function commsAllowed(viewer: Viewer, adminRule: AccessRule | null, key: CommsKey | readonly CommsKey[] | null): boolean {
  if (isAdminType(viewer.userType)) return adminRule ? canAccess(viewer, adminRule) : false;
  const panel = commsPanelOf(viewer.userType);
  if (!panel || !key) return false;
  const keys: readonly CommsKey[] = typeof key === "string" ? [key] : key;
  return keys.every((entry) => canComms(viewer, entry, panel));
}

/** The session when the signed-in person passes the rule of their panel. */
export async function commsSession(
  adminRule: AccessRule | null,
  key: CommsKey | readonly CommsKey[] | null,
): Promise<SessionData | Refused> {
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  if (!commsAllowed(viewerOf(session), adminRule, key)) return fail({ kind: "permission" });
  return session;
}

/** True when the session belongs to a company owner, staff member or site management. */
export const isPanelSession = (session: SessionData) => commsPanelOf(session.user.userType) !== null;
