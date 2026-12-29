/**
 * Each list's filters as they are in the address (so Back, sharing and "Clear filters" work), and
 * the backend query they become. Pure, so the page, the export action and the tests agree.
 */
import { cleanSearch, firstParam, isObjectId, readLimit, readPage, type SearchParams } from "@/lib/companies/list";
import { isoDay } from "@/lib/companies/dates";
import { searchPattern } from "@/lib/team/list-params";

import { readSelfieTab, readWorkforce, WORKFORCE_TYPE, type SelfieTab, type Workforce } from "./model";

type Params = SearchParams | Record<string, string | undefined>;
const param = (params: Params, name: string) => firstParam(params[name]);
const oneOf = <T extends string>(value: string, options: readonly T[]): T | "" => (options.includes(value as T) ? (value as T) : "");
const day = (value: string) => isoDay(value);
const id = (value: string) => (isObjectId(value) ? value : "");

export type Paging = { page: number; limit: number };
const paging = (params: Params): Paging => ({ page: readPage(param(params, "page")), limit: readLimit(param(params, "limit")) });

/** A search the backend turns into a regular expression: escaped, so the text is matched as typed. */
const pattern = (search: string) => (search ? searchPattern(search) : undefined);

/* Shifts ----------------------------------------------------------------------------------- */

export type ShiftFilters = Paging & { search: string; site: string; status: "" | "active" | "off" };

export function readShiftFilters(params: Params): ShiftFilters {
  return { ...paging(params), search: cleanSearch(param(params, "search")), site: id(param(params, "site")), status: oneOf(param(params, "status"), ["active", "off"] as const) };
}

export function shiftQuery(filters: ShiftFilters) {
  return {
    page: filters.page,
    limit: filters.limit,
    search: pattern(filters.search),
    siteId: filters.site || undefined,
    isActive: filters.status === "active" ? 1 : filters.status === "off" ? 2 : undefined,
  };
}

/* Instructions ----------------------------------------------------------------------------- */

export type InstructionFilters = Paging & { search: string; site: string };

export function readInstructionFilters(params: Params): InstructionFilters {
  return { ...paging(params), search: cleanSearch(param(params, "search")), site: id(param(params, "site")) };
}

export const instructionQuery = (filters: InstructionFilters) => ({
  page: filters.page,
  limit: filters.limit,
  search: pattern(filters.search),
  siteId: filters.site || undefined,
});

/* Scheduling ------------------------------------------------------------------------------- */

export type ScheduleFilters = Paging & {
  workforce: Workforce;
  search: string;
  site: string;
  status: "" | "active" | "cancelled";
  from: string;
  to: string;
};

export function readScheduleFilters(params: Params): ScheduleFilters {
  return {
    ...paging(params),
    workforce: readWorkforce(param(params, "workforce")),
    search: cleanSearch(param(params, "search")),
    site: id(param(params, "site")),
    status: oneOf(param(params, "status"), ["active", "cancelled"] as const),
    from: day(param(params, "from")),
    to: day(param(params, "to")),
  };
}

/** GET /scheduling/scheduling-list (company) or /scheduling/assigned-schedules (site management, its own site, active only). */
export function scheduleQuery(filters: ScheduleFilters, panel: "company" | "site") {
  const common = {
    page: filters.page,
    limit: filters.limit,
    search: pattern(filters.search),
    fromDate: filters.from || undefined,
    toDate: filters.to || undefined,
    assigneeUserType: WORKFORCE_TYPE[filters.workforce],
  };
  if (panel === "site") return common;
  return {
    ...common,
    siteId: filters.site || undefined,
    isCancel: filters.status === "active" ? 1 : filters.status === "cancelled" ? 2 : undefined,
  };
}

/* Availability ----------------------------------------------------------------------------- */

export const AVAILABILITY_VIEWS = ["people", "noSupervisor", "noEmployee"] as const;
export type AvailabilityView = (typeof AVAILABILITY_VIEWS)[number];
export const AVAILABILITY_DAYS = ["free", "1", "2", "3", "4", "5", "6", "7"] as const;

