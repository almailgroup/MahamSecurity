import type { MessageKey } from "@/i18n/types";

import type { Viewer } from "./access";
import { commsMenus, commsPages, commsPermissionLabels, type CommsIcon } from "./company-comms";
import { PEOPLE_PERMISSION_LABEL_KEYS, peopleMenus, peoplePages, type PeopleIcon } from "./company-people";
import { opsMenus, opsPages, opsPermissionLabels, type OpsIcon } from "./company-ops";
import { payMenus, payPages, payPermissionLabels, type PayIcon } from "./company-pay";
import { setupMenus, setupPages, setupPermissionLabels, type SetupIcon } from "./company-setup";
import { timeMenus, timePages, timePermissionLabels, type TimeIcon } from "./company-time";

/*
 * The Company panel (company owner 3, company staff 4) and the Site panel (site management 6):
 * their pages, menus and access rules (docs/company-web/inventory-company-people.md §2).
 * - The company owner passes every rule; site management passes every rule of the Site panel.
 * - A staff member (4) needs the permission names of their role (GET /role/permission-list):
 *   all of them for `all`, one for `any`.
 * Later batches add a page in `panelPages`, an entry in a menu group below and, where needed, a
 * rule; nothing else has to change.
 */

export type PanelName = "company" | "site";

export type PanelRule =
  | { kind: "everyone" }
  | { kind: "all"; permissions: readonly string[] }
  | { kind: "any"; permissions: readonly string[] };

const everyone: PanelRule = { kind: "everyone" };
const allOf = (...permissions: string[]): PanelRule => ({ kind: "all", permissions });

/** Account types of each panel. */
export const PANEL_TYPES: Record<PanelName, readonly number[]> = { company: [3, 4], site: [6] };

/** True when the viewer may use what the rule protects in that panel. */
export function canPanelAccess(viewer: Viewer, rule: PanelRule, panel: PanelName = "company"): boolean {
  if (!PANEL_TYPES[panel].includes(viewer.userType)) return false;
  if (viewer.userType !== 4) return true;
  switch (rule.kind) {
    case "everyone":
      return true;
    case "all":
      return rule.permissions.every((name) => viewer.permissions.includes(name));
    case "any":
      return rule.permissions.some((name) => viewer.permissions.includes(name));
  }
}

/** The permission names a staff member lacks for a rule (all of them for `any`), for the "no access" page. */
export function missingPermissions(viewer: Viewer, rule: PanelRule): string[] {
  if (viewer.userType !== 4 || rule.kind === "everyone") return [];
  const missing = rule.permissions.filter((name) => !viewer.permissions.includes(name));
  if (rule.kind === "any") return missing.length === rule.permissions.length ? [...rule.permissions] : [];
  return missing;
}

/** What the Company panel shows, by the role's permission names (the old client and server rules). */
export const companyAccess = {
  /** The dashboard's content (every default role has it). */
  dashboard: allOf("company_dashboard"),
  sos: allOf("sos_list"),
  /** Today's attendance numbers. */
  attendance: allOf("attendance_list"),
  totalSites: allOf("site_list"),
  totalSiteSupervisors: allOf("site_supervisor_list"),
  totalEmployees: allOf("employee_list"),
  sitesTable: allOf("site_list"),
  employeesTable: allOf("employee_list"),
  /** GET /scheduling/employee-availability and the two "without" lists. */
  availability: allOf("employee_availability_list"),
  /** GET /user/get-profile. */
  profileView: allOf("company_profile_view"),
  /** PUT /user/update-personal-profile and the email or mobile codes. */
  profileEdit: allOf("company_profile_view", "company_profile_update"),
  /** POST /user/auth/change-password. */
  ownPassword: allOf("company_changes_password"),
} as const satisfies Record<string, PanelRule>;

