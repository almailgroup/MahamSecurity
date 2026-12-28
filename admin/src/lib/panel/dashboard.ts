import type { Viewer } from "@/config/access";
import { canPanelAccess, companyAccess, type PanelName, type PanelRule } from "@/config/company-panel";
import type { MessageKey } from "@/i18n/types";

/*
 * The Company and Site dashboards (people inventory §3.1): GET /dashboard/get-dashboard (totals),
 * GET /dashboard/today-attendance-summary (today and the pending counts), and behind "See all"
 * GET /site/site-list, /gaurd/guard-list, /scheduling/employee-availability,
 * /dashboard/unassigned-site-managements and /dashboard/sites-without-assigned-guard.
 * The server checks no permission on the dashboard routes; the tiles follow the old client's rules.
 */

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown) => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");

/** A count from the server, or 0 when it is missing or not a positive whole number. */
export function countOf(value: unknown): number {
  const number = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : 0;
}

export type Summary = Record<string, unknown>;

/** A "Needs your action" tile: its count (the first key the server sends), the permission it needs and the old page. */
export type PendingTile = {
  id: string;
  labelKey: MessageKey;
  /** Count keys, first one present wins (the server renamed some). */
  keys: readonly string[];
  rule: PanelRule;
  /** The old portal's page for it, after `/{lng}/company`. */
  oldPath: `/${string}`;
  /** This portal's page for it (without the language), once rebuilt: opens in the same tab. */
  newPath?: `/${string}`;
};

const all = (permission: string): PanelRule => ({ kind: "all", permissions: [permission] });

/** The company variant of the old dashboard's pending cards, in its order. */
export const PENDING_TILES: readonly PendingTile[] = [
  { id: "approvals", labelKey: "panel.dashboard.tiles.approvals", keys: ["pendingApprovals"], rule: all("attendance_approval_list"), oldPath: "/attendance-approval?companyStatus=1&workforce=employee", newPath: "/company/approvals?status=pending" },
  { id: "leave", labelKey: "panel.dashboard.tiles.leave", keys: ["pendingLeaveRequests"], rule: all("leave_list"), oldPath: "/leave?companyStatus=1&workforce=employee", newPath: "/company/leave?companyStatus=pending" },
  { id: "manualEntries", labelKey: "panel.dashboard.tiles.manualEntries", keys: ["pendingManualEntries"], rule: all("manual_entry_list"), oldPath: "/manual-entry?status=1&workforce=employee", newPath: "/company/manual-entries?status=pending" },
  { id: "penalties", labelKey: "panel.dashboard.tiles.penalties", keys: ["pendingPenalties"], rule: all("penalty_list"), oldPath: "/penalties/list?status=PENDING&workforce=employee", newPath: "/company/penalties?status=pending" },
  { id: "supervisorApprovals", labelKey: "panel.dashboard.tiles.supervisorApprovals", keys: ["pendingApprovalsSiteSupervisors"], rule: all("attendance_approval_list"), oldPath: "/attendance-approval?companyStatus=1&workforce=siteSupervisor", newPath: "/company/approvals?status=pending&workforce=supervisor" },
  { id: "supervisorLeave", labelKey: "panel.dashboard.tiles.supervisorLeave", keys: ["pendingLeaveRequestsSiteSupervisors"], rule: all("leave_list"), oldPath: "/leave?companyStatus=1&workforce=siteSupervisor", newPath: "/company/leave?companyStatus=pending&workforce=supervisor" },
  { id: "employeeComplaints", labelKey: "panel.dashboard.tiles.employeeComplaints", keys: ["pendingEmployeeComplaints"], rule: all("complaint_list"), oldPath: "/complain/guard?reviewStatus=0", newPath: "/company/complaints?filed=employee&review=pending" },
  { id: "siteComplaints", labelKey: "panel.dashboard.tiles.siteComplaints", keys: ["pendingSiteManagementComplaints", "pendingSiteComplaints"], rule: all("complaint_list"), oldPath: "/complain/site-management?reviewStatus=0", newPath: "/company/complaints?filed=site&review=pending" },
  { id: "supervisorComplaints", labelKey: "panel.dashboard.tiles.supervisorComplaints", keys: ["pendingSiteSupervisorComplaints"], rule: all("complaint_list"), oldPath: "/complain/site-supervisor?reviewStatus=0", newPath: "/company/complaints?filed=supervisor&review=pending" },
  { id: "missedSelfies", labelKey: "panel.dashboard.tiles.missedSelfies", keys: ["pendingMissedSelfieActions"], rule: all("missed_selfie_list"), oldPath: "/selfie-reminders/missed?tab=missed", newPath: "/company/selfie-requests" },
  { id: "employeeTickets", labelKey: "panel.dashboard.tiles.employeeTickets", keys: ["pendingEmployeeSupportTickets"], rule: all("supervisor_support_ticket_list"), oldPath: "/support-ticket/guard?reviewStatus=0", newPath: "/company/support?tab=ours&raised=employee&review=pending" },
  { id: "siteTickets", labelKey: "panel.dashboard.tiles.siteTickets", keys: ["pendingSiteManagementSupportTickets", "pendingSiteSupportTickets"], rule: all("supervisor_support_ticket_list"), oldPath: "/support-ticket/site-management?reviewStatus=0", newPath: "/company/support?tab=ours&raised=site&review=pending" },
  { id: "supervisorTickets", labelKey: "panel.dashboard.tiles.supervisorTickets", keys: ["pendingSiteSupervisorSupportTickets"], rule: all("supervisor_support_ticket_list"), oldPath: "/support-ticket/site-supervisor?reviewStatus=0", newPath: "/company/support?tab=ours&raised=supervisor&review=pending" },
  { id: "profileRequests", labelKey: "panel.dashboard.tiles.profileRequests", keys: ["pendingProfileRequests"], rule: all("view_request_profile_list"), oldPath: "/profile-update-requests?companyStatus=0", newPath: "/company/profile-requests?companyStatus=pending" },
];

