import { allOf, pageAccess, type AccessRule } from "./access";

/*
 * News, announcements, policies, notifications to users, emails, website pages and incident
 * types (inventory-admin-comms §1–§3, §5, §9, §10). Buttons follow what the old panel showed; the
 * server actions check the same rules before calling the backend, and the backend checks its own
 * keys again. The platform owner passes every rule.
 */

/** News (§1). Server: add-update any of add/edit, delete `admin_delete_news`, status `admin_status_news`. */
export const newsAccess = {
  list: pageAccess.news,
  add: allOf("admin_news_create_list", "admin_add_news"),
  edit: allOf("admin_news_create_list", "admin_edit_news"),
  remove: allOf("admin_news_create_list", "admin_delete_news"),
  status: allOf("admin_news_create_list", "admin_status_news"),
} as const satisfies Record<string, AccessRule>;

/** Announcements (§2). */
export const announcementAccess = {
  list: pageAccess.announcements,
  add: allOf("admin_announcement_create_list", "admin_add_announcement"),
  edit: allOf("admin_announcement_create_list", "admin_edit_announcement"),
  remove: allOf("admin_announcement_create_list", "admin_delete_announcement"),
  status: allOf("admin_announcement_create_list", "admin_status_announcement"),
} as const satisfies Record<string, AccessRule>;

/**
 * Policies (§5). The menu and page accept any of the three list keys like the old panel, but the
 * server only lists policies for `admin_policy_List` (getPolicyList), so the list needs that key.
 * Status follows the server (`admin_policy_status`); the old panel also showed the switch for
 * `admin_status_policy`, which the server refuses.
 */
export const policyAccess = {
  page: pageAccess.policies,
  list: allOf("admin_policy_List"),
  add: allOf("admin_add_policy"),
  edit: allOf("admin_edit_policy"),
  remove: allOf("admin_delete_policy"),
  status: allOf("admin_policy_status"),
} as const satisfies Record<string, AccessRule>;

/** Notifications to users (§3a): list, send and send again. */
export const sendNotificationAccess = {
  list: pageAccess.sendNotification,
  send: allOf("admin_send_notification_list", "admin_send_notification_add"),
} as const satisfies Record<string, AccessRule>;

/** Emails (§3b): list and send (no resend on the server). */
export const sendEmailAccess = {
  list: pageAccess.sendEmail,
  send: allOf("admin_send_email_list", "admin_send_email_add"),
} as const satisfies Record<string, AccessRule>;

/** Website pages (§10). Saving needs both keys on the server. */
export const cmsAccess = {
  view: pageAccess.pages,
  edit: allOf("admin_cms_page_view", "admin_cms_update"),
} as const satisfies Record<string, AccessRule>;

/** Incident types (§9). Edit and turn on/off share `admin_incident_type_update`. */
export const incidentTypeAccess = {
  list: pageAccess.incidentTypes,
  add: allOf("admin_incident_type_list", "admin_incident_type_add"),
  edit: allOf("admin_incident_type_list", "admin_incident_type_update"),
} as const satisfies Record<string, AccessRule>;
