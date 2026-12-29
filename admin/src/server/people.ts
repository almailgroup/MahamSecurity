import "server-only";

import { cache } from "react";

import type { Viewer } from "@/config/access";
import { canPanelAccess, type PanelName, type PanelRule } from "@/config/company-panel";
import { escapeSearch, readMeta, statusQuery, type PageMeta, type StatusFilter } from "@/lib/companies/list";
import { toEmployee, type Employee } from "@/lib/companies/model";
import { fail, type ActionError } from "@/lib/action-result";
import { toEmployeeTypeRows, type EmployeeTypeRow } from "@/lib/people/employee-types";
import { toLeaveBalances, type LeaveBalances } from "@/lib/people/leave";
import {
  toActiveTypeChoices,
  toCountryChoices,
  toPolicyChoices,
  toSiteChoices,
  toSupervisorRows,
  type Choice,
  type SupervisorRow,
} from "@/lib/people/person-details";
import { toCompanySections, type SectionId } from "@/lib/people/permission-sections";
import type { PermissionGroup } from "@/lib/team/roles";
import { toSite, type Site } from "@/lib/companies/model";
import { getI18n } from "@/i18n/server";

import { pageApi, type ApiResult } from "./api/client";
import { viewerOf } from "./auth";
import { readSessionUncached } from "./session/store";
import type { SessionData } from "./session/types";

/*
 * Reads for the people and sites pages of the Company and Site panels (batch C2). Each matches
 * the backend route, query and answer; a failure comes back as `{ ok: false }` for the page.
 * `isPermission=true` is sent only where the old portal sends it: the dropdown lists (employee
 * types, sites, leave policies, roles) and the employee edit page's read.
 */

export type Paged<T> = { ok: true; rows: T[]; meta: PageMeta } | { ok: false; error: ActionError };
export type Loaded<T> = { ok: true; value: T } | { ok: false; error: ActionError };

const DROPDOWN = { page: 1, limit: 500, isPermission: true } as const;

function paged<T>(result: ApiResult<unknown>, map: (data: unknown) => T[], fallback: { page: number; limit: number }): Paged<T> {
  if (!result.ok) return { ok: false, error: result.error };
  const rows = map(result.data);
  return { ok: true, rows, meta: readMeta(result.meta, fallback, rows.length) };
}

/** Server Actions: the session when the person passes `rule` in `panel`, else a refusal. */
export async function panelAllowedTo(
  rule: PanelRule,
  panel: PanelName = "company",
): Promise<SessionData | { ok: false; error: ActionError }> {
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  if (!canPanelAccess(viewerOf(session), rule, panel)) return fail({ kind: "permission" });
  return session;
}

export const refusedBy = (value: SessionData | { ok: false; error: ActionError }): value is { ok: false; error: ActionError } =>
  "ok" in value;

/* ---------------------------------------------------------------------------------------------- */
/* Employees                                                                                      */
/* ---------------------------------------------------------------------------------------------- */

export type EmployeeListFilters = {
  search: string;
  status: StatusFilter;
  type: string;
  site: string;
  expired: boolean;
  page: number;
  limit: number;
};

/** GET /gaurd/guard-list (site management gets its own site's employees from the server). */
export async function loadEmployeeList(filters: EmployeeListFilters): Promise<Paged<Employee>> {
  const result = await pageApi<unknown>("/gaurd/guard-list", {
    query: {
      page: filters.page,
      limit: filters.limit,
      search: filters.search ? escapeSearch(filters.search) : undefined,
      isActive: statusQuery(filters.status),
      guardTypeId: filters.type || undefined,
      siteId: filters.site || undefined,
      isExpire: filters.expired ? 1 : undefined,
    },
  });
  return paged(result, (data) => (Array.isArray(data) ? data.filter(isRow).map(toEmployee) : []), filters);
}

const isRow = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The employee list's filter choices: employee types and sites (dropdowns, `isPermission=true`).
 * Site management cannot read the site list (and sees one site), so it gets types only.
 */