/** The first count key the summary has. */
export function tileCount(summary: Summary | null | undefined, keys: readonly string[]): number {
  if (!summary) return 0;
  const key = keys.find((name) => summary[name] !== undefined && summary[name] !== null);
  return key ? countOf(summary[key]) : 0;
}

export type ShownTile = { id: string; labelKey: MessageKey; count: number; oldPath: `/${string}`; newPath?: `/${string}` };

/** The tiles this viewer may see (each needs its list permission), with their counts. Company panel only. */
export function pendingTiles(viewer: Viewer, summary: Summary | null | undefined): ShownTile[] {
  return PENDING_TILES.filter((tile) => canPanelAccess(viewer, tile.rule, "company")).map((tile) => ({
    id: tile.id,
    labelKey: tile.labelKey,
    count: tileCount(summary, tile.keys),
    oldPath: tile.oldPath,
    ...(tile.newPath ? { newPath: tile.newPath } : {}),
  }));
}

export type Workforce = "employee" | "siteSupervisor";

export type TodayCounts = { onTime: number; late: number; absent: number; onLeave: number };

/** Today's attendance for employees or site supervisors (`notIn` is the server's "absent"). */
export function todayCounts(summary: Summary | null | undefined, workforce: Workforce): TodayCounts {
  const suffix = workforce === "siteSupervisor" ? "SiteSupervisors" : "";
  return {
    onTime: countOf(summary?.[`onTime${suffix}`]),
    late: countOf(summary?.[`late${suffix}`]),
    absent: countOf(summary?.[`notIn${suffix}`]),
    onLeave: countOf(summary?.[`onLeave${suffix}`]),
  };
}

/** The old portal's attendance list for one of the today numbers. */
export function todayOldPath(workforce: Workforce, kind: keyof TodayCounts): `/${string}` {
  const filter =
    kind === "onTime" ? "checkInTiming=onTime" : kind === "late" ? "checkInTiming=late" : kind === "absent" ? "status=2" : "status=3";
  return `/attendance?${filter}&today=1&workforce=${workforce}`;
}

/** This portal's attendance list for one of the today numbers (Company or Site panel, without the language). */
export function todayNewPath(panel: "company" | "site", workforce: Workforce, kind: keyof TodayCounts): `/${string}` {
  const status = kind === "onLeave" ? "leave" : kind;
  return `/${panel}/attendance?today=1&status=${status}${workforce === "siteSupervisor" ? "&workforce=supervisor" : ""}`;
}

export type CompanyTotals = {
  sites: number;
  sitesToday: number;
  siteSupervisors: number;
  siteSupervisorsToday: number;
  employees: number;
  employeesToday: number;
  activeEmployees: number;
};

export type SiteTotals = { employees: number; activeEmployees: number; visitors: number; visitorsToday: number; tasks: number; tasksToday: number };

