import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import type { Viewer } from "@/config/access";
import {
  canPanelAccess,
  missingPermissions,
  panelPages,
  type PanelName,
  type PanelPageId,
  type PanelRule,
} from "@/config/company-panel";
import { dashboardPath, panelOfUserType } from "@/config/panels";
import { getLocale } from "@/i18n/server";

import { pageApi, type ApiResult } from "./api/client";
import { requireSession, viewerOf } from "./auth";
import type { SessionData } from "./session/types";
import { companyNameOf, type BackendUser } from "./session/user";
import type { Profile } from "./shell";

/**
 * The session of the Company or Site panel. Signed-out people go to sign-in (the proxy already
 * sends them); an account of another panel goes to its own panel's Dashboard.
 */
export async function requirePanelSession(panel: PanelName): Promise<{ session: SessionData; viewer: Viewer }> {
  const session = await requireSession();
  const own = panelOfUserType(session.user.userType);
  if (own !== panel) {
    const lang = await getLocale();
    redirect(own ? `/${lang}${dashboardPath(own)}` : `/${lang}/login`);
  }
  return { session, viewer: viewerOf(session) };
}

export type PanelAccess = { allowed: boolean; missing: string[]; session: SessionData; viewer: Viewer };

/** Page guard: `const access = await requirePanelPage("companySeeAll")`, then `if (!access.allowed) return <PanelNoAccess …/>`. */
export async function requirePanelPage(id: PanelPageId): Promise<PanelAccess> {
  const page = panelPages[id];
  return requirePanelRule(page.panel, page.rule);
}

export async function requirePanelRule(panel: PanelName, rule: PanelRule): Promise<PanelAccess> {
  const { session, viewer } = await requirePanelSession(panel);
  return { allowed: canPanelAccess(viewer, rule, panel), missing: missingPermissions(viewer, rule), session, viewer };
}

/** GET /user/get-profile, once per render, for the panels (owners, staff with `company_profile_view`, site management). */
export const loadPanelProfile = cache((): Promise<ApiResult<Profile>> => pageApi<Profile>("/user/get-profile"));

/**
 * The name in the header: the company's name for its owner (from the session, else the profile);
 * staff and site management get no company from the backend yet, so null (the panel's own name shows).
 */
export async function headerCompanyName(session: SessionData, profile: ApiResult<Profile> | null): Promise<string | null> {
  if (session.user.userType !== 3) return null;
  const fromProfile = profile?.ok ? companyNameOf(profile.data as BackendUser) : "";
  return fromProfile || session.user.company?.name || null;
}