/** Every page of the two panels: path without the language, title, and who may open it. */
export const panelPages = {
  companyDashboard: { panel: "company", path: "/company/dashboard", titleKey: "panel.pages.dashboard", rule: everyone },
  companySeeAll: { panel: "company", path: "/company/dashboard/all", titleKey: "panel.pages.seeAll", rule: companyAccess.dashboard },
  companyAccount: { panel: "company", path: "/company/account", titleKey: "panel.pages.account", rule: everyone },
  companyPassword: { panel: "company", path: "/company/account/password", titleKey: "panel.pages.password", rule: companyAccess.ownPassword },
  companyTwoStep: { panel: "company", path: "/company/account/two-step", titleKey: "panel.pages.twoStep", rule: everyone },
  companyEmail: { panel: "company", path: "/company/account/email", titleKey: "panel.pages.email", rule: companyAccess.profileEdit },
  companyMobile: { panel: "company", path: "/company/account/mobile", titleKey: "panel.pages.mobile", rule: companyAccess.profileEdit },
  siteDashboard: { panel: "site", path: "/site/dashboard", titleKey: "panel.pages.dashboard", rule: everyone },
  siteAccount: { panel: "site", path: "/site/account", titleKey: "panel.pages.account", rule: everyone },
  sitePassword: { panel: "site", path: "/site/account/password", titleKey: "panel.pages.password", rule: everyone },
  siteTwoStep: { panel: "site", path: "/site/account/two-step", titleKey: "panel.pages.twoStep", rule: everyone },
  siteEmail: { panel: "site", path: "/site/account/email", titleKey: "panel.pages.email", rule: everyone },
  siteMobile: { panel: "site", path: "/site/account/mobile", titleKey: "panel.pages.mobile", rule: everyone },
  ...timePages,
  ...peoplePages,
  ...payPages,
  ...opsPages,
  ...setupPages,
  ...commsPages,
} as const satisfies Record<
  string,
  { panel: PanelName; path: `/${string}`; titleKey: MessageKey; rule: PanelRule }
>;

export type PanelPageId = keyof typeof panelPages;

/** The page a path (without the language) belongs to: the longest matching page path. */
export function findPanelPage(path: string): PanelPageId | null {
  let found: PanelPageId | null = null;
  for (const [id, page] of Object.entries(panelPages) as [PanelPageId, (typeof panelPages)[PanelPageId]][]) {
    if (path === page.path || path.startsWith(`${page.path}/`)) {
      if (!found || page.path.length > panelPages[found].path.length) found = id;
    }
  }
  return found;
}

/** Plain names of the permission keys a "no access" page can name. Unknown keys show as they are. */
export const PERMISSION_LABEL_KEYS: Record<string, MessageKey> = {
  company_dashboard: "panel.permissions.company_dashboard",
  company_profile_view: "panel.permissions.company_profile_view",
  company_profile_update: "panel.permissions.company_profile_update",
  company_changes_password: "panel.permissions.company_changes_password",
  ...timePermissionLabels,
  ...PEOPLE_PERMISSION_LABEL_KEYS,
  ...payPermissionLabels,
  ...opsPermissionLabels,
  ...setupPermissionLabels,
  ...commsPermissionLabels,
};

/** Icons are named here and drawn by the menu (a client component). */
export type PanelIcon = "dashboard" | "account" | "oldPortal" | TimeIcon | PeopleIcon | PayIcon | OpsIcon | SetupIcon | CommsIcon;

export type PanelMenuItem = {
  id: string;
  labelKey: MessageKey;
  icon: PanelIcon;
  rule: PanelRule;
  /** A live count next to the words (the chat's unread messages). */
  countKey?: "chat";
} & (
  | { kind: "page"; page: PanelPageId }
  /** Opens outside this portal in a new tab, with one line under it. */
  | { kind: "external"; href: (lang: string) => string; helpKey: MessageKey }
);

export type PanelMenuGroup = { id: string; labelKey: MessageKey; items: PanelMenuItem[] };

/** The old portal, where pages that are not rebuilt yet still live. */
export const OLD_PORTAL_ORIGIN = "https://maham.solutions";

/** The old portal's sign-in for the panel (its own session, so it signs in again there). */
export const oldPortalSignIn = (panel: PanelName, lang: string) => `${OLD_PORTAL_ORIGIN}/${lang}/${panel}/auth/login`;

/** A page of the old portal (`/leave?companyStatus=1`), for tiles whose new page does not exist yet. */
export const oldPortalPage = (panel: PanelName, lang: string, path: `/${string}`) =>
  `${OLD_PORTAL_ORIGIN}/${lang}/${panel}${path}`;

const oldPortalItem = (panel: PanelName): PanelMenuItem => ({
  id: "old-portal",
  kind: "external",
  labelKey: "panel.menu.oldPortal",
  helpKey: "panel.menu.oldPortalHelp",
  icon: "oldPortal",
  rule: everyone,
  href: (lang) => oldPortalSignIn(panel, lang),
});

