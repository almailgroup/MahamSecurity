import type { MessageKey } from "@/i18n/types";

import type { Viewer } from "./access";
import type { PanelName, PanelRule } from "./company-panel";

/*
 * Leave, leave policies, payroll, payslips and penalties in the Company panel (owner 3, staff 4) and
 * the Site panel (site management 6), batch C4 (inventory-company-time §3–§5). The rules are the
 * server's own (route + permission middleware in backend/src/routes/...), so a button shows only when
 * the server would accept the call. company-panel.ts registers these pages and menu items; pages,
 * buttons and Server Actions all check `canPay` with the same keys.
 */

const allOf = (...permissions: string[]): PanelRule => ({ kind: "all", permissions });
const anyOf = (...permissions: string[]): PanelRule => ({ kind: "any", permissions });

/** What each part needs from a staff member's role. The owner and site management pass on their type. */
export const payAccess = {
  /** GET /leave/leave-list and /leave/export accept either key. */
  leave: anyOf("leave_list", "payroll_release"),
  /** The old details route asks for both; the server for `leave_view`. */
  leaveView: allOf("leave_list", "leave_view"),
  /** POST /leave/update-leave-status and /bulk-update-leave-status. */
  leaveDecide: allOf("leave_list", "leave_status_update"),
  /** The server checks these in the controller (leaveController.ts), not in the route. */
  leaveApply: allOf("leave_list", "leave_add"),
  leaveEdit: allOf("leave_list", "leave_update"),
  /** PUT /leave/:id/cancel. */
  leaveCancel: allOf("leave_list", "leave_update"),
  leavePolicies: allOf("leave_policy_list"),
  leavePolicyAdd: allOf("leave_policy_list", "leave_policy_upsert"),
  payroll: allOf("payroll_setting_list"),
  payrollEdit: allOf("payroll_setting_list", "payroll_setting_update"),
  payrollHistory: allOf("payroll_setting_history_list"),
  payrollRun: allOf("payroll_setting_list", "payroll_release"),
  payslip: allOf("payroll_setting_list", "payroll_summary"),
  penalties: allOf("penalty_list"),
  penaltyView: allOf("penalty_list", "penalty_view"),
  penaltyAdd: allOf("penalty_list", "penalty_add"),
  penaltyReview: allOf("penalty_list", "penalty_review"),
  penaltyOptions: allOf("penalty_option_list"),
  taskPenalties: allOf("penalty_list"),
  taskPenaltyRevoke: allOf("penalty_list", "penalty_review"),
} as const satisfies Record<string, PanelRule>;

export type PayKey = keyof typeof payAccess;

/** What the Site panel may use: its own site's leave (read only) and penalties (list, details, export, issue). */
const SITE_KEYS: readonly PayKey[] = ["leave", "leaveView", "penalties", "penaltyView", "penaltyAdd"];

/** The one check for pages, buttons and Server Actions. */
export function canPay(viewer: Viewer, key: PayKey, panel: PanelName = "company"): boolean {
  const types = panel === "site" ? [6] : [3, 4];
  if (!types.includes(viewer.userType)) return false;
  if (panel === "site") return SITE_KEYS.includes(key);
  if (viewer.userType === 3) return true;
  const rule: PanelRule = payAccess[key];
  if (rule.kind === "all") return rule.permissions.every((name) => viewer.permissions.includes(name));
  if (rule.kind === "any") return rule.permissions.some((name) => viewer.permissions.includes(name));
  return true;
}