export type AvailabilityFilters = Paging & {
  view: AvailabilityView;
  workforce: Workforce;
  search: string;
  days: "" | (typeof AVAILABILITY_DAYS)[number];
};

export function readAvailabilityFilters(params: Params): AvailabilityFilters {
  return {
    ...paging(params),
    view: oneOf(param(params, "view"), AVAILABILITY_VIEWS) || "people",
    workforce: readWorkforce(param(params, "workforce")),
    search: cleanSearch(param(params, "search")),
    days: oneOf(param(params, "days"), AVAILABILITY_DAYS),
  };
}

/** The availability search is a plain "contains" on the server (not a regular expression), so it is sent as typed. */
export function availabilityQuery(filters: AvailabilityFilters) {
  if (filters.view !== "people") return { page: filters.page, limit: filters.limit, search: filters.search || undefined };
  return {
    page: filters.page,
    limit: filters.limit,
    search: filters.search || undefined,
    daysLeft: filters.days || undefined,
    exactMatch: true,
    assigneeUserType: WORKFORCE_TYPE[filters.workforce],
  };
}

/* Daily attendance ------------------------------------------------------------------------- */

export const ATTENDANCE_STATUSES = ["onTime", "late", "absent", "leave"] as const;

export type AttendanceFilters = Paging & {
  workforce: Workforce;
  from: string;
  to: string;
  site: string;
  person: string;
  status: "" | (typeof ATTENDANCE_STATUSES)[number];
};

/** `today=1` (the dashboard's links) means from and to are today. */
export function readAttendanceFilters(params: Params, today: string): AttendanceFilters {
  const onlyToday = param(params, "today") === "1";
  return {
    ...paging(params),
    workforce: readWorkforce(param(params, "workforce")),
    from: onlyToday ? today : day(param(params, "from")),
    to: onlyToday ? today : day(param(params, "to")),
    site: id(param(params, "site")),
    person: id(param(params, "person")),
    status: oneOf(param(params, "status"), ATTENDANCE_STATUSES),
  };
}

/** GET /attendance/daily-attendance/list. With no dates the server shows the last 30 days. */
export function attendanceQuery(filters: AttendanceFilters, panel: "company" | "site") {
  return {
    page: filters.page,
    limit: filters.limit,
    fromDate: filters.from || undefined,
    toDate: filters.to || undefined,
    assigneeId: filters.person || undefined,
    siteId: panel === "company" ? filters.site || undefined : undefined,
    status: filters.status === "absent" ? 2 : filters.status === "leave" ? 3 : undefined,
    checkInTiming: filters.status === "onTime" || filters.status === "late" ? filters.status : undefined,
    assigneeUserType: WORKFORCE_TYPE[filters.workforce],
  };
}

/* Attendance approvals --------------------------------------------------------------------- */

export const APPROVAL_STATUSES = ["pending", "approved", "refused", "escalated"] as const;
export type ApprovalFilters = Paging & {
  workforce: Workforce;
  status: "" | (typeof APPROVAL_STATUSES)[number];
  type: "" | "late" | "early";
  search: string;
  from: string;
  to: string;
};

export function readApprovalFilters(params: Params): ApprovalFilters {
  return {
    ...paging(params),
    workforce: readWorkforce(param(params, "workforce")),
    status: oneOf(param(params, "status"), APPROVAL_STATUSES),
    type: oneOf(param(params, "type"), ["late", "early"] as const),
    search: cleanSearch(param(params, "search")),
    from: day(param(params, "from")),
    to: day(param(params, "to")),
  };
}

/**
 * GET /attendance/approval/list. `status` is the viewer's own step: the company step for the
 * Company panel, the site step for the Site panel. "Escalated" is a site step, so the Company panel
 * sends it as `siteStatus=4` (the server reads `siteStatus` only for company accounts) and the
 * Site panel as `status=4`.
 */
