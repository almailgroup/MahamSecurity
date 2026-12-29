/**
 * Addresses of the old portal (`portal/`, `/{lng}/{admin|company|site}/...`) that keep working in
 * this one (plan §5): bookmarks, links in old emails and the old menus. Each old page opens its
 * new page; a details page (`?id=`) opens the same record when the new page has one. Old sign-in
 * pages open the one sign-in, and forgot-password steps start forgot password again (their
 * `?token=` is never carried over). Pure and unit-tested; `src/lib/panel-routing.ts` applies it.
 *
 * Only exact old paths are listed, and none of them is also a page of this portal: the Company
 * and Site panels kept the `/company/...` and `/site/...` prefixes, so `/en/company/dashboard`
 * simply is the new page.
 */

const OBJECT_ID = /^[a-f0-9]{24}$/i;

/** Old sign-in pages of every panel → the welcome pages. */
const AUTH_PAGES: Record<string, "/login" | "/forgot-password"> = {
  login: "/login",
  "forgot-password": "/forgot-password",
  // The emailed or texted code of forgot password; the old link holds a token, which is dropped.
  "otp-verification": "/forgot-password",
  "reset-password": "/forgot-password",
};

type Rule = {
  /** The new page (path without the language, may hold a fixed query). */
  to: string;
  /** Pages of one record, most specific first: `:id`, `:guardId`, `:companyId` come from the old query. */
  record?: readonly string[];
  /** The old `workforce=siteSupervisor` (or payslip `userType=8`) becomes `workforce=supervisor`. */
  workforce?: boolean;
};

type Table = Record<string, Rule>;

const r = (to: string, record?: readonly string[], workforce = false): Rule => ({ to, ...(record ? { record } : {}), ...(workforce ? { workforce } : {}) });

/** Company panel (owner and staff): old route → new page. */
const COMPANY: Table = {
  "/google_authenticator": r("/company/account/two-step"),
  "/notification": r("/company/notifications"),
  "/guard/list": r("/company/employees"),
  "/guard/view": r("/company/employees", ["/company/employees/:id"]),
  "/guard/add": r("/company/employees/new"),
  "/guard/edit": r("/company/employees", ["/company/employees/:id/edit"]),
  "/guard-type": r("/company/employee-types"),
  "/site/list": r("/company/sites"),
  "/site/view": r("/company/sites", ["/company/sites/:id"]),
  "/site/add": r("/company/sites/new"),
  "/site/edit": r("/company/sites", ["/company/sites/:id/edit"]),
  "/site-supervisor/list": r("/company/site-supervisors"),
  "/site-supervisor/view": r("/company/site-supervisors", ["/company/site-supervisors/:id"]),
  "/site-supervisor/add": r("/company/site-supervisors/new"),
  "/site-supervisor/edit": r("/company/site-supervisors", ["/company/site-supervisors/:id/edit"]),
  "/supervisor/list": r("/company/site-supervisors"),
  "/role/list": r("/company/roles"),
  "/role/add": r("/company/roles/new"),
  "/role/edit": r("/company/roles", ["/company/roles/:id"]),
  "/shifting": r("/company/shifts"),
  "/instruction": r("/company/instructions"),
  "/scheduling/employee-availability": r("/company/availability"),
  "/leave/details": r("/company/leave", ["/company/leave/:id"], true),
  "/leave-policy": r("/company/leave-policies"),
  "/leave-policy/list": r("/company/leave-policies"),
  "/leave-policy/add": r("/company/leave-policies/new"),
  "/leave-policy/view": r("/company/leave-policies", ["/company/leave-policies/:id"]),
  "/attendance-approval": r("/company/approvals", undefined, true),
  "/attendance-approval/details": r("/company/approvals", ["/company/approvals/:id"], true),
  "/manual-entry": r("/company/manual-entries", undefined, true),
  "/manual-entry/details": r("/company/manual-entries", ["/company/manual-entries/:id"], true),
  "/selfie-reminders/missed": r("/company/selfie-requests"),
  "/peer-verifications": r("/company/peer-checks"),
  "/payroll/list": r("/company/payroll"),
  "/payroll/add": r("/company/payroll"),
  "/payroll/edit": r("/company/payroll", ["/company/payroll/:id/edit"]),
  "/payroll/payslip": r("/company/payroll", ["/company/payroll/payslip/:id"], true),
  "/payroll/salary-history": r("/company/payroll", ["/company/payroll/history/:guardId"]),
  "/penalties/list": r("/company/penalties", undefined, true),
  "/penalties/details": r("/company/penalties", ["/company/penalties/:id"], true),
  "/task": r("/company/tasks", undefined, true),
  "/task-details": r("/company/tasks", ["/company/tasks/:id"], true),
  "/task/penalties": r("/company/task-penalties"),
  "/guard-task": r("/company/tasks"),
  "/site-task": r("/company/tasks"),
  "/visitor": r("/company/visitors"),
  "/incident-reports": r("/company/incidents"),
  "/incident-reports/guard": r("/company/incidents?filed=employee"),
  "/incident-reports/site": r("/company/incidents?filed=site"),
  "/incident-reports/site-management": r("/company/incidents?filed=site"),
  "/incident-reports/site-supervisor": r("/company/incidents?filed=supervisor"),
  "/delivery": r("/company/deliveries"),
  "/delivery/types": r("/company/delivery-types"),
  "/assets/list": r("/company/assets"),
  "/assets/details": r("/company/assets", ["/company/assets/:id"]),
  "/assets/categories": r("/company/asset-categories"),
  "/notes/company": r("/company/notes"),
  "/notes/site": r("/company/notes?writer=site"),
  "/notes/site-supervisor": r("/company/notes?writer=supervisor"),
  "/notes/guard": r("/company/notes?writer=employee"),
  "/complain": r("/company/complaints"),
  "/complain/guard": r("/company/complaints?filed=employee"),
  "/complain/site": r("/company/complaints?filed=site"),
  "/complain/site-management": r("/company/complaints?filed=site"),
  "/complain/site-supervisor": r("/company/complaints?filed=supervisor"),
  "/complain/details": r("/company/complaints", ["/company/complaints/:id"]),
  "/profile-update-requests": r("/company/profile-requests"),
  "/employee-activation-requests": r("/company/delete-requests"),
  "/inbox": r("/company/chat"),
  "/support-ticket": r("/company/support"),
  "/support-ticket/admin": r("/company/support"),
  "/support-ticket/company": r("/company/support"),
  "/support-ticket/chat": r("/company/support", ["/company/support/:id"]),
  "/support-ticket/guard": r("/company/support?tab=ours&raised=employee"),
  "/support-ticket/guards": r("/company/support?tab=ours&raised=employee"),
  "/support-ticket/site": r("/company/support?tab=ours&raised=site"),
  "/support-ticket/site-management": r("/company/support?tab=ours&raised=site"),
  "/support-ticket/site-supervisor": r("/company/support?tab=ours&raised=supervisor"),
  "/news/create": r("/company/news/new"),
  "/news/assign": r("/company/news?view=assigned"),
  "/announcement": r("/company/announcements"),
  "/announcement/create": r("/company/announcements/new"),
  "/announcement/assign": r("/company/announcements?view=assigned"),
  "/policy": r("/company/policies"),
  "/policy/create": r("/company/policies/new"),
  "/policy/assign": r("/company/policies?view=assigned"),
  "/settings/common-setting": r("/company/settings/common"),
  "/settings/holiday-setting": r("/company/settings/holidays"),
  "/settings/selfie-reminder-setting": r("/company/settings/selfie-reminders"),
  "/settings/grace-configuration": r("/company/settings/grace"),
  "/settings/availability-setting": r("/company/settings"),
  "/settings/leave-setting": r("/company/settings"),
  "/permission_denied": r("/company/dashboard"),
};

