import type { MessageKey } from "@/i18n/types";

import type { PanelName, PanelRule } from "./company-panel";

/*
 * Who may do what with people and sites in the Company panel (batch C2; inventory §4.1–4.7, §5,
 * §6.1–6.3). Every rule copies the backend route's own check for a staff member (COMPANY_ROLE):
 * `checkUserPermissionMiddleware` needs ALL the names listed. The company owner and site
 * management pass on their type (canPanelAccess). Pages, buttons and Server Actions read these.
 */

const allOf = (...permissions: string[]): PanelRule => ({ kind: "all", permissions });
const anyOf = (...permissions: string[]): PanelRule => ({ kind: "any", permissions });

export const peopleAccess = {
  /** GET /gaurd/guard-list. */
  employees: allOf("employee_list"),
  /** GET /gaurd/get-guard. */
  employeeView: allOf("employee_view"),
  /** POST /gaurd/add-guard. */
  employeeAdd: allOf("employee_list", "employee_add"),
  /** PUT /gaurd/update-guard, PATCH /gaurd/guard-status and the leave policy change. */
  employeeEdit: allOf("employee_list", "employee_update"),
  /** DELETE /gaurd/delete-guard. */
  employeeDelete: allOf("employee_list", "employee_delete"),
  /** POST /user/auth/reset-user-password for an employee. */
  employeePassword: allOf("supervisor_employee_changes_password"),
  /** POST /gaurd/send-manual-notification. */
  expiryNotice: allOf("expire_document_notification"),
  /** GET /gaurd/:id/leave-balances. */
  leaveBalance: allOf("employee_list", "leave_list"),
  /** The old portal's salary history page. */
  salaryHistory: allOf("payroll_setting_history_list"),

  /** GET /gaurd/get-guard-types. */
  employeeTypes: allOf("employee_type_list"),
  employeeTypeAdd: allOf("employee_type_list", "employee_type_add"),
  employeeTypeEdit: allOf("employee_type_list", "employee_type_update"),
  employeeTypeDelete: allOf("employee_type_list", "employee_type_delete"),

  /** GET /site/site-list (site management has no Sites page). */
  sites: allOf("site_list"),
  siteView: allOf("site_list", "site_view"),
  siteAdd: allOf("site_list", "site_add"),
  siteEdit: allOf("site_list", "site_update"),
  siteDelete: allOf("site_list", "site_delete"),
  /** The QR key in GET /site/get-site, and POST /site/regenerate-qr. */
  siteQr: allOf("site_list", "site_qr"),
  sitePassword: allOf("supervisor_site_changes_password"),

  /** GET /site-supervisor/list. */
  supervisors: allOf("site_supervisor_list"),
  /** GET /site-supervisor/get (the server also accepts `site_supervisor_update` instead of view). */
  supervisorView: allOf("site_supervisor_list", "site_supervisor_view"),
  supervisorAdd: allOf("site_supervisor_list", "site_supervisor_add"),
  supervisorEdit: allOf("site_supervisor_list", "site_supervisor_update"),
  supervisorDelete: allOf("site_supervisor_list", "site_supervisor_delete"),
  supervisorPassword: allOf("site_supervisor_changes_password"),

  /** GET /role/get-sub-admin: staff accounts (the old "Member list"). */
  staff: allOf("supervisor_list"),
  staffAdd: allOf("supervisor_list", "supervisor_add"),
  staffEdit: allOf("supervisor_list", "supervisor_update"),
  staffDelete: allOf("supervisor_list", "supervisor_delete"),
  staffPassword: allOf("supervisor_supervisor_changes_password"),

  /** GET /role/list. */
  roles: allOf("supervisor_role_list"),
  roleAdd: allOf("supervisor_role_list", "supervisor_role_add"),
  roleEdit: allOf("supervisor_role_list", "supervisor_role_update"),
  roleDelete: allOf("supervisor_role_list", "supervisor_role_delete"),

  /** The route check of POST /user/auth/reset-user-password: any one of the four. */
  anyPassword: anyOf(
    "supervisor_employee_changes_password",
    "supervisor_site_changes_password",
    "site_supervisor_changes_password",
    "supervisor_supervisor_changes_password",
  ),
} as const satisfies Record<string, PanelRule>;

export type PeopleRuleName = keyof typeof peopleAccess;