export async function loadEmployeeFilterChoices(panel: PanelName = "company"): Promise<{ types: Choice[]; sites: Choice[] }> {
  const [types, sites] = await Promise.all([
    pageApi<unknown>("/gaurd/get-guard-types", { query: DROPDOWN }),
    panel === "company" ? pageApi<unknown>("/site/site-list", { query: DROPDOWN }) : Promise.resolve({ ok: false as const, status: null, error: { kind: "network" as const } }),
  ]);
  const typeChoices = types.ok
    ? (Array.isArray(types.data) ? types.data : []).filter(isRow).map((row) => ({ value: String(row._id ?? ""), label: String(row.title ?? "") }))
    : [];
  return {
    types: typeChoices.filter((choice) => choice.value && choice.label),
    sites: sites.ok ? toSiteChoices(sites.data).map(({ value, label }) => ({ value, label })) : [],
  };
}

/** GET /gaurd/get-guard?guardId= (the edit page adds `isPermission=true`, as the old edit page did). */
export const loadEmployeeRaw = cache(async (id: string, forEdit = false): Promise<Loaded<unknown>> => {
  const result = await pageApi<unknown>("/gaurd/get-guard", { query: { guardId: id, ...(forEdit ? { isPermission: true } : {}) } });
  if (!result.ok) return result.status === 404 ? { ok: true, value: null } : { ok: false, error: result.error };
  return { ok: true, value: result.data ?? null };
});

/* ---------------------------------------------------------------------------------------------- */
/* The person form's choices                                                                      */
/* ---------------------------------------------------------------------------------------------- */

export type PersonChoices = {
  types: Choice[];
  sites: (Choice & { active: boolean })[];
  policies: Choice[];
  countries: Choice[];
  nationalities: Choice[];
  /** False when a list could not be read: the form says so instead of offering empty choices. */
  complete: boolean;
};

/** What the employee or site supervisor form offers (the old form's prerequisite calls). */
export async function loadPersonChoices(kind: "employee" | "supervisor"): Promise<PersonChoices> {
  const [types, sites, policies, countries] = await Promise.all([
    kind === "employee" ? pageApi<unknown>("/gaurd/get-guard-types", { query: DROPDOWN }) : Promise.resolve(null),
    pageApi<unknown>("/site/site-list", { query: DROPDOWN }),
    pageApi<unknown>("/company-leave-policy/company-get-leave-policies", {
      query: { ...DROPDOWN, usableFor: kind === "employee" ? 1 : 2 },
    }),
    pageApi<unknown>("/countries/list-countries", { query: { isAll: 3 } }),
  ]);
  const place = countries.ok ? toCountryChoices(countries.data) : { countries: [], nationalities: [] };
  return {
    types: types && types.ok ? toActiveTypeChoices(types.data) : [],
    sites: sites.ok ? toSiteChoices(sites.data) : [],
    policies: policies.ok ? toPolicyChoices(policies.data) : [],
    countries: place.countries,
    nationalities: place.nationalities,
    complete: (types === null || types.ok) && sites.ok && policies.ok && countries.ok,
  };
}

/* ---------------------------------------------------------------------------------------------- */
/* Employee types                                                                                 */
/* ---------------------------------------------------------------------------------------------- */

export async function loadEmployeeTypes(filters: { search: string; status: StatusFilter; page: number; limit: number }): Promise<Paged<EmployeeTypeRow>> {
  const result = await pageApi<unknown>("/gaurd/get-guard-types", {
    query: {
      page: filters.page,
      limit: filters.limit,
      search: filters.search ? escapeSearch(filters.search) : undefined,
      isActive: statusQuery(filters.status),
    },
  });
  return paged(result, toEmployeeTypeRows, filters);
}

/* ---------------------------------------------------------------------------------------------- */
/* Sites                                                                                          */
/* ---------------------------------------------------------------------------------------------- */

