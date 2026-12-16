import "server-only";

import { cache } from "react";

import { canAccess, type Viewer } from "@/config/access";
import { companyAccess, packageAccess } from "@/config/company-access";
import type { ActionError } from "@/lib/action-result";
import { escapeSearch, readMeta, statusQuery, type ListState, type PageMeta } from "@/lib/companies/list";
import { positiveCount, type AttendanceSummary } from "@/lib/menu-counts";
import {
  rowsOf,
  toCompany,
  toDashboardTotals,
  toEmployee,
  toEmployeeDetails,
  toMonthlyRevenue,
  toOptions,
  toPackage,
  toSite,
  toSiteDetails,
  type Company,
  type DashboardTotals,
  type Employee,
  type EmployeeDetails,
  type Option,
  type Package,
  type Site,
  type SiteDetails,
} from "@/lib/companies/model";

import { pageApi } from "./api/client";
import { getServerSettings } from "./settings";
import { imageUrl, thumbnailKey } from "./session/user";

/**
 * Reads for the dashboard, company and package pages (Server Components). Every call matches the
 * backend route, query and answer; failures come back as `{ ok: false }` so the page can say so.
 */

export type Loaded<T> = { ok: true; value: T } | { ok: false; error: ActionError };
export type Paged<T> = { ok: true; rows: T[]; meta: PageMeta } | { ok: false; error: ActionError };

const query = (values: Record<string, string | number | undefined>) => values;

/** Full addresses of a stored image and its thumbnail (the backend makes `folder/thumbnail/x.webp`). */
export function imageAddresses(key: string): { photo: string | null; thumb: string | null } {
  if (!key) return { photo: null, thumb: null };
  try {
    const base = getServerSettings().imageBaseUrl;
    const small = thumbnailKey(key);
    return { photo: imageUrl(base, key), thumb: small ? imageUrl(base, small) : null };
  } catch {
    return { photo: null, thumb: null };
  }
}

/* ---------------------------------------------------------------------------------------------- */
/* Companies                                                                                      */
/* ---------------------------------------------------------------------------------------------- */

/** GET /company/get-company with paging, search (owner name, email, mobile) and status. */
export async function loadCompanyPage(state: ListState): Promise<Paged<Company>> {
  const result = await pageApi<unknown>("/company/get-company", {
    query: query({
      page: state.page,
      limit: state.limit,
      search: state.search ? escapeSearch(state.search) : undefined,
      isActive: statusQuery(state.status),
    }),
  });
  if (!result.ok) return result;
  const rows = rowsOf(result.data).map(toCompany);
  return { ok: true, rows, meta: readMeta(result.meta, state, rows.length) };
}

/**
 * Every company (GET /company/get-company without paging). There is no "one company" endpoint,
 * so the company page finds its company in this list. Read once per page render.
 */
export const loadAllCompanies = cache(async (): Promise<Loaded<Company[]>> => {
  const result = await pageApi<unknown>("/company/get-company");
  if (!result.ok) return result;
  return { ok: true, value: rowsOf(result.data).map(toCompany) };
});

export const loadCompany = cache(async (id: string): Promise<Loaded<Company | null>> => {
  const all = await loadAllCompanies();
  if (!all.ok) return all;
  return { ok: true, value: all.value.find((company) => company.id === id) ?? null };
});

/* ---------------------------------------------------------------------------------------------- */
/* Packages                                                                                       */
/* ---------------------------------------------------------------------------------------------- */

/** GET /package/get-package. With no packages (or no match) the server answers `data: {}` and no meta. */
export async function loadPackagePage(state: Pick<ListState, "page" | "limit" | "search">): Promise<Paged<Package>> {
  const result = await pageApi<unknown>("/package/get-package", {
    query: query({
      page: state.page,
      limit: state.limit,
      search: state.search ? escapeSearch(state.search) : undefined,
    }),
  });
  if (!result.ok) return result;
  const rows = rowsOf(result.data).map(toPackage);
  return { ok: true, rows, meta: readMeta(result.meta, state, rows.length) };
}

/**
 * Every package, for the package choice in the company form and the renew dialog. A sub admin who
 * may add or edit companies but not list packages gets them with `isPermission=true`, exactly as the
 * old portal's package dropdown does (Fact 6); everyone else is checked normally.
 */
export const loadPackageChoices = cache(async (viewer: Viewer): Promise<Loaded<Package[]>> => {
  const bypass = !canAccess(viewer, packageAccess.list);
  const result = await pageApi<unknown>("/package/get-package", { query: bypass ? { isPermission: "true" } : {} });
  if (!result.ok) return result;
  return { ok: true, value: rowsOf(result.data).map(toPackage) };
});

export const loadPackage = cache(async (id: string): Promise<Loaded<Package | null>> => {
  const result = await pageApi<unknown>("/package/get-package");
  if (!result.ok) return result;
  return {
    ok: true,
    value:
      rowsOf(result.data)
        .map(toPackage)
        .find((entry) => entry.id === id) ?? null,
  };
});

