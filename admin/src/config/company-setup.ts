import type { MessageKey } from "@/i18n/types";

import type { Viewer } from "./access";
import type { PanelName, PanelRule } from "./company-panel";

/*
 * Company setup in the Company panel (owner 3, staff 4), batch C7: the profile update and account
 * delete requests, and the settings (company profile, common settings, selfie reminders, holidays,
 * attendance grace), docs/company-web/inventory-company-people.md §4.8, §4.9 and §7.
 * - The rules are the server's permission middleware. GET /user/account-delete-request-list checks
 *   no key on the server: the old portal's `account_delete_req_list` is used (listed in the report).
 * - Site management has none of these pages: the old portal leaves both request pages out of its
 *   routes and menu, and it has no company setup.
 * company-panel.ts registers these pages and menu items; pages, buttons and Server Actions all
 * check `canSetup` with the same keys.
 */

const allOf = (...permissions: string[]): PanelRule => ({ kind: "all", permissions });
const anyOf = (...permissions: string[]): PanelRule => ({ kind: "any", permissions });

/** What each part needs from a staff member's role. The owner passes on their type. */
export const setupAccess = {
  deleteRequests: allOf("account_delete_req_list"),
  deleteDecide: allOf("account_delete_req_list", "account_delete_req_approve_reject"),
  profileRequests: allOf("view_request_profile_list"),
  profileDecide: allOf("view_request_profile_list", "request_profile_status_action"),
  /** The settings page: any of its tabs. */
  settings: anyOf("company_setting_view", "common_setting_view", "selfie_reminder_setting_view", "holiday_setting_view", "grace_setting_view"),
  companyProfile: allOf("company_setting_view"),
  companyProfileEdit: allOf("company_setting_view", "company_setting_update"),
  common: allOf("common_setting_view"),
  commonEdit: allOf("common_setting_view", "common_setting_update"),
  selfie: allOf("selfie_reminder_setting_view"),
  selfieEdit: allOf("selfie_reminder_setting_view", "selfie_reminder_setting_update"),
  holidays: allOf("holiday_setting_view"),
  holidayEdit: allOf("holiday_setting_view", "holiday_setting_update"),
  grace: allOf("grace_setting_view"),
  /** POST, PUT and DELETE /grace-config and the employee group writes need `grace_setting_update`. */
  graceEdit: allOf("grace_setting_view", "grace_setting_update"),
} as const satisfies Record<string, PanelRule>;

export type SetupKey = keyof typeof setupAccess;

/** The one check for pages, buttons and Server Actions. Site management gets none of these. */
export function canSetup(viewer: Viewer, key: SetupKey, panel: PanelName = "company"): boolean {
  if (panel !== "company" || ![3, 4].includes(viewer.userType)) return false;
  if (viewer.userType === 3) return true;
  const rule: PanelRule = setupAccess[key];
  if (rule.kind === "all") return rule.permissions.every((name) => viewer.permissions.includes(name));
  if (rule.kind === "any") return rule.permissions.some((name) => viewer.permissions.includes(name));
  return true;
}

/** The settings tabs, in the order the page shows them; a staff member lands on the first one they may see. */
export const SETTINGS_TABS = [
  { id: "profile", page: "companySettings", key: "companyProfile" },
  { id: "common", page: "companySettingsCommon", key: "common" },
  { id: "selfie", page: "companySettingsSelfie", key: "selfie" },
  { id: "holidays", page: "companySettingsHolidays", key: "holidays" },
  { id: "grace", page: "companySettingsGrace", key: "grace" },
] as const satisfies readonly { id: string; page: SetupPageId; key: SetupKey }[];

export type SettingsTab = (typeof SETTINGS_TABS)[number]["id"];

/** Pages of this area (the path without the language). */
export const setupPages = {
  companyProfileRequests: { panel: "company", path: "/company/profile-requests", titleKey: "setup.pages.profileRequests", rule: setupAccess.profileRequests },
  companyDeleteRequests: { panel: "company", path: "/company/delete-requests", titleKey: "setup.pages.deleteRequests", rule: setupAccess.deleteRequests },
  companySettings: { panel: "company", path: "/company/settings", titleKey: "setup.pages.settings", rule: setupAccess.settings },
  companySettingsCommon: { panel: "company", path: "/company/settings/common", titleKey: "setup.pages.common", rule: setupAccess.common },
  companySettingsSelfie: { panel: "company", path: "/company/settings/selfie-reminders", titleKey: "setup.pages.selfie", rule: setupAccess.selfie },
  companySettingsHolidays: { panel: "company", path: "/company/settings/holidays", titleKey: "setup.pages.holidays", rule: setupAccess.holidays },
  companySettingsGrace: { panel: "company", path: "/company/settings/grace", titleKey: "setup.pages.grace", rule: setupAccess.grace },
} as const satisfies Record<string, { panel: PanelName; path: `/${string}`; titleKey: MessageKey; rule: PanelRule }>;

export type SetupPageId = keyof typeof setupPages;

/** Menu icons of this area (drawn by panel-nav.tsx). */
export type SetupIcon = "profileRequests" | "deleteRequests" | "companySettings";

type SetupMenuItem = { id: string; kind: "page"; page: SetupPageId; labelKey: MessageKey; icon: SetupIcon; rule: PanelRule };

const item = (id: string, page: SetupPageId, icon: SetupIcon, labelKey: MessageKey): SetupMenuItem => ({
  id,
  kind: "page",
  page,
  labelKey,
  icon,
  rule: setupPages[page].rule,
});

/** Menu items, under the plan's headings: the two request lists first in Requests, the settings in Settings. */
export const setupMenus = {
  companyRequests: [
    item("profile-requests", "companyProfileRequests", "profileRequests", "setup.menu.profileRequests"),
    item("delete-requests", "companyDeleteRequests", "deleteRequests", "setup.menu.deleteRequests"),
  ],
  companySettings: [item("company-settings", "companySettings", "companySettings", "setup.menu.settings")],
} as const;

/** Plain names of this area's permission keys, for the "no access" page. */
export const setupPermissionLabels: Record<string, MessageKey> = Object.fromEntries(
  [
    "account_delete_req_list",
    "account_delete_req_approve_reject",
    "view_request_profile_list",
    "request_profile_status_action",
    "company_setting_view",
    "company_setting_update",
    "common_setting_view",
    "common_setting_update",
    "selfie_reminder_setting_view",
    "selfie_reminder_setting_update",
    "holiday_setting_view",
    "holiday_setting_update",
    "grace_setting_view",
    "grace_setting_update",
  ].map((name) => [name, `setup.permissions.${name}` as MessageKey]),
);
