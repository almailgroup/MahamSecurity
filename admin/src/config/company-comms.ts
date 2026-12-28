import type { MessageKey } from "@/i18n/types";

import type { Viewer } from "./access";
import type { PanelName, PanelRule } from "./company-panel";

/*
 * Messages in the Company panel (owner 3, staff 4) and the Site panel (site management 6), batch
 * C6: support tickets, chat, SOS, notifications, news, announcements, send notification, send
 * email, the company's app pages (CMS) and feedback (docs/company-web/inventory-company-ops.md
 * §5.2, §6, §7, §8). The rules are the server's route and permission middleware; where the server
 * checks no key (SOS replies) the old portal's page key is used. company-panel.ts registers these
 * pages and menu items; pages, buttons and Server Actions all check `canComms` with the same keys.
 */

const allOf = (...permissions: string[]): PanelRule => ({ kind: "all", permissions });
const anyOf = (...permissions: string[]): PanelRule => ({ kind: "any", permissions });
const everyone: PanelRule = { kind: "everyone" };

const TICKETS = "supervisor_support_ticket_list";

/** What each part needs from a staff member's role. The owner and site management pass on their type. */
export const commsAccess = {
  /** Tickets the company raised to Admin need no key (checkSupervisorManagedSupportTicketPermission). */
  support: everyone,
  /** POST /support/create-ticket: types 3, 4, 5, 6, 8, no key. */
  supportCreate: everyone,
  /** Tickets of employees, sites and site supervisors ("managed" tickets). */
  supportManaged: allOf(TICKETS),
  supportManagedChat: allOf(TICKETS, "supervisor_support_ticket_view_chat"),
  supportManagedSend: allOf(TICKETS, "supervisor_support_ticket_view_chat", "supervisor_support_ticket_send_message"),
  supportManagedClose: allOf(TICKETS, "supervisor_support_ticket_view_chat", "supervisor_support_ticket_close"),
  /** POST /support/approve-ticket: the company owner only (JwtAuth 3). */
  supportApprove: allOf(TICKETS),
  /** POST /support/assign-ticket (escalated tickets): owner and staff with the list key. */
  supportAssign: allOf(TICKETS),
  /** GET /support/export-ticket: not site management. */
  supportExport: allOf(TICKETS),
  /** The inbox has no key (chat contacts are the server's rule). */
  chat: everyone,
  sos: allOf("sos_list"),
  /** POST /sos/response checks no key on the server; offered to those who may open SOS. */
  sosReply: allOf("sos_list"),
  sosExport: allOf("sos_list"),
  /** POST /sos/send-alert: site management (types 5, 6, 8). */
  sosSend: everyone,
  notifications: everyone,
  /** The news page: everyone reads what was sent to them; the management list needs the key. */
  news: everyone,
  newsManage: allOf("news_create_list"),
  newsAdd: allOf("news_create_list", "add_news"),
  newsEdit: allOf("news_create_list", "edit_news"),
  newsDelete: allOf("news_create_list", "delete_news"),
  newsStatus: allOf("news_create_list", "status_news"),
  announcements: everyone,
  announcementsManage: allOf("announcement_create_list"),
  announcementAdd: allOf("announcement_create_list", "add_announcement"),
  announcementEdit: allOf("announcement_create_list", "edit_announcement"),
  announcementDelete: allOf("announcement_create_list", "delete_announcement"),
  announcementStatus: allOf("announcement_create_list", "status_announcement"),
  /** GET /send-notification/list. */
  sendNotification: allOf("company_send_notification_list"),
  /** POST /send-notification/send and /resend. */
  sendNotificationSend: allOf("company_send_notification_add"),
  /** The send email page (the old route: either key). */
  sendEmail: anyOf("company_send_email_list", "company_send_email_add"),
  /** GET /send-email/list. */
  sendEmailList: allOf("company_send_email_list"),
  /** POST /send-email/send. */
  sendEmailSend: allOf("company_send_email_add"),
  /** GET /cms/get-cms (the company's own app pages). */
  cms: allOf("company_cms_page_view"),
  /** POST /cms/add-cms. */
  cmsEdit: allOf("company_cms_page_view", "company_cms_update"),
  /** POST /feedback/add-feedback: types 2, 3, 4, 5, 6, 8. */
  feedback: everyone,
} as const satisfies Record<string, PanelRule>;