/* ---------------------------------------------------------------------------------------------- */
/* Employees and sites of a company (read only)                                                   */
/* ---------------------------------------------------------------------------------------------- */

export type EmployeeFilters = ListState & { type: string; site: string; expired: boolean };

/** GET /gaurd/guard-list for one company. */
export async function loadEmployees(companyId: string, filters: EmployeeFilters): Promise<Paged<Employee>> {
  const result = await pageApi<unknown>("/gaurd/guard-list", {
    query: query({
      companyId,
      page: filters.page,
      limit: filters.limit,
      search: filters.search ? escapeSearch(filters.search) : undefined,
      isActive: statusQuery(filters.status),
      guardTypeId: filters.type || undefined,
      siteId: filters.site || undefined,
      isExpire: filters.expired ? 1 : undefined,
    }),
  });
  if (!result.ok) return result;
  const rows = rowsOf(result.data).map(toEmployee);
  return { ok: true, rows, meta: readMeta(result.meta, filters, rows.length) };
}

/**
 * Choices for the employee filters, like the old list (page 1, 500 rows). Employee types need the
 * same keys as the list. The site list needs `company_site_list`; a sub admin without it gets the
 * names with `isPermission=true`, as the old portal sends on this exact call.
 */
export async function loadEmployeeFilterChoices(
  companyId: string,
  viewer: Viewer,
): Promise<{ types: Option[]; sites: Option[] }> {
  const siteBypass = !canAccess(viewer, companyAccess.sites);
  const [types, sites] = await Promise.all([
    pageApi<unknown>("/gaurd/get-guard-types", { query: { companyId, page: 1, limit: 500 } }),
    pageApi<unknown>("/site/site-list", {
      query: { companyId, page: 1, limit: 500, ...(siteBypass ? { isPermission: "true" } : {}) },
    }),
  ]);
  return {
    types: types.ok ? toOptions(types.data, "title") : [],
    sites: sites.ok ? toOptions(sites.data, "name") : [],
  };
}

/** GET /site/site-list for one company. */
export async function loadSites(companyId: string, filters: ListState): Promise<Paged<Site>> {
  const result = await pageApi<unknown>("/site/site-list", {
    query: query({
      companyId,
      page: filters.page,
      limit: filters.limit,
      search: filters.search ? escapeSearch(filters.search) : undefined,
      isActive: statusQuery(filters.status),
    }),
  });
  if (!result.ok) return result;
  const rows = rowsOf(result.data).map(toSite);
  return { ok: true, rows, meta: readMeta(result.meta, filters, rows.length) };
}

/** GET /gaurd/get-guard?guardId= */
export async function loadEmployee(id: string): Promise<Loaded<EmployeeDetails | null>> {
  const result = await pageApi<unknown>("/gaurd/get-guard", { query: { guardId: id } });
  if (!result.ok) return result.status === 404 ? { ok: true, value: null } : result;
  const row = result.data;
  return {
    ok: true,
    value: typeof row === "object" && row !== null ? toEmployeeDetails(row as Record<string, unknown>) : null,
  };
}

/** GET /site/get-site?siteId= (the QR secret it may carry is never passed on). */
export async function loadSite(id: string): Promise<Loaded<SiteDetails | null>> {
  const result = await pageApi<unknown>("/site/get-site", { query: { siteId: id } });
  if (!result.ok) return result.status === 404 || result.status === 400 ? { ok: true, value: null } : result;
  const row = result.data;
  return {
    ok: true,
    value: typeof row === "object" && row !== null ? toSiteDetails(row as Record<string, unknown>) : null,
  };
}

/* ---------------------------------------------------------------------------------------------- */
/* Dashboard                                                                                      */
/* ---------------------------------------------------------------------------------------------- */

/** GET /dashboard/get-dashboard (no permission check on the server). */
export async function loadDashboardTotals(): Promise<Loaded<DashboardTotals>> {
  const result = await pageApi<unknown>("/dashboard/get-dashboard");
  if (!result.ok) return result;
  return { ok: true, value: toDashboardTotals(result.data) };
}

/** GET /package/package-revenue-graph?year= → twelve monthly amounts. */
export async function loadRevenue(year: number): Promise<Loaded<number[]>> {
  const result = await pageApi<unknown>("/package/package-revenue-graph", { query: { year } });
  if (!result.ok) return result;
  return { ok: true, value: toMonthlyRevenue(result.data) };
}

/** Pending account delete requests from GET /dashboard/today-attendance-summary (the menu badge's source). */
export async function loadPendingDeleteRequests(): Promise<
  Loaded<{ total: number; companies: number; subAdmins: number }>
> {
  const result = await pageApi<AttendanceSummary>("/dashboard/today-attendance-summary");
  if (!result.ok) return result;
  const total = positiveCount(result.data?.pendingAccountDeleteRequests);
  const subAdmins = positiveCount(result.data?.pendingAccountDeleteRequestsSubAdmin);
  const companies = positiveCount(result.data?.pendingAccountDeleteRequestsCompany) || Math.max(0, total - subAdmins);
  return { ok: true, value: { total, companies, subAdmins } };
}