/** Site Management panel: old route → new page. */
const SITE: Table = {
  "/google_authenticator": r("/site/account/two-step"),
  "/notification": r("/site/notifications"),
  // The old "Settings" page was the person's own account and password.
  "/settings": r("/site/account"),
  "/guard/list": r("/site/employees"),
  "/guard/view": r("/site/employees", ["/site/employees/:id"]),
  "/site-supervisor/list": r("/site/site-supervisors"),
  "/site-supervisor/view": r("/site/site-supervisors", ["/site/site-supervisors/:id"]),
  "/supervisor/list": r("/site/site-supervisors"),
  "/shifting": r("/site/shifts"),
  "/instruction": r("/site/instructions"),
  "/leave/details": r("/site/leave", ["/site/leave/:id"], true),
  "/attendance-approval": r("/site/approvals", undefined, true),
  "/attendance-approval/details": r("/site/approvals", ["/site/approvals/:id"], true),
  "/manual-entry": r("/site/manual-entries", undefined, true),
  "/manual-entry/details": r("/site/manual-entries", ["/site/manual-entries/:id"], true),
  "/penalties/list": r("/site/penalties", undefined, true),
  "/penalties/details": r("/site/penalties", ["/site/penalties/:id"], true),
  // The Site panel has no page of its own for task penalties (yet): its penalties list.
  "/task/penalties": r("/site/penalties"),
  "/task": r("/site/tasks", undefined, true),
  "/task-details": r("/site/tasks", ["/site/tasks/:id"], true),
  "/guard-task": r("/site/tasks"),
  "/site-task": r("/site/tasks"),
  "/visitor": r("/site/visitors"),
  "/incident-reports": r("/site/incidents"),
  "/incident-reports/guard": r("/site/incidents?filed=employee"),
  "/incident-reports/site": r("/site/incidents?filed=site"),
  "/incident-reports/site-management": r("/site/incidents?filed=site"),
  "/incident-reports/site-supervisor": r("/site/incidents?filed=supervisor"),
  "/delivery": r("/site/deliveries"),
  "/assets/list": r("/site/assets"),
  "/assets/details": r("/site/assets", ["/site/assets/:id"]),
  "/notes/site": r("/site/notes"),
  "/notes/site-supervisor": r("/site/notes?writer=supervisor"),
  "/notes/guard": r("/site/notes?writer=employee"),
  "/complain": r("/site/complaints"),
  "/complain/site": r("/site/complaints"),
  "/complain/guard": r("/site/complaints?scope=employee"),
  "/complain/site-supervisor": r("/site/complaints?scope=supervisor"),
  "/complain/details": r("/site/complaints", ["/site/complaints/:id"]),
  "/inbox": r("/site/chat"),
  "/support-ticket": r("/site/support"),
  "/support-ticket/company": r("/site/support"),
  "/support-ticket/chat": r("/site/support", ["/site/support/:id"]),
  "/support-ticket/guard": r("/site/support?tab=employees"),
  "/support-ticket/guards": r("/site/support?tab=employees"),
  "/support-ticket/site-supervisor": r("/site/support?tab=supervisors"),
  "/news/assign": r("/site/news"),
  "/announcement": r("/site/announcements"),
  "/announcement/assign": r("/site/announcements"),
  "/policy": r("/site/policies"),
  "/policy/assign": r("/site/policies"),
  "/permission_denied": r("/site/dashboard"),
};