/** Plain names of the permission keys these pages need, for the "no access" page. */
export const PEOPLE_PERMISSION_LABEL_KEYS: Record<string, MessageKey> = {
  employee_list: "companyPeople.permissions.employee_list",
  employee_view: "companyPeople.permissions.employee_view",
  employee_add: "companyPeople.permissions.employee_add",
  employee_update: "companyPeople.permissions.employee_update",
  employee_type_list: "companyPeople.permissions.employee_type_list",
  site_list: "companyPeople.permissions.site_list",
  site_view: "companyPeople.permissions.site_view",
  site_add: "companyPeople.permissions.site_add",
  site_update: "companyPeople.permissions.site_update",
  site_supervisor_list: "companyPeople.permissions.site_supervisor_list",
  site_supervisor_view: "companyPeople.permissions.site_supervisor_view",
  site_supervisor_add: "companyPeople.permissions.site_supervisor_add",
  site_supervisor_update: "companyPeople.permissions.site_supervisor_update",
  supervisor_list: "companyPeople.permissions.supervisor_list",
  supervisor_add: "companyPeople.permissions.supervisor_add",
  supervisor_update: "companyPeople.permissions.supervisor_update",
  supervisor_role_list: "companyPeople.permissions.supervisor_role_list",
  supervisor_role_add: "companyPeople.permissions.supervisor_role_add",
  supervisor_role_update: "companyPeople.permissions.supervisor_role_update",
};

/* ---------------------------------------------------------------------------------------------- */
/* Pages and menu items (registered in company-panel.ts)                                          */
/* ---------------------------------------------------------------------------------------------- */

const everyone: PanelRule = { kind: "everyone" };

/** Pages of this area (the path without the language). Details and edit pages live under them. */
export const peoplePages = {
  companyEmployees: { panel: "company", path: "/company/employees", titleKey: "companyPeople.pages.employees", rule: peopleAccess.employees },
  companyEmployeeNew: { panel: "company", path: "/company/employees/new", titleKey: "companyPeople.pages.employeeNew", rule: peopleAccess.employeeAdd },
  companyEmployeeTypes: { panel: "company", path: "/company/employee-types", titleKey: "companyPeople.pages.employeeTypes", rule: peopleAccess.employeeTypes },
  companySupervisors: { panel: "company", path: "/company/site-supervisors", titleKey: "companyPeople.pages.supervisors", rule: peopleAccess.supervisors },
  companySupervisorNew: { panel: "company", path: "/company/site-supervisors/new", titleKey: "companyPeople.pages.supervisorNew", rule: peopleAccess.supervisorAdd },
  companyStaff: { panel: "company", path: "/company/staff", titleKey: "companyPeople.pages.staff", rule: peopleAccess.staff },
  companyStaffNew: { panel: "company", path: "/company/staff/new", titleKey: "companyPeople.pages.staffNew", rule: peopleAccess.staffAdd },
  companyRoles: { panel: "company", path: "/company/roles", titleKey: "companyPeople.pages.roles", rule: peopleAccess.roles },
  companyRoleNew: { panel: "company", path: "/company/roles/new", titleKey: "companyPeople.pages.roleNew", rule: peopleAccess.roleAdd },
  companySites: { panel: "company", path: "/company/sites", titleKey: "companyPeople.pages.sites", rule: peopleAccess.sites },
  companySiteNew: { panel: "company", path: "/company/sites/new", titleKey: "companyPeople.pages.siteNew", rule: peopleAccess.siteAdd },
  siteEmployees: { panel: "site", path: "/site/employees", titleKey: "companyPeople.pages.employees", rule: everyone },
  siteSupervisors: { panel: "site", path: "/site/site-supervisors", titleKey: "companyPeople.pages.supervisors", rule: everyone },
  siteQr: { panel: "site", path: "/site/qr", titleKey: "companyPeople.pages.qr", rule: everyone },
} as const satisfies Record<string, { panel: PanelName; path: `/${string}`; titleKey: MessageKey; rule: PanelRule }>;

export type PeoplePageId = keyof typeof peoplePages;

/** Menu icons of this area (drawn by panel-nav.tsx). */
export type PeopleIcon = "employees" | "employeeTypes" | "siteSupervisors" | "staff" | "roles" | "sites" | "qr";

type PeopleMenuItem = { id: string; kind: "page"; page: PeoplePageId; labelKey: MessageKey; icon: PeopleIcon; rule: PanelRule };

const item = (id: string, page: PeoplePageId, icon: PeopleIcon, labelKey: MessageKey): PeopleMenuItem => ({
  id,
  kind: "page",
  page,
  labelKey,
  icon,
  rule: peoplePages[page].rule,
});

/** Menu items under the plan's headings: People and Sites (Company); People and Settings (Site). */
export const peopleMenus = {
  companyPeople: [
    item("employees", "companyEmployees", "employees", "companyPeople.menu.employees"),
    item("employee-types", "companyEmployeeTypes", "employeeTypes", "companyPeople.menu.employeeTypes"),
    item("site-supervisors", "companySupervisors", "siteSupervisors", "companyPeople.menu.supervisors"),
    item("staff", "companyStaff", "staff", "companyPeople.menu.staff"),
    item("roles", "companyRoles", "roles", "companyPeople.menu.roles"),
  ],
  companySites: [item("sites", "companySites", "sites", "companyPeople.menu.sites")],
  sitePeople: [
    item("employees", "siteEmployees", "employees", "companyPeople.menu.employees"),
    item("site-supervisors", "siteSupervisors", "siteSupervisors", "companyPeople.menu.supervisors"),
  ],
  siteSettings: [item("qr", "siteQr", "qr", "companyPeople.menu.qr")],
};