export async function loadSiteList(filters: { search: string; status: StatusFilter; page: number; limit: number }): Promise<Paged<Site>> {
  const result = await pageApi<unknown>("/site/site-list", {
    query: {
      page: filters.page,
      limit: filters.limit,
      search: filters.search ? escapeSearch(filters.search) : undefined,
      isActive: statusQuery(filters.status),
    },
  });
  return paged(result, (data) => (Array.isArray(data) ? data.filter(isRow).map(toSite) : []), filters);
}

/**
 * GET /site/get-site?siteId= (`null` when the server does not know it). The edit page adds
 * `isPermission=true`, as the old edit page did: staff may edit with `site_list` + `site_update`
 * and without `site_view`, which the route otherwise asks for.
 */
export const loadSiteRaw = cache(async (id: string, forEdit = false): Promise<Loaded<unknown>> => {
  const result = await pageApi<unknown>("/site/get-site", { query: { siteId: id, ...(forEdit ? { isPermission: true } : {}) } });
  if (!result.ok) return result.status === 404 || result.status === 400 ? { ok: true, value: null } : { ok: false, error: result.error };
  return { ok: true, value: result.data ?? null };
});

/* ---------------------------------------------------------------------------------------------- */
/* Site supervisors                                                                               */
/* ---------------------------------------------------------------------------------------------- */

export async function loadSupervisorList(filters: {
  search: string;
  status: StatusFilter;
  site: string;
  page: number;
  limit: number;
}): Promise<Paged<SupervisorRow>> {
  const result = await pageApi<unknown>("/site-supervisor/list", {
    query: {
      page: filters.page,
      limit: filters.limit,
      search: filters.search ? escapeSearch(filters.search) : undefined,
      isActive: statusQuery(filters.status),
      siteId: filters.site || undefined,
    },
  });
  return paged(result, toSupervisorRows, filters);
}

/** The site filter of the supervisor list: active sites only, like the old list (`isActive: "1"`). */
export async function loadActiveSiteChoices(): Promise<Choice[]> {
  const result = await pageApi<unknown>("/site/site-list", { query: { ...DROPDOWN, isActive: 1 } });
  return result.ok ? toSiteChoices(result.data).map(({ value, label }) => ({ value, label })) : [];
}

/** GET /site-supervisor/get?siteSupervisorId=. */
export const loadSupervisorRaw = cache(async (id: string): Promise<Loaded<unknown>> => {
  const result = await pageApi<unknown>("/site-supervisor/get", { query: { siteSupervisorId: id } });
  if (!result.ok) return result.status === 404 ? { ok: true, value: null } : { ok: false, error: result.error };
  return { ok: true, value: result.data ?? null };
});

/* ---------------------------------------------------------------------------------------------- */
/* Roles                                                                                          */
/* ---------------------------------------------------------------------------------------------- */

/** GET /permission/list (`isPermission=true` as the old role form sent it), in plain sections. */
export const loadCompanyPermissionSections = cache(async (): Promise<PermissionGroup[] | null> => {
  const result = await pageApi<unknown>("/permission/list", { query: { isPermission: "true" } });
  if (!result.ok) return null;
  const { t } = await getI18n();
  return toCompanySections(result.data, (section: SectionId) => t(`companyPeople.roles.sections.${section}`));
});

/** May this viewer use the rule (for buttons on pages). */
export const allows = (viewer: Viewer, rule: PanelRule, panel: PanelName = "company") => canPanelAccess(viewer, rule, panel);

/** Leave policies for employees (1) or site supervisors (2), as the old form's dropdown read them. */
export async function loadLeavePolicyChoices(kind: "employee" | "supervisor"): Promise<Choice[]> {
  const result = await pageApi<unknown>("/company-leave-policy/company-get-leave-policies", {
    query: { ...DROPDOWN, usableFor: kind === "employee" ? 1 : 2 },
  });
  return result.ok ? toPolicyChoices(result.data) : [];
}

/** GET /gaurd/:id/leave-balances. */
export async function loadLeaveBalances(id: string): Promise<Loaded<LeaveBalances>> {
  const result = await pageApi<unknown>(`/gaurd/${id}/leave-balances`);
  return result.ok ? { ok: true, value: toLeaveBalances(result.data) } : { ok: false, error: result.error };
}
