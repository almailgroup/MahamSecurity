"use server";

import { refresh } from "next/cache";

import { UserType } from "@/config/access";

/** Company staff (GET /role/permission-list serves SUB_ADMIN and COMPANY_ROLE). */
const COMPANY_ROLE = 4;
import type { MenuCounts } from "@/config/menu";
import { fail, ok, type ActionResult } from "@/lib/action-result";

import { actionContext } from "../action-helpers";
import { actionApi } from "../api/client";
import { toMenuCounts, type AttendanceSummary } from "../shell";
import { readSessionUncached, writeSession } from "../session/store";

/**
 * For the browser's Socket.IO connection: the current access token, kept in memory only and asked
 * for again on every (re)connection. Null when signed out.
 */
export async function getSocketAuth(): Promise<{ token: string } | null> {
  const session = await readSessionUncached();
  return session ? { token: session.accessToken } : null;
}

/**
 * Socket `roleUpdated`: reload the sub admin's (2) or company staff member's (4) permission names
 * into the session (an empty list too) and refresh the page, so the menu and the page guards follow
 * the new role at once.
 */
export async function reloadPermissions(): Promise<ActionResult> {
  const { lang } = await actionContext();
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  if (session.user.userType !== UserType.SUB_ADMIN && session.user.userType !== COMPANY_ROLE) return ok(null);
  const result = await actionApi<unknown>("/role/permission-list", { lang }, session);
  if (!result.ok) return result;
  const permissions = Array.isArray(result.data)
    ? result.data.filter((name): name is string => typeof name === "string")
    : [];
  await writeSession({ ...(result.session ?? session), permissions });
  refresh();
  return ok(null);
}

/** Socket `notification`: fresh menu badge counts. */
export async function loadMenuCountsAction(): Promise<ActionResult<MenuCounts>> {
  const { lang } = await actionContext();
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  const result = await actionApi<AttendanceSummary>("/dashboard/today-attendance-summary", { lang }, session);
  if (!result.ok) return result;
  return ok(toMenuCounts(result.data));
}
