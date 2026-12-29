import type { MessageKey } from "@/i18n/types";

import type { Viewer } from "./access";
import type { PanelName, PanelRule } from "./company-panel";

/*
 * Operations in the Company panel (owner 3, staff 4) and the Site panel (site management 6),
 * batch C5: incidents, visitors, tasks, notes, deliveries, assets, policies and complaints
 * (docs/company-web/inventory-company-ops.md). The rules are the server's route and permission
 * middleware; where the server checks no permission (incident export, task approve and status,
 * notes) the old portal's client keys are used and the server fix is listed in the report.
 * company-panel.ts registers these pages and menu items; pages, buttons and Server Actions all
 * check `canOps` with the same keys.
 */

const allOf = (...permissions: string[]): PanelRule => ({ kind: "all", permissions });
const anyOf = (...permissions: string[]): PanelRule => ({ kind: "any", permissions });

/** What each part needs from a staff member's role. The owner and site management pass on their type. */
export const opsAccess = {
  incidents: allOf("incident_report_list"),
  /** GET /incident-report/export-incident-reports checks no key on the server: offered to those who may list. */
  incidentExport: allOf("incident_report_list"),
  incidentRespond: allOf("incident_report_list", "incident_report_add_edit_responce"),
  incidentAssign: allOf("incident_report_list", "incident_report_assign"),
  incidentHistory: allOf("incident_report_list", "incident_report_history"),
  /** POST /incident-report/add-incident-report: site management only (types 6, 8, 5). */
  incidentFile: allOf("incident_report_list"),
  visitors: allOf("visitor_list"),
  visitorExport: allOf("visitor_list"),
  visitorDelete: allOf("visitor_list", "visitor_delete"),
  tasks: allOf("task_main_list"),
  taskAdd: allOf("task_main_list", "task_main_add"),
  taskEdit: allOf("task_main_list", "task_main_update"),
  taskDelete: allOf("task_main_list", "task_main_delete"),
  /** GET /task/get-task-details: one task's days. */
  taskDays: allOf("task_main_list", "task_scheduled_list"),
  taskDayDelete: allOf("task_main_list", "task_scheduled_list", "task_scheduled_delete"),
  /** POST /task/approve-scheduled-task checks no key on the server: the old portal shows it with the days list. */
  taskDecide: allOf("task_main_list", "task_scheduled_list"),
  /** PUT /task/update-task-status checks no key on the server: the old portal asks for `task_main_update`. */
  taskTurnOff: allOf("task_main_list", "task_main_update"),
  taskExport: allOf("task_main_list"),
  /** Notes have no permission check on the server; the old portal asks staff for `employee_list_notes`. */
  notes: allOf("employee_list_notes"),
  deliveries: allOf("delivery_list"),
  deliveryView: allOf("delivery_list", "delivery_view"),
  /** POST /delivery/create, /review and /close: site management only. */
  deliveryHandle: allOf("delivery_list"),
  deliveryTypes: allOf("delivery_type_list"),
  deliveryTypeAdd: allOf("delivery_type_list", "delivery_type_add"),
  deliveryTypeEdit: allOf("delivery_type_list", "delivery_type_update"),
  assets: allOf("asset_list"),
  assetView: allOf("asset_list", "asset_view"),
  assetAdd: allOf("asset_list", "asset_add"),
  assetEdit: allOf("asset_list", "asset_update"),
  assetDelete: allOf("asset_list", "asset_delete"),
  assetAssign: allOf("asset_list", "asset_assign"),
  assetCategories: allOf("asset_category_list"),
  assetCategoryAdd: allOf("asset_category_list", "asset_category_add"),
  assetCategoryEdit: allOf("asset_category_list", "asset_category_update"),
  /** The management view ("Our policies"): the old portal shows it for any of the three keys (C8b). */
  policies: anyOf("policy_create_list", "policy_list", "policy_List"),
  /** GET /policies/get-policies?type=created: the server lists only for `policy_List`. */
  policyList: allOf("policy_List"),
  /** Buttons of the management view: the view's key (`policies`) and these, as in the old portal. */
  policyAdd: allOf("add_policy"),
  policyEdit: allOf("edit_policy"),
  policyDelete: allOf("delete_policy"),
  policyStatus: anyOf("policy_status", "status_policy"),
  /** Policies sent to this account (no key on the server). */
  policiesAssigned: { kind: "everyone" },
  complaints: allOf("complaint_list"),
  complaintView: allOf("complaint_list", "complaint_view_details"),
  complaintReply: allOf("complaint_list", "complaint_reply"),
  complaintDelete: allOf("complaint_list", "complaint_delete"),
  /** PUT /complain/reassign-complain: owner and staff with `complaint_reply`. */
  complaintReassign: allOf("complaint_list", "complaint_reply"),
  /** PUT /complain/approve-complain: the owner only. */
  complaintApprove: allOf("complaint_list"),
  complaintExport: allOf("complaint_list"),
  /** POST /complain/add-complain and PUT /update-complain: site management only. */
  complaintFile: allOf("complaint_list"),
} as const satisfies Record<string, PanelRule>;