/** GET /dashboard/get-dashboard for a company owner or staff member. */
export function toCompanyTotals(data: unknown): CompanyTotals {
  const sites = isRecord(data) && isRecord(data.sites) ? data.sites : {};
  const guard = isRecord(data) && isRecord(data.guard) ? data.guard : {};
  return {
    sites: countOf(sites.totalSiteManagement ?? sites.totalSites),
    sitesToday: countOf(sites.todaySiteManagement ?? sites.todaySites),
    siteSupervisors: countOf(sites.totalSiteSupervisors),
    siteSupervisorsToday: countOf(sites.todaySiteSupervisors),
    employees: countOf(guard.totalGuards),
    employeesToday: countOf(guard.todayGuards),
    activeEmployees: countOf(guard.activeGuards),
  };
}

/** GET /dashboard/get-dashboard for site management. */
export function toSiteTotals(data: unknown): SiteTotals {
  const guard = isRecord(data) && isRecord(data.guard) ? data.guard : {};
  const visitor = isRecord(data) && isRecord(data.visitor) ? data.visitor : {};
  const task = isRecord(data) && isRecord(data.task) ? data.task : {};
  return {
    employees: countOf(guard.totalGuards),
    activeEmployees: countOf(guard.activeGuards),
    visitors: countOf(visitor.totalVisitors),
    visitorsToday: countOf(visitor.todayVisitors),
    tasks: countOf(task.totalTasks),
    tasksToday: countOf(task.todayTasks),
  };
}

/** The dashboard parts a viewer of the panel may see. */
export function dashboardParts(viewer: Viewer, panel: PanelName) {
  const can = (rule: PanelRule) => canPanelAccess(viewer, rule, panel);
  if (panel === "site") {
    return { body: viewer.userType === 6, pending: false, today: true, sites: false, siteSupervisors: false, employees: true, sos: true, seeAll: false };
  }
  return {
    body: can(companyAccess.dashboard),
    pending: true,
    today: can(companyAccess.attendance),
    sites: can(companyAccess.totalSites),
    siteSupervisors: can(companyAccess.totalSiteSupervisors),
    employees: can(companyAccess.totalEmployees),
    sos: can(companyAccess.sos),
    seeAll: can(companyAccess.dashboard),
  };
}

/* ---------------------------------------------------------------------------------------------- */
/* Behind "See all"                                                                               */
/* ---------------------------------------------------------------------------------------------- */

export type SiteRow = { id: string; name: string; email: string; mobile: string; active: boolean };
export type EmployeeRow = { id: string; name: string; email: string; mobile: string; site: string; active: boolean };
export type AvailabilityRow = { id: string; name: string; site: string; until: string; daysLeft: number | null; free: boolean };
export type MissingRow = { id: string; name: string; email: string };

const active = (value: unknown) => Number(value) === 1;

export function toSiteRows(data: unknown): SiteRow[] {
  return (Array.isArray(data) ? data : []).filter(isRecord).map((row) => ({
    id: str(row._id),
    name: str(row.name).trim(),
    email: str(row.email),
    mobile: str(row.mobile),
    active: active(row.isActive),
  }));
}

export function toEmployeeRows(data: unknown): EmployeeRow[] {
  return (Array.isArray(data) ? data : []).filter(isRecord).map((row) => ({
    id: str(row._id),
    name: str(row.name).trim(),
    email: str(row.email),
    mobile: str(row.mobile),
    site: isRecord(row.siteDetails) ? str(row.siteDetails.name).trim() : "",
    active: active(row.isActive),
  }));
}

/** GET /scheduling/employee-availability rows: `free` employees have no schedule; others end in `daysLeft` days. */
export function toAvailabilityRows(data: unknown): AvailabilityRow[] {
  return (Array.isArray(data) ? data : []).filter(isRecord).map((row) => {
    const free = row.status === "free";
    const days = Number(row.daysLeft);
    return {
      id: str(row.guardId),
      name: str(row.guardName).trim(),
      site: str(row.siteName).trim(),
      until: str(row.scheduleTo),
      daysLeft: free || !Number.isFinite(days) ? null : Math.max(0, Math.floor(days)),
      free,
    };
  });
}

/** GET /dashboard/unassigned-site-managements and /sites-without-assigned-guard rows. */
export function toMissingRows(data: unknown): MissingRow[] {
  return (Array.isArray(data) ? data : []).filter(isRecord).map((row) => ({
    id: str(row.siteManagementId ?? row._id),
    name: str(row.siteName ?? row.name).trim(),
    email: str(row.email),
  }));
}

/** `meta.total` of a list answer, or the row count. */
export function totalOf(meta: unknown, rows: number): number {
  return isRecord(meta) && Number.isFinite(Number(meta.total)) ? Number(meta.total) : rows;
}