/** Admin panel: old `/admin/<route>` → the Admin panel's paths (no prefix). */
const ADMIN: Table = {
  "/": r("/dashboard"),
  "/dashboard": r("/dashboard"),
  "/google_authenticator": r("/profile/two-step"),
  "/notification": r("/notifications"),
  "/settings": r("/profile"),
  "/admin-setting": r("/settings"),
  "/company": r("/companies"),
  "/guard/list": r("/companies", ["/companies/:companyId"]),
  "/guard/view": r("/companies", ["/companies/:companyId/employees/:id", "/companies/:companyId"]),
  "/site/list": r("/companies", ["/companies/:companyId"]),
  "/site/view": r("/companies", ["/companies/:companyId/sites/:id", "/companies/:companyId"]),
  "/package": r("/packages"),
  "/subadmin/list": r("/sub-admins"),
  "/role/list": r("/roles"),
  "/role/add": r("/roles/new"),
  "/role/edit": r("/roles", ["/roles/:id/edit"]),
  "/employee-activation-requests": r("/delete-requests"),
  "/support-ticket": r("/support"),
  "/support-ticket/chat": r("/support", ["/support/:id"]),
  "/inbox": r("/chat"),
  "/chat": r("/chat"),
  "/sos": r("/sos"),
  "/notes": r("/notes"),
  "/notes/admin": r("/notes"),
  "/feedbacks": r("/feedback"),
  "/feedbacks/admin": r("/feedback"),
  "/feedbacks/company": r("/feedback"),
  "/feedbacks/guard": r("/feedback"),
  "/feedbacks/site": r("/feedback"),
  "/cms": r("/pages"),
  "/send-notification": r("/send-notification"),
  "/send-email": r("/send-email"),
  "/news": r("/news"),
  "/news/create": r("/news/new"),
  "/news/assign": r("/news"),
  "/announcement": r("/announcements"),
  "/announcement/create": r("/announcements/new"),
  "/announcement/assign": r("/announcements"),
  "/policy": r("/policies"),
  "/policy/create": r("/policies/new"),
  "/policy/assign": r("/policies"),
  "/incident-reports/types": r("/incident-types"),
  "/permission_denied": r("/dashboard"),
};

const TABLES = { company: COMPANY, site: SITE, admin: ADMIN } as const;

/** The mapping, for the tests and the owner's guide. */
export const OLD_PORTAL_PAGES: Readonly<Record<keyof typeof TABLES, Readonly<Table>>> = TABLES;

/** Fills `:name` from the old query; null when a value is missing or is not a record id. */
function fill(template: string, query: URLSearchParams): string | null {
  let missing = false;
  const path = template.replace(/:(\w+)/g, (_, name: string) => {
    const value = query.get(name) ?? "";
    if (!OBJECT_ID.test(value)) missing = true;
    return value.toLowerCase();
  });
  return missing ? null : path;
}

function apply(rule: Rule, query: URLSearchParams): string {
  const [base, fixed = ""] = (rule.record?.map((template) => fill(template, query)).find(Boolean) ?? rule.to).split("?");
  const out = new URLSearchParams(fixed);
  if (rule.workforce && (query.get("workforce") === "siteSupervisor" || query.get("userType") === "8")) out.set("workforce", "supervisor");
  const text = out.toString();
  return text ? `${base}?${text}` : (base ?? rule.to);
}

/**
 * The new page for an old portal address (path without the language, query with its `?`), as a
 * path without the language plus its query; null when the address is not an old one.
 */
export function oldPortalTarget(path: string, search = ""): string | null {
  const clean = path.length > 1 ? path.replace(/\/+$/, "") : path;
  const auth = /^\/(?:admin|company|site)\/auth\/([a-z-]+)$/.exec(clean);
  if (auth) return AUTH_PAGES[auth[1] ?? ""] ?? null;
  const match = /^\/(admin|company|site)(\/.*)?$/.exec(clean);
  if (!match) return null;
  const table = TABLES[match[1] as keyof typeof TABLES];
  const rule = table[match[2] ?? "/"];
  if (!rule) return null;
  return apply(rule, new URLSearchParams(search));
}
