import "server-only";

import { cache } from "react";

import { canAccess, featureAccess } from "@/config/access";
import type { MenuCounts } from "@/config/menu";
import { positiveCount as count, toMenuCounts, type AttendanceSummary } from "@/lib/menu-counts";

import { pageApi, type ApiResult } from "./api/client";
import { viewerOf } from "./auth";
import type { SessionData } from "./session/types";
import type { BackendUser } from "./session/user";

export { toMenuCounts, type AttendanceSummary };

/** Sidebar counts. A failure only hides the badges; the page still opens. */
export async function loadMenuCounts(): Promise<MenuCounts> {
  const result = await pageApi<AttendanceSummary>("/dashboard/today-attendance-summary");
  return result.ok ? toMenuCounts(result.data) : {};
}

/** GET /user/get-profile: the person's own details. */
export type Profile = BackendUser & {
  notificationCount?: unknown;
  has2faSecret?: unknown;
  is2faInconsistent?: unknown;
  language?: unknown;
};

/** Read once per render: the layout (bell) and the profile pages share it. */
export const loadProfile = cache((): Promise<ApiResult<Profile>> => pageApi<Profile>("/user/get-profile"));

/**
 * The bell's first number: `notificationCount` from GET /user/get-profile (the socket keeps it up to
 * date after that). A sub admin without `admin_profile_view` cannot read the profile, so their bell
 * starts at 0 and only the socket fills it, as in the old portal.
 */
export async function loadNotificationCount(session: SessionData): Promise<number> {
  if (!canAccess(viewerOf(session), featureAccess.profileView)) return 0;
  const result = await loadProfile();
  return result.ok ? count(result.data?.notificationCount) : 0;
}