export type OpsKey = keyof typeof opsAccess;

/** What site management may do here (its own site; the server scopes every list). */
const SITE_KEYS: readonly OpsKey[] = [
  "incidents",
  "incidentExport",
  "incidentRespond",
  "incidentFile",
  "visitors",
  "visitorExport",
  "tasks",
  "taskAdd",
  "taskEdit",
  "taskDelete",
  "taskDays",
  "taskDayDelete",
  "taskDecide",
  "taskTurnOff",
  "taskExport",
  "notes",
  "deliveries",
  "deliveryView",
  "deliveryHandle",
  "assets",
  "assetView",
  "policiesAssigned",
  "complaints",
  "complaintView",
  "complaintReply",
  "complaintDelete",
  "complaintFile",
];

/** Keys that only site management passes (the server refuses the company for them). */
const SITE_ONLY: readonly OpsKey[] = ["incidentFile", "deliveryHandle", "complaintFile"];

/** Keys that only the company owner passes. */
const OWNER_ONLY: readonly OpsKey[] = ["complaintApprove"];

/** The one check for pages, buttons and Server Actions. */
export function canOps(viewer: Viewer, key: OpsKey, panel: PanelName = "company"): boolean {
  const types = panel === "site" ? [6] : [3, 4];
  if (!types.includes(viewer.userType)) return false;
  if (panel === "site") return SITE_KEYS.includes(key);
  if (SITE_ONLY.includes(key)) return false;
  if (OWNER_ONLY.includes(key)) return viewer.userType === 3;
  if (viewer.userType === 3) return true;
  const rule: PanelRule = opsAccess[key];
  if (rule.kind === "all") return rule.permissions.every((name) => viewer.permissions.includes(name));
  if (rule.kind === "any") return rule.permissions.some((name) => viewer.permissions.includes(name));
  return true;
}

const everyone: PanelRule = { kind: "everyone" };

/** Pages of this area (the path without the language). Details and edit pages live under them. */
export const opsPages = {
  companyIncidents: { panel: "company", path: "/company/incidents", titleKey: "ops.pages.incidents", rule: opsAccess.incidents },
  companyVisitors: { panel: "company", path: "/company/visitors", titleKey: "ops.pages.visitors", rule: opsAccess.visitors },
  companyTasks: { panel: "company", path: "/company/tasks", titleKey: "ops.pages.tasks", rule: opsAccess.tasks },
  companyTaskNew: { panel: "company", path: "/company/tasks/new", titleKey: "ops.pages.taskNew", rule: opsAccess.taskAdd },
  companyNotes: { panel: "company", path: "/company/notes", titleKey: "ops.pages.notes", rule: opsAccess.notes },
  companyDeliveries: { panel: "company", path: "/company/deliveries", titleKey: "ops.pages.deliveries", rule: opsAccess.deliveries },
  companyDeliveryTypes: { panel: "company", path: "/company/delivery-types", titleKey: "ops.pages.deliveryTypes", rule: opsAccess.deliveryTypes },
  companyAssets: { panel: "company", path: "/company/assets", titleKey: "ops.pages.assets", rule: opsAccess.assets },
  companyAssetNew: { panel: "company", path: "/company/assets/new", titleKey: "ops.pages.assetNew", rule: opsAccess.assetAdd },
  companyAssetCategories: { panel: "company", path: "/company/asset-categories", titleKey: "ops.pages.assetCategories", rule: opsAccess.assetCategories },
  companyComplaints: { panel: "company", path: "/company/complaints", titleKey: "ops.pages.complaints", rule: opsAccess.complaints },
  siteIncidents: { panel: "site", path: "/site/incidents", titleKey: "ops.pages.incidents", rule: everyone },
  siteIncidentNew: { panel: "site", path: "/site/incidents/new", titleKey: "ops.pages.incidentNew", rule: everyone },
  siteVisitors: { panel: "site", path: "/site/visitors", titleKey: "ops.pages.visitors", rule: everyone },
  siteTasks: { panel: "site", path: "/site/tasks", titleKey: "ops.pages.tasks", rule: everyone },
  siteTaskNew: { panel: "site", path: "/site/tasks/new", titleKey: "ops.pages.taskNew", rule: everyone },
  siteNotes: { panel: "site", path: "/site/notes", titleKey: "ops.pages.notes", rule: everyone },
  siteDeliveries: { panel: "site", path: "/site/deliveries", titleKey: "ops.pages.deliveries", rule: everyone },
  siteDeliveryNew: { panel: "site", path: "/site/deliveries/new", titleKey: "ops.pages.deliveryNew", rule: everyone },
  siteAssets: { panel: "site", path: "/site/assets", titleKey: "ops.pages.assets", rule: everyone },
  siteComplaints: { panel: "site", path: "/site/complaints", titleKey: "ops.pages.complaints", rule: everyone },
  siteComplaintNew: { panel: "site", path: "/site/complaints/new", titleKey: "ops.pages.complaintNew", rule: everyone },
  /** Policies (C8b): what the company wrote (for those who may manage) and what was sent to the viewer. */
  companyPolicies: { panel: "company", path: "/company/policies", titleKey: "companyPolicies.pages.policies", rule: opsAccess.policiesAssigned },
  companyPolicyNew: { panel: "company", path: "/company/policies/new", titleKey: "companyPolicies.pages.policyNew", rule: opsAccess.policyAdd },
  sitePolicies: { panel: "site", path: "/site/policies", titleKey: "companyPolicies.pages.policies", rule: everyone },
} as const satisfies Record<string, { panel: PanelName; path: `/${string}`; titleKey: MessageKey; rule: PanelRule }>;

