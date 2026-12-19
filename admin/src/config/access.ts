/**
 * Who may open which page or use which feature. One source of truth: the menu, the page guards
 * (`requireAccess` on the server) and the server actions all read these rules.
 *
 * The rules copy the old Admin portal's menu table (docs/admin-web/inventory-admin-core.md §2,
 * "Sub Admin sees it when") and its own-account rules (§1). The platform owner (ADMIN, userType 1)
 * passes every rule. A sub admin (SUB_ADMIN, userType 2) is checked against the permission names of
 * their role, loaded from GET /role/permission-list at sign-in.
 */

import type { AppPageId } from "./pages";

/** Account types that can sign in to the Admin panel. */
export const UserType = {
  ADMIN: 1,
  SUB_ADMIN: 2,
} as const;

export type AdminUserType = (typeof UserType)[keyof typeof UserType];

export type AccessRule =
  /** The platform owner and every sub admin. */
  | { kind: "everyone" }
  /** The platform owner only; a sub admin never. */
  | { kind: "ownerOnly" }
  /** A sub admin needs every listed permission. */
  | { kind: "all"; permissions: readonly string[] }
  /** A sub admin needs at least one of the listed permissions. */
  | { kind: "any"; permissions: readonly string[] };

/** The signed-in person, as far as access is concerned. */
export type Viewer = {
  userType: number;
  /** Permission names of a sub admin's role. Ignored for the platform owner. */
  permissions: readonly string[];
};

export const everyone: AccessRule = { kind: "everyone" };
export const ownerOnly: AccessRule = { kind: "ownerOnly" };
export const allOf = (...permissions: string[]): AccessRule => ({ kind: "all", permissions });
export const anyOf = (...permissions: string[]): AccessRule => ({ kind: "any", permissions });

export function isOwner(viewer: Pick<Viewer, "userType">): boolean {
  return viewer.userType === UserType.ADMIN;
}

/** True when the viewer may use what the rule protects. Unknown account types get nothing. */
export function canAccess(viewer: Viewer, rule: AccessRule): boolean {
  if (viewer.userType === UserType.ADMIN) return true;
  if (viewer.userType !== UserType.SUB_ADMIN) return false;
  switch (rule.kind) {
    case "everyone":
      return true;
    case "ownerOnly":
      return false;
    case "all":
      return rule.permissions.every((name) => viewer.permissions.includes(name));
    case "any":
      return rule.permissions.some((name) => viewer.permissions.includes(name));
  }
}

/**
 * Page rules, by page id (see `pages.ts`). Rows of the inventory's menu table:
 *  1 Dashboard always · 2 Company · 3 Package · 4 SOS · 5a Admin list · 5b Role list ·
 *  6 Account delete requests always (6a company always, 6b sub admin never) · 7 News ·
 *  8 Announcement · 9a Send notification · 9b Send email · 10 Notes always (10a always) ·
 *  11 Policy (any of three) · 12 Support ticket · 13 Chat always · 14 Feedbacks · 15 Incident types ·
 *  16 CMS · 17 Common Setting.
 * Pages whose old route guard was looser than the menu (News, Announcement, Policy root pages) use
 * the menu rule here, so the menu and the guard never disagree.
 */
export const pageAccess = {
  dashboard: everyone,
  /** All accounts (GET /user/all-accounts): the server allows the platform owner only. */
  accounts: ownerOnly,
  companies: allOf("company_list"),
  packages: allOf("package_list"),
  sos: allOf("admin_sos_list"),
  subAdmins: allOf("sub_admin_list"),
  roles: allOf("admin_role_list"),
  deleteRequests: everyone,
  news: allOf("admin_news_create_list"),
  announcements: allOf("admin_announcement_create_list"),
  sendNotification: allOf("admin_send_notification_list"),
  sendEmail: allOf("admin_send_email_list"),
  notes: everyone,
  policies: anyOf("admin_policy_create_list", "admin_policy_list", "admin_policy_List"),
  support: allOf("admin_support_ticket_list"),
  chat: everyone,
  feedback: allOf("feedback_list"),
  incidentTypes: allOf("admin_incident_type_list"),
  pages: allOf("admin_cms_page_view"),
  settings: allOf("common_setting_view"),
  notifications: everyone,
  profile: everyone,
  password: allOf("admin_changes_password"),
  twoStep: everyone,
  changeEmail: allOf("admin_profile_view", "admin_profile_update"),
  changeMobile: allOf("admin_profile_view", "admin_profile_update"),
  design: everyone,
} as const satisfies Record<AppPageId, AccessRule>;

/** Rules for parts of pages and for actions. */
export const featureAccess = {
  /** Account delete requests, company view (row 6a). */
  deleteRequestsCompany: everyone,
  /** Account delete requests, sub admin view (row 6b): the platform owner only. */
  deleteRequestsSubAdmin: ownerOnly,
  /** Notes written by companies, sites, supervisors and employees (row 10b). */
  notesOthers: allOf("admin_employee_list_notes"),
  /** Opening a support ticket's chat (row 12, `/support-ticket/chat`). */
  supportTicketChat: allOf("admin_support_ticket_list", "admin_support_ticket_view_chat"),
  /** Seeing your own details (GET /user/get-profile). */
  profileView: allOf("admin_profile_view"),
  /** Changing your own name, photo, email or mobile (PUT /user/update-personal-profile). */
  profileEdit: allOf("admin_profile_view", "admin_profile_update"),
  /** Changing your own password (POST /user/auth/change-password). */
  ownPassword: allOf("admin_changes_password"),
  /** Changing a company's password (Fact 13; checked again by the server per target type). */
  companyPassword: allOf("company_changes_password"),
  /** Changing a sub admin's password (Fact 13). */
  subAdminPassword: allOf("subadmin_changes_password"),
  /* Sub admins, roles and settings (§6, §8): the server's route rules (routes/role/roleRoutes.ts, adminSettingRouter.ts). */
  subAdminAdd: allOf("sub_admin_list", "sub_admin_add"),
  /** Edit and turn on/off (PUT /role/update-sub-admin, PATCH /role/update-sub-admin-status). */
  subAdminEdit: allOf("sub_admin_list", "sub_admin_update"),
  subAdminDelete: allOf("sub_admin_list", "sub_admin_delete"),
  roleAdd: allOf("admin_role_list", "admin_role_add"),
  /** Edit and turn on/off (PUT /role/edit, PUT /role/update-status). */
  roleEdit: allOf("admin_role_list", "admin_role_update"),
  roleDelete: allOf("admin_role_list", "admin_role_delete"),
  settingsEdit: allOf("common_setting_view", "common_setting_update"),
} as const satisfies Record<string, AccessRule>;

export type PageAccessId = keyof typeof pageAccess;
export type FeatureAccessId = keyof typeof featureAccess;

/** A sub admin may ask for their own account to be deleted; the platform owner may not (§1). */
export function canRequestOwnDeletion(viewer: Pick<Viewer, "userType">): boolean {
  return viewer.userType === UserType.SUB_ADMIN;
}