export function approvalQuery(filters: ApprovalFilters, panel: "company" | "site" = "company") {
  const status = { pending: 1, approved: 2, refused: 3, escalated: 4 } as const;
  const escalated = filters.status === "escalated";
  return {
    page: filters.page,
    limit: filters.limit,
    status: filters.status && (!escalated || panel === "site") ? status[filters.status] : undefined,
    siteStatus: escalated && panel === "company" ? 4 : undefined,
    type: filters.type === "late" ? 1 : filters.type === "early" ? 2 : undefined,
    search: pattern(filters.search),
    fromDate: filters.from || undefined,
    toDate: filters.to || undefined,
    assigneeUserType: WORKFORCE_TYPE[filters.workforce],
  };
}

/* Manual entries --------------------------------------------------------------------------- */

export const MANUAL_STATUSES = ["pending", "applied", "refused", "cancelled", "replaced", "revoked"] as const;
export type ManualFilters = Paging & {
  workforce: Workforce;
  status: "" | (typeof MANUAL_STATUSES)[number];
  search: string;
  site: string;
  from: string;
  to: string;
};

export function readManualFilters(params: Params): ManualFilters {
  return {
    ...paging(params),
    workforce: readWorkforce(param(params, "workforce")),
    status: oneOf(param(params, "status"), MANUAL_STATUSES),
    search: cleanSearch(param(params, "search")),
    site: id(param(params, "site")),
    from: day(param(params, "from")),
    to: day(param(params, "to")),
  };
}

export function manualQuery(filters: ManualFilters, panel: "company" | "site") {
  const status = { pending: 1, applied: 2, refused: 3, cancelled: 4, replaced: 5, revoked: 6 } as const;
  return {
    page: filters.page,
    limit: filters.limit,
    status: filters.status ? status[filters.status] : undefined,
    search: pattern(filters.search),
    siteManagementId: panel === "company" ? filters.site || undefined : undefined,
    fromDate: filters.from || undefined,
    toDate: filters.to || undefined,
    assigneeUserType: WORKFORCE_TYPE[filters.workforce],
  };
}

/* Selfie requests -------------------------------------------------------------------------- */

export type SelfieFilters = Paging & { tab: SelfieTab; search: string; site: string; from: string; to: string };

export function readSelfieFilters(params: Params): SelfieFilters {
  return {
    ...paging(params),
    tab: readSelfieTab(param(params, "tab")),
    search: cleanSearch(param(params, "search")),
    site: id(param(params, "site")),
    from: day(param(params, "from")),
    to: day(param(params, "to")),
  };
}

export const selfieQuery = (filters: SelfieFilters) => ({
  page: filters.page,
  limit: filters.limit,
  listType: filters.tab,
  search: pattern(filters.search),
  siteId: filters.site || undefined,
  fromDate: filters.from || undefined,
  toDate: filters.to || undefined,
});

/* Peer checks ------------------------------------------------------------------------------ */

export const PEER_STATUSES = ["pending", "verified", "failed", "closed"] as const;
export type PeerFilters = Paging & { search: string; site: string; status: "" | (typeof PEER_STATUSES)[number]; from: string; to: string };

export function readPeerFilters(params: Params): PeerFilters {
  return {
    ...paging(params),
    search: cleanSearch(param(params, "search")),
    site: id(param(params, "site")),
    status: oneOf(param(params, "status"), PEER_STATUSES),
    from: day(param(params, "from")),
    to: day(param(params, "to")),
  };
}

/** The peer-check search is escaped by the server itself, so it is sent as typed. */
export function peerQuery(filters: PeerFilters) {
  const status = { pending: 0, verified: 1, failed: 2, closed: 3 } as const;
  return {
    page: filters.page,
    limit: filters.limit,
    search: filters.search || undefined,
    siteId: filters.site || undefined,
    status: filters.status ? status[filters.status] : undefined,
    fromDate: filters.from || undefined,
    toDate: filters.to || undefined,
  };
}
