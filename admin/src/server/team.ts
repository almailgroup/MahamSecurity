import "server-only";

import { cache } from "react";

import { readMeta, searchPattern, type PageMeta } from "@/lib/team/list-params";
import { summarizeRole, toPermissionGroups, toRoleDetail, toRoleRows, type PermissionGroup, type RoleDetail, type RoleRow, type RoleSummary } from "@/lib/team/roles";
import { subAdminStatusFilters, toSubAdminRows, type SubAdminRow, type SubAdminStatusFilter } from "@/lib/team/sub-admins";

import { pageApi } from "./api/client";

/*
 * Page loaders for sub admins and roles (Server Components only). Every call goes through
 * `pageApi`, so a session that ended sends the person to sign-in. A failed call gives `null`; the
 * page then shows "could not be loaded" with Try again.
 */

export type Paged<T> = { rows: T[]; meta: PageMeta };

/** GET /role/get-sub-admin: one page of the list, newest first. */
export async function loadSubAdminPage(params: {
  page: number;
  limit: number;
  search: string;
  status: SubAdminStatusFilter | "";
}): Promise<Paged<SubAdminRow> | null> {
  const result = await pageApi<unknown>("/role/get-sub-admin", {
    query: {
      page: params.page,
      limit: params.limit,
      search: params.search ? searchPattern(params.search) : undefined,
      isActive: params.status ? subAdminStatusFilters[params.status] : undefined,
    },
  });
  if (!result.ok) return null;
  const rows = toSubAdminRows(result.data);
  return { rows, meta: readMeta(result.meta, params, rows.length) };
}

const ALL_PAGE = 100;
const ALL_PAGES_MAX = 50;

/**
 * Every sub admin, in pages of 100. The backend has no "one sub admin" endpoint, so the details
 * and edit pages find the person here; the roles page counts people per role with it.
 */
export const loadAllSubAdmins = cache(async (): Promise<SubAdminRow[] | null> => {
  const all: SubAdminRow[] = [];
  for (let page = 1; page <= ALL_PAGES_MAX; page += 1) {
    const result = await pageApi<unknown>("/role/get-sub-admin", { query: { page, limit: ALL_PAGE } });
    if (!result.ok) return null;
    const rows = toSubAdminRows(result.data);
    all.push(...rows);
    const meta = readMeta(result.meta, { page, limit: ALL_PAGE }, rows.length);
    if (rows.length < ALL_PAGE || all.length >= meta.total) break;
  }
  return all;
});

/** The sub admin with this id: `undefined` when the list could not be read, `null` when not found. */
export async function findSubAdmin(id: string): Promise<SubAdminRow | null | undefined> {
  const all = await loadAllSubAdmins();
  if (!all) return undefined;
  return all.find((row) => row.id === id) ?? null;
}

/** GET /permission/list: the admin permission catalogue, grouped (`isPermission=true` as the old panel sent it). */
export const loadPermissionGroups = cache(async (): Promise<PermissionGroup[] | null> => {
  const result = await pageApi<unknown>("/permission/list", { query: { isPermission: "true" } });
  if (!result.ok) return null;
  return toPermissionGroups(result.data);
});

/**
 * GET /role/list without paging: every role, newest first. `isPermission=true` exactly as the old
 * panel's sub admin form sent it, so a sub admin who may add people can pick a role without
 * being allowed to manage roles.
 */
export const loadAllRoles = cache(async (): Promise<RoleRow[] | null> => {
  const result = await pageApi<unknown>("/role/list", { query: { isPermission: "true" } });
  if (!result.ok) return null;
  return toRoleRows(result.data);
});

/** GET /role/list with paging, search and status (1 on, 2 off). */
export async function loadRolePage(params: {
  page: number;
  limit: number;
  search: string;
  status: number | undefined;
}): Promise<Paged<RoleRow> | null> {
  const result = await pageApi<unknown>("/role/list", {
    query: {
      page: params.page,
      limit: params.limit,
      search: params.search ? searchPattern(params.search) : undefined,
      status: params.status,
    },
  });
  if (!result.ok) return null;
  const rows = toRoleRows(result.data);
  return { rows, meta: readMeta(result.meta, params, rows.length) };
}

/** GET /role/details?id=: `undefined` when it could not be read, `null` when the role does not exist. */
export const loadRoleDetail = cache(async (id: string): Promise<RoleDetail | null | undefined> => {
  const result = await pageApi<unknown>("/role/details", { query: { id } });
  if (!result.ok) return undefined;
  return toRoleDetail(result.data);
});

const SUMMARIES_MAX = 60;

/** What each role allows, in words-ready form (a role that could not be read gives null). */
export async function loadRoleSummaries(
  ids: string[],
  groups: PermissionGroup[] | null,
): Promise<Record<string, RoleSummary | null>> {
  const unique = [...new Set(ids)].slice(0, SUMMARIES_MAX);
  const details = await Promise.all(unique.map((id) => loadRoleDetail(id)));
  const summaries: Record<string, RoleSummary | null> = {};
  unique.forEach((id, index) => {
    const detail = details[index];
    summaries[id] = detail ? summarizeRole(detail.permissionKeys, groups ?? []) : null;
  });
  return summaries;
}

/** How many sub admins have each role (only when the list of sub admins can be read). */
export function countByRole(people: SubAdminRow[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const person of people) {
    if (person.roleId) counts[person.roleId] = (counts[person.roleId] ?? 0) + 1;
  }
  return counts;
}