export type OpsPageId = keyof typeof opsPages;

/** Menu icons of this area (drawn by panel-nav.tsx). */
export type OpsIcon = "tasks" | "incidents" | "visitors" | "deliveries" | "assets" | "notes" | "policies" | "complaints";

type OpsMenuItem = { id: string; kind: "page"; page: OpsPageId; labelKey: MessageKey; icon: OpsIcon; rule: PanelRule };

const item = (id: string, page: OpsPageId, icon: OpsIcon, labelKey: MessageKey): OpsMenuItem => ({
  id,
  kind: "page",
  page,
  labelKey,
  icon,
  rule: opsPages[page].rule,
});

/** Menu items, under the plan's headings: Daily work, Requests and Messages (both panels). */
export const opsMenus = {
  companyDailyWork: [
    item("tasks", "companyTasks", "tasks", "ops.menu.tasks"),
    item("incidents", "companyIncidents", "incidents", "ops.menu.incidents"),
    item("visitors", "companyVisitors", "visitors", "ops.menu.visitors"),
    item("deliveries", "companyDeliveries", "deliveries", "ops.menu.deliveries"),
    item("assets", "companyAssets", "assets", "ops.menu.assets"),
    item("notes", "companyNotes", "notes", "ops.menu.notes"),
  ],
  companyRequests: [item("complaints", "companyComplaints", "complaints", "ops.menu.complaints")],
  /** Policies (§4.4): everyone reads what was sent to them, so the item is always shown. */
  companyMessages: [item("policies", "companyPolicies", "policies", "companyPolicies.menu.policies")],
  siteDailyWork: [
    item("tasks", "siteTasks", "tasks", "ops.menu.tasks"),
    item("incidents", "siteIncidents", "incidents", "ops.menu.incidents"),
    item("visitors", "siteVisitors", "visitors", "ops.menu.visitors"),
    item("deliveries", "siteDeliveries", "deliveries", "ops.menu.deliveries"),
    item("assets", "siteAssets", "assets", "ops.menu.assets"),
    item("notes", "siteNotes", "notes", "ops.menu.notes"),
  ],
  siteRequests: [item("complaints", "siteComplaints", "complaints", "ops.menu.complaints")],
  siteMessages: [item("policies", "sitePolicies", "policies", "companyPolicies.menu.policies")],
} as const;

/** The policy keys (C8b), named in their own dictionary. */
const POLICY_KEYS = ["policy_create_list", "policy_list", "policy_List", "add_policy", "edit_policy", "delete_policy", "policy_status", "status_policy"];

/** Plain names of this area's permission keys, for the "no access" page. */
export const opsPermissionLabels: Record<string, MessageKey> = Object.fromEntries(
  [
    "incident_report_list",
    "incident_report_add_edit_responce",
    "incident_report_assign",
    "incident_report_history",
    "visitor_list",
    "visitor_delete",
    "task_main_list",
    "task_main_add",
    "task_main_update",
    "task_main_delete",
    "task_scheduled_list",
    "task_scheduled_delete",
    "employee_list_notes",
    "delivery_list",
    "delivery_view",
    "delivery_type_list",
    "delivery_type_add",
    "delivery_type_update",
    "asset_list",
    "asset_view",
    "asset_add",
    "asset_update",
    "asset_delete",
    "asset_assign",
    "asset_category_list",
    "asset_category_add",
    "asset_category_update",
    "complaint_list",
    "complaint_view_details",
    "complaint_reply",
    "complaint_delete",
  ]
    .map((name) => [name, `ops.permissions.${name}` as MessageKey])
    .concat(POLICY_KEYS.map((name) => [name, `companyPolicies.permissions.${name}` as MessageKey])),
);
