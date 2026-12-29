/**
 * Each list's filters as they are in the address (so Back, sharing and "Clear filters" work), and the
 * backend query they become. Pure, so the page, the export action and the tests agree. Every search
 * these lists send is turned into a regular expression by the server, so it is escaped here.
 */
import { cleanSearch, firstParam, isObjectId, readLimit, readPage, type SearchParams } from "@/lib/companies/list";
import { isoDay } from "@/lib/companies/dates";
import { searchPattern } from "@/lib/team/list-params";
import { readWorkforce, WORKFORCE_TYPE, type Workforce } from "@/lib/time/model";

import { LEAVE, PENALTY, TASK_DECISION } from "./model";

type Params = SearchParams | Record<string, string | undefined>;
const param = (params: Params, name: string) => firstParam(params[name]);
const oneOf = <T extends string>(value: string, options: readonly T[]): T | "" => (options.includes(value as T) ? (value as T) : "");
const id = (value: string) => (isObjectId(value) ? value : "");
const pattern = (search: string) => (search ? searchPattern(search) : undefined);

export type Paging = { page: number; limit: number };
const paging = (params: Params): Paging => ({ page: readPage(param(params, "page")), limit: readLimit(param(params, "limit")) });

/* Leave ---------------------------------------------------------------------------------------- */

export const LEAVE_COMPANY_STATUSES = ["pending", "approved", "refused", "cancelled"] as const;
/** The company never sees requests the site has not looked at yet; site management does. */
export const LEAVE_SITE_STATUSES = ["pending", "approved", "refused", "escalated", "cancelled"] as const;
type CompanyStatus = (typeof LEAVE_COMPANY_STATUSES)[number];
type SiteStatus = (typeof LEAVE_SITE_STATUSES)[number];

const LEAVE_CODE: Record<SiteStatus, number> = {
  pending: LEAVE.pending,
  approved: LEAVE.approved,
  refused: LEAVE.refused,
  escalated: LEAVE.escalated,
  cancelled: LEAVE.cancelled,
};

export type LeaveFilters = Paging & {
  workforce: Workforce;
  search: string;
  companyStatus: CompanyStatus | "";
  siteStatus: SiteStatus | "";
  site: string;
  from: string;
  to: string;
};

export function readLeaveFilters(params: Params): LeaveFilters {
  return {
    ...paging(params),
    workforce: readWorkforce(param(params, "workforce")),
    search: cleanSearch(param(params, "search")),
    companyStatus: oneOf(param(params, "companyStatus"), LEAVE_COMPANY_STATUSES),
    siteStatus: oneOf(param(params, "siteStatus"), LEAVE_SITE_STATUSES),
    site: id(param(params, "site")),
    from: isoDay(param(params, "from")),
    to: isoDay(param(params, "to")),
  };
}

/** Open ends for a one-sided date range on the site list, which filters only when both dates come. */
const FIRST_DAY = "1970-01-01";
const LAST_DAY = "9999-12-31";

/** GET /leave/leave-list (company) or /leave/get-site-leave-list (site management, its own site). */
export function leaveQuery(filters: LeaveFilters, panel: "company" | "site") {
  // The site list (and its export) ignores a lone "from" or "to", so the other end is filled in.
  const oneSided = panel === "site" && Boolean(filters.from) !== Boolean(filters.to);
  return {
    page: filters.page,
    limit: filters.limit,
    search: pattern(filters.search),
    companyStatus: filters.companyStatus ? LEAVE_CODE[filters.companyStatus] : undefined,
    siteStatus: filters.siteStatus && (panel === "site" || filters.siteStatus !== "pending") ? LEAVE_CODE[filters.siteStatus] : undefined,
    startDate: filters.from || (oneSided ? FIRST_DAY : undefined),
    endDate: filters.to || (oneSided ? LAST_DAY : undefined),
    assigneeUserType: WORKFORCE_TYPE[filters.workforce],
    siteId: panel === "company" && filters.site ? filters.site : undefined,
  };
}

/* Leave policies ------------------------------------------------------------------------------- */

export type PolicyFilters = Paging & { search: string; yearType: "" | "1" | "2" | "3"; applicableFor: "" | "1" | "2" | "3" };

export function readPolicyFilters(params: Params): PolicyFilters {
  return {
    ...paging(params),
    search: cleanSearch(param(params, "search")),
    yearType: oneOf(param(params, "yearType"), ["1", "2", "3"] as const),
    applicableFor: oneOf(param(params, "applicableFor"), ["1", "2", "3"] as const),
  };
}

export const policyQuery = (filters: PolicyFilters) => ({
  page: filters.page,
  limit: filters.limit,
  search: pattern(filters.search),
  leaveYearType: filters.yearType || undefined,
  applicableFor: filters.applicableFor || undefined,
});

/* Payroll -------------------------------------------------------------------------------------- */

export type PayrollFilters = Paging & { workforce: Workforce; search: string };

export function readPayrollFilters(params: Params): PayrollFilters {
  return { ...paging(params), workforce: readWorkforce(param(params, "workforce")), search: cleanSearch(param(params, "search")) };
}

export const payrollQuery = (filters: PayrollFilters) => ({
  page: filters.page,
  limit: filters.limit,
  search: pattern(filters.search),
  assigneeUserType: WORKFORCE_TYPE[filters.workforce],
});