/** Pages of this area (the path without the language). Details and edit pages live under them. */
export const payPages = {
  companyLeave: { panel: "company", path: "/company/leave", titleKey: "pay.pages.leave", rule: payAccess.leave },
  companyLeaveNew: { panel: "company", path: "/company/leave/new", titleKey: "pay.pages.leaveNew", rule: payAccess.leaveApply },
  companyLeavePolicies: { panel: "company", path: "/company/leave-policies", titleKey: "pay.pages.leavePolicies", rule: payAccess.leavePolicies },
  companyLeavePolicyNew: { panel: "company", path: "/company/leave-policies/new", titleKey: "pay.pages.leavePolicyNew", rule: payAccess.leavePolicyAdd },
  companyPayroll: { panel: "company", path: "/company/payroll", titleKey: "pay.pages.payroll", rule: payAccess.payroll },
  companyPayrollRun: { panel: "company", path: "/company/payroll/run", titleKey: "pay.pages.payrollRun", rule: payAccess.payrollRun },
  companyPayslip: { panel: "company", path: "/company/payroll/payslip", titleKey: "pay.pages.payslip", rule: payAccess.payslip },
  companySalaryHistory: { panel: "company", path: "/company/payroll/history", titleKey: "pay.pages.salaryHistory", rule: payAccess.payrollHistory },
  companyPenalties: { panel: "company", path: "/company/penalties", titleKey: "pay.pages.penalties", rule: payAccess.penalties },
  companyPenaltyNew: { panel: "company", path: "/company/penalties/new", titleKey: "pay.pages.penaltyNew", rule: payAccess.penaltyAdd },
  companyTaskPenalties: { panel: "company", path: "/company/task-penalties", titleKey: "pay.pages.taskPenalties", rule: payAccess.taskPenalties },
  companyPenaltyOptions: { panel: "company", path: "/company/penalty-options", titleKey: "pay.pages.penaltyOptions", rule: payAccess.penaltyOptions },
  siteLeave: { panel: "site", path: "/site/leave", titleKey: "pay.pages.leave", rule: payAccess.leave },
  sitePenalties: { panel: "site", path: "/site/penalties", titleKey: "pay.pages.penalties", rule: payAccess.penalties },
  sitePenaltyNew: { panel: "site", path: "/site/penalties/new", titleKey: "pay.pages.penaltyNew", rule: payAccess.penaltyAdd },
} as const satisfies Record<string, { panel: PanelName; path: `/${string}`; titleKey: MessageKey; rule: PanelRule }>;

export type PayPageId = keyof typeof payPages;

/** Menu icons of this area (drawn by panel-nav.tsx). */
export type PayIcon = "leave" | "leavePolicies" | "payroll" | "penalties" | "penaltyOptions";

type PayMenuItem = { id: string; kind: "page"; page: PayPageId; labelKey: MessageKey; icon: PayIcon; rule: PanelRule };

const item = (id: string, page: PayPageId, icon: PayIcon, labelKey: MessageKey): PayMenuItem => ({
  id,
  kind: "page",
  page,
  labelKey,
  icon,
  rule: payPages[page].rule,
});

/**
 * Menu items, under the plan's headings: leave, penalties and payroll in Daily work; leave policies
 * and penalty options (rules that change rarely) in Settings. Task penalties are a tab of Penalties.
 */
export const payMenus = {
  companyLeave: [item("leave", "companyLeave", "leave", "pay.menu.leave")],
  companyMoney: [item("penalties", "companyPenalties", "penalties", "pay.menu.penalties"), item("payroll", "companyPayroll", "payroll", "pay.menu.payroll")],
  companySettings: [
    item("leave-policies", "companyLeavePolicies", "leavePolicies", "pay.menu.leavePolicies"),
    item("penalty-options", "companyPenaltyOptions", "penaltyOptions", "pay.menu.penaltyOptions"),
  ],
  site: [item("leave", "siteLeave", "leave", "pay.menu.leave"), item("penalties", "sitePenalties", "penalties", "pay.menu.penalties")],
} as const;

/** Plain names of this area's permission keys, for the "no access" page. */
export const payPermissionLabels: Record<string, MessageKey> = {
  leave_list: "pay.permissions.leave_list",
  leave_view: "pay.permissions.leave_view",
  leave_add: "pay.permissions.leave_add",
  leave_update: "pay.permissions.leave_update",
  leave_status_update: "pay.permissions.leave_status_update",
  leave_policy_list: "pay.permissions.leave_policy_list",
  leave_policy_upsert: "pay.permissions.leave_policy_upsert",
  payroll_setting_list: "pay.permissions.payroll_setting_list",
  payroll_setting_update: "pay.permissions.payroll_setting_update",
  payroll_setting_history_list: "pay.permissions.payroll_setting_history_list",
  payroll_summary: "pay.permissions.payroll_summary",
  payroll_release: "pay.permissions.payroll_release",
  penalty_list: "pay.permissions.penalty_list",
  penalty_view: "pay.permissions.penalty_view",
  penalty_add: "pay.permissions.penalty_add",
  penalty_option_list: "pay.permissions.penalty_option_list",
};