export type CommsKey = keyof typeof commsAccess;

/** What site management may do (its own site; the server scopes every list). */
const SITE_KEYS: readonly CommsKey[] = [
  "support",
  "supportCreate",
  "supportManaged",
  "supportManagedChat",
  "supportManagedSend",
  "supportManagedClose",
  "chat",
  "sos",
  "sosReply",
  "sosExport",
  "sosSend",
  "notifications",
  "news",
  "announcements",
  "feedback",
];

/** Keys that only site management passes (the server refuses the company for them). */
const SITE_ONLY: readonly CommsKey[] = ["sosSend"];

/** Keys that only the company owner passes. */
const OWNER_ONLY: readonly CommsKey[] = ["supportApprove"];

/** The one check for pages, buttons and Server Actions. */
export function canComms(viewer: Viewer, key: CommsKey, panel: PanelName = "company"): boolean {
  const types = panel === "site" ? [6] : [3, 4];
  if (!types.includes(viewer.userType)) return false;
  if (panel === "site") return SITE_KEYS.includes(key);
  if (SITE_ONLY.includes(key)) return false;
  if (OWNER_ONLY.includes(key)) return viewer.userType === 3;
  if (viewer.userType === 3) return true;
  const rule: PanelRule = commsAccess[key];
  if (rule.kind === "all") return rule.permissions.every((name) => viewer.permissions.includes(name));
  if (rule.kind === "any") return rule.permissions.some((name) => viewer.permissions.includes(name));
  return true;
}

/** Pages of this area (the path without the language). Details pages live under them. */
export const commsPages = {
  companySupport: { panel: "company", path: "/company/support", titleKey: "companyComms.pages.support", rule: commsAccess.support },
  companySupportNew: { panel: "company", path: "/company/support/new", titleKey: "companyComms.pages.supportNew", rule: commsAccess.supportCreate },
  companyChat: { panel: "company", path: "/company/chat", titleKey: "companyComms.pages.chat", rule: commsAccess.chat },
  companySos: { panel: "company", path: "/company/sos", titleKey: "companyComms.pages.sos", rule: commsAccess.sos },
  companyNotifications: { panel: "company", path: "/company/notifications", titleKey: "companyComms.pages.notifications", rule: commsAccess.notifications },
  companyNews: { panel: "company", path: "/company/news", titleKey: "companyComms.pages.news", rule: commsAccess.news },
  companyNewsNew: { panel: "company", path: "/company/news/new", titleKey: "companyComms.pages.newsNew", rule: commsAccess.newsAdd },
  companyAnnouncements: { panel: "company", path: "/company/announcements", titleKey: "companyComms.pages.announcements", rule: commsAccess.announcements },
  companyAnnouncementNew: { panel: "company", path: "/company/announcements/new", titleKey: "companyComms.pages.announcementNew", rule: commsAccess.announcementAdd },
  companySendNotification: { panel: "company", path: "/company/send-notification", titleKey: "companyComms.pages.sendNotification", rule: commsAccess.sendNotification },
  companySendNotificationNew: { panel: "company", path: "/company/send-notification/new", titleKey: "companyComms.pages.sendNotificationNew", rule: commsAccess.sendNotificationSend },
  companySendEmail: { panel: "company", path: "/company/send-email", titleKey: "companyComms.pages.sendEmail", rule: commsAccess.sendEmail },
  companySendEmailNew: { panel: "company", path: "/company/send-email/new", titleKey: "companyComms.pages.sendEmailNew", rule: commsAccess.sendEmailSend },
  companyCms: { panel: "company", path: "/company/cms", titleKey: "companyComms.pages.appPages", rule: commsAccess.cms },
  siteSupport: { panel: "site", path: "/site/support", titleKey: "companyComms.pages.support", rule: everyone },
  siteSupportNew: { panel: "site", path: "/site/support/new", titleKey: "companyComms.pages.supportNew", rule: everyone },
  siteChat: { panel: "site", path: "/site/chat", titleKey: "companyComms.pages.chat", rule: everyone },
  siteSos: { panel: "site", path: "/site/sos", titleKey: "companyComms.pages.sos", rule: everyone },
  siteNotifications: { panel: "site", path: "/site/notifications", titleKey: "companyComms.pages.notifications", rule: everyone },
  siteNews: { panel: "site", path: "/site/news", titleKey: "companyComms.pages.news", rule: everyone },
  siteAnnouncements: { panel: "site", path: "/site/announcements", titleKey: "companyComms.pages.announcements", rule: everyone },
} as const satisfies Record<string, { panel: PanelName; path: `/${string}`; titleKey: MessageKey; rule: PanelRule }>;