/** The plan's order under Messages (items of C5, C6 and C8b): policies after announcements. */
const MESSAGES_ORDER = ["chat", "support", "sos", "news", "announcements", "policies", "send-notification", "send-email"];
const inMessagesOrder = (items: PanelMenuItem[]) => [...items].sort((a, b) => MESSAGES_ORDER.indexOf(a.id) - MESSAGES_ORDER.indexOf(b.id));

/**
 * The menus, with the plan's plain headings (Home, People, Sites, Daily work, Requests, Messages,
 * Settings). Only built pages are listed; a heading with no visible item is hidden.
 */
export const panelMenus: Record<PanelName, PanelMenuGroup[]> = {
  company: [
    {
      id: "home",
      labelKey: "panel.menu.home",
      items: [{ id: "dashboard", kind: "page", page: "companyDashboard", labelKey: "panel.menu.dashboard", icon: "dashboard", rule: everyone }],
    },
    { id: "people", labelKey: "companyPeople.menu.people", items: [...peopleMenus.companyPeople] },
    { id: "sites", labelKey: "companyPeople.menu.sitesGroup", items: [...peopleMenus.companySites] },
    { id: "daily-work", labelKey: "time.menu.dailyWork", items: [...timeMenus.companyDailyWork, ...payMenus.companyLeave, ...opsMenus.companyDailyWork, ...payMenus.companyMoney] },
    { id: "requests", labelKey: "time.menu.requests", items: [...setupMenus.companyRequests, ...timeMenus.companyRequests, ...opsMenus.companyRequests] },
    { id: "messages", labelKey: "ops.menu.messages", items: inMessagesOrder([...opsMenus.companyMessages, ...commsMenus.companyMessages]) },
    {
      id: "settings",
      labelKey: "panel.menu.settings",
      items: [{ id: "account", kind: "page", page: "companyAccount", labelKey: "panel.menu.account", icon: "account", rule: everyone }, ...setupMenus.companySettings, ...payMenus.companySettings, ...commsMenus.companySettings],
    },
    { id: "more", labelKey: "panel.menu.more", items: [oldPortalItem("company")] },
  ],
  site: [
    {
      id: "home",
      labelKey: "panel.menu.home",
      items: [{ id: "dashboard", kind: "page", page: "siteDashboard", labelKey: "panel.menu.dashboard", icon: "dashboard", rule: everyone }],
    },
    { id: "people", labelKey: "companyPeople.menu.people", items: [...peopleMenus.sitePeople] },
    { id: "scheduling", labelKey: "time.menu.schedulingGroup", items: [...timeMenus.siteScheduling] },
    { id: "attendance", labelKey: "time.menu.attendanceGroup", items: [...timeMenus.siteAttendance] },
    { id: "leave-penalties", labelKey: "pay.menu.siteGroup", items: [...payMenus.site] },
    { id: "daily-work", labelKey: "ops.menu.dailyWork", items: [...opsMenus.siteDailyWork] },
    { id: "requests", labelKey: "ops.menu.requests", items: [...opsMenus.siteRequests] },
    { id: "messages", labelKey: "ops.menu.messages", items: inMessagesOrder([...opsMenus.siteMessages, ...commsMenus.siteMessages]) },
    {
      id: "settings",
      labelKey: "panel.menu.settings",
      items: [{ id: "account", kind: "page", page: "siteAccount", labelKey: "panel.menu.account", icon: "account", rule: everyone }, ...peopleMenus.siteSettings],
    },
    { id: "more", labelKey: "panel.menu.more", items: [oldPortalItem("site")] },
  ],
};

/** The menu groups and items the viewer may see; empty groups are dropped. */
export function visiblePanelMenu(panel: PanelName, viewer: Viewer): PanelMenuGroup[] {
  return panelMenus[panel]
    .map((group) => ({ ...group, items: group.items.filter((entry) => canPanelAccess(viewer, entry.rule, panel)) }))
    .filter((group) => group.items.length > 0);
}

/** A menu item's address without the language (pages) or in full (external). */
export function panelItemHref(entry: PanelMenuItem, lang: string): string {
  return entry.kind === "page" ? panelPages[entry.page].path : entry.href(lang);
}