/** A month as the payroll uses it. */
export type Month = { month: number; year: number };

/** The month before `today` (YYYY-MM-DD in the company zone): the latest month that can be released. */
export function lastMonth(today: string): Month {
  const [year, month] = today.split("-").map(Number) as [number, number];
  return month === 1 ? { month: 12, year: year - 1 } : { month: month - 1, year };
}

/** True when the month has ended in the company zone. (The server checks this in UTC: Backend changes needed.) */
export function monthEnded(chosen: Month, today: string): boolean {
  const [year, month] = today.split("-").map(Number) as [number, number];
  return chosen.year < year || (chosen.year === year && chosen.month < month);
}

export type RunFilters = Paging & Month & { workforce: Workforce; search: string };

export function readRunFilters(params: Params, today: string): RunFilters {
  const fallback = lastMonth(today);
  const [thisYear] = today.split("-").map(Number) as [number];
  const month = Number(param(params, "month"));
  const year = Number(param(params, "year"));
  const validYear = Number.isInteger(year) && year >= 2000 && year <= thisYear;
  const validMonth = Number.isInteger(month) && month >= 1 && month <= 12;
  return {
    ...paging(params),
    workforce: readWorkforce(param(params, "workforce")),
    search: cleanSearch(param(params, "search")),
    month: validMonth && validYear ? month : fallback.month,
    year: validMonth && validYear ? year : fallback.year,
  };
}

export const runQuery = (filters: RunFilters) => ({
  month: filters.month,
  year: filters.year,
  page: filters.page,
  limit: filters.limit,
  search: pattern(filters.search),
  assigneeUserType: WORKFORCE_TYPE[filters.workforce],
});

/** The payslip page's month (any month up to this one). */
export function readPayslipMonth(params: Params, today: string): Month {
  const [thisYear, thisMonth] = today.split("-").map(Number) as [number, number];
  const fallback = lastMonth(today);
  const month = Number(param(params, "month"));
  const year = Number(param(params, "year"));
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 2000) return fallback;
  if (year > thisYear || (year === thisYear && month > thisMonth)) return fallback;
  return { month, year };
}

/* Penalties ------------------------------------------------------------------------------------ */

export const PENALTY_STATUSES = ["pending", "approved", "refused", "revoked"] as const;
const PENALTY_CODE = { pending: PENALTY.pending, approved: PENALTY.approved, refused: PENALTY.refused, revoked: PENALTY.revoked } as const;

export type PenaltyFilters = Paging & {
  workforce: Workforce;
  search: string;
  status: (typeof PENALTY_STATUSES)[number] | "";
  site: string;
  from: string;
  to: string;
};

export function readPenaltyFilters(params: Params): PenaltyFilters {
  return {
    ...paging(params),
    workforce: readWorkforce(param(params, "workforce")),
    search: cleanSearch(param(params, "search")),
    status: oneOf(param(params, "status"), PENALTY_STATUSES),
    site: id(param(params, "site")),
    from: isoDay(param(params, "from")),
    to: isoDay(param(params, "to")),
  };
}

/** GET /penalties and /penalties/export ("standard": penalties issued by people, as the old list). */
export function penaltyQuery(filters: PenaltyFilters, panel: "company" | "site") {
  return {
    page: filters.page,
    limit: filters.limit,
    search: pattern(filters.search),
    status: filters.status ? PENALTY_CODE[filters.status] : undefined,
    siteId: panel === "company" && filters.site ? filters.site : undefined,
    fromDate: filters.from || undefined,
    toDate: filters.to || undefined,
    assigneeUserType: WORKFORCE_TYPE[filters.workforce],
    source: "standard",
  };
}

export const TASK_DECISIONS = ["applied", "waived", "revoked"] as const;

export type TaskPenaltyFilters = Paging & {
  workforce: Workforce;
  search: string;
  decision: (typeof TASK_DECISIONS)[number] | "";
  from: string;
  to: string;
};

export function readTaskPenaltyFilters(params: Params): TaskPenaltyFilters {
  return {
    ...paging(params),
    workforce: readWorkforce(param(params, "workforce")),
    search: cleanSearch(param(params, "search")),
    decision: oneOf(param(params, "decision"), TASK_DECISIONS),
    from: isoDay(param(params, "from")),
    to: isoDay(param(params, "to")),
  };
}

export const taskPenaltyQuery = (filters: TaskPenaltyFilters) => ({
  page: filters.page,
  limit: filters.limit,
  search: pattern(filters.search),
  decision: filters.decision ? TASK_DECISION[filters.decision] : undefined,
  startDate: filters.from || undefined,
  endDate: filters.to || undefined,
  assigneeUserType: WORKFORCE_TYPE[filters.workforce],
});

export type OptionFilters = Paging & { search: string; status: "" | "active" | "off" };

export function readOptionFilters(params: Params): OptionFilters {
  return { ...paging(params), search: cleanSearch(param(params, "search")), status: oneOf(param(params, "status"), ["active", "off"] as const) };
}

export const optionQuery = (filters: OptionFilters) => ({
  page: filters.page,
  limit: filters.limit,
  search: pattern(filters.search),
  isActive: filters.status === "active" ? 1 : filters.status === "off" ? 2 : undefined,
});