export type CommsPageId = keyof typeof commsPages;

/** Menu icons of this area (drawn by panel-nav.tsx). */
export type CommsIcon = "chat" | "support" | "sos" | "news" | "announcements" | "sendNotification" | "sendEmail" | "appPages";

type CommsMenuItem = { id: string; kind: "page"; page: CommsPageId; labelKey: MessageKey; icon: CommsIcon; rule: PanelRule; countKey?: "chat" };

const item = (id: string, page: CommsPageId, icon: CommsIcon, labelKey: MessageKey): CommsMenuItem => ({
  id,
  kind: "page",
  page,
  labelKey,
  icon,
  rule: commsPages[page].rule,
  ...(icon === "chat" ? { countKey: "chat" as const } : {}),
});

/** Menu items, under the plan's heading Messages (and the app pages under Settings). */
export const commsMenus = {
  companyMessages: [
    item("chat", "companyChat", "chat", "companyComms.menu.chat"),
    item("support", "companySupport", "support", "companyComms.menu.support"),
    item("sos", "companySos", "sos", "companyComms.menu.sos"),
    item("news", "companyNews", "news", "companyComms.menu.news"),
    item("announcements", "companyAnnouncements", "announcements", "companyComms.menu.announcements"),
    item("send-notification", "companySendNotification", "sendNotification", "companyComms.menu.sendNotification"),
    item("send-email", "companySendEmail", "sendEmail", "companyComms.menu.sendEmail"),
  ],
  companySettings: [item("cms", "companyCms", "appPages", "companyComms.menu.appPages")],
  siteMessages: [
    item("chat", "siteChat", "chat", "companyComms.menu.chat"),
    item("support", "siteSupport", "support", "companyComms.menu.support"),
    item("sos", "siteSos", "sos", "companyComms.menu.sos"),
    item("news", "siteNews", "news", "companyComms.menu.news"),
    item("announcements", "siteAnnouncements", "announcements", "companyComms.menu.announcements"),
  ],
} as const;

/** Plain names of this area's permission keys, for the "no access" page. */
export const commsPermissionLabels: Record<string, MessageKey> = Object.fromEntries(
  [
    "supervisor_support_ticket_list",
    "supervisor_support_ticket_view_chat",
    "supervisor_support_ticket_send_message",
    "supervisor_support_ticket_close",
    "sos_list",
    "news_create_list",
    "add_news",
    "edit_news",
    "delete_news",
    "status_news",
    "announcement_create_list",
    "add_announcement",
    "edit_announcement",
    "delete_announcement",
    "status_announcement",
    "company_send_notification_list",
    "company_send_notification_add",
    "company_send_email_list",
    "company_send_email_add",
    "company_cms_page_view",
    "company_cms_update",
  ].map((name) => [name, `companyComms.permissions.${name}` as MessageKey]),
);
