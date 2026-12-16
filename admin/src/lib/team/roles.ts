import { z } from "zod";

import type { MessageKey } from "@/i18n/types";

/*
 * Roles and the permission catalogue (inventory §6.2, §6.3). The backend:
 * - GET /permission/list → `{ [moduleName]: [{ _id, permissionName, showName, moduleName }] }`, names in
 *   the `lang` header's language, database order;
 * - GET /role/list → `[{ _id, roleName, status }]` (status 1 on, 2 off) with paging `meta`;
 * - GET /role/details?id= → `{ hasSubAdmin, allPermission: { _id, roleName, status, permissions: [{ _id, permissionName }] } }`
 *   (`allPermission` is `[]` when the role does not exist);
 * - POST /role/add { roleName, permissionIds } · PUT /role/edit { roleId, roleName, permissionIds }.
 */

export type Permission = {
  id: string;
  /** The key the server checks, e.g. `company_list`. */
  key: string;
  /** Plain name in the page language (`showName`), or a readable form of the key. */
  name: string;
};

export type PermissionGroup = { module: string; items: Permission[] };

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const id = (value: unknown) => (typeof value === "string" ? value : value == null ? "" : String(value));

/** `admin_role_list` → "Admin role list" (only when the server has no name for it). */
export function readableKey(key: string): string {
  const words = key.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : key;
}

/** Old portal: modules "Guard" and "Guard Type" are shown as "Employee" and "Employee Type" (in Arabic too). */
const moduleRenames: Record<string, string> = {
  Guard: "Employee",
  "Guard Type": "Employee Type",
  الحراس: "الموظفون",
  "أنواع الحراس": "أنواع الموظفين",
};

/**
 * The old portal moved two permissions next to the things they act on (it matched the visible
 * label text in four languages; this matches the keys, which do not change with the language).
 */
const moveNextTo: Record<string, readonly string[]> = {
  company_changes_password: ["company_list"],
  subadmin_changes_password: ["sub_admin_list", "admin_role_list"],
};

/** The catalogue as groups, in the server's order, with every permission once. */
export function toPermissionGroups(data: unknown): PermissionGroup[] {
  if (typeof data !== "object" || data === null || Array.isArray(data)) return [];
  const groups: PermissionGroup[] = [];
  const seen = new Set<string>();
  for (const [moduleKey, list] of Object.entries(data as Record<string, unknown>)) {
    if (!Array.isArray(list)) continue;
    const items: Permission[] = [];
    for (const raw of list) {
      if (typeof raw !== "object" || raw === null) continue;
      const row = raw as Record<string, unknown>;
      const permissionId = id(row._id);
      const key = text(row.permissionName);
      if (!permissionId || !key || seen.has(permissionId)) continue;
      seen.add(permissionId);
      items.push({ id: permissionId, key, name: text(row.showName) || readableKey(key) });
    }
    if (items.length === 0) continue;
    const name = text(moduleKey);
    const moduleName = moduleRenames[name] ?? (name && name !== "undefined" && name !== "null" ? name : "");
    const existing = groups.find((group) => group.module === moduleName);
    if (existing) existing.items.push(...items);
    else groups.push({ module: moduleName, items });
  }

  for (const [key, anchors] of Object.entries(moveNextTo)) {
    const from = groups.find((group) => group.items.some((item) => item.key === key));
    const to = anchors
      .map((anchor) => groups.find((group) => group.items.some((item) => item.key === anchor)))
      .find(Boolean);
    if (!from || !to || from === to) continue;
    const moving = from.items.filter((item) => item.key === key);
    from.items = from.items.filter((item) => item.key !== key);
    to.items.push(...moving);
  }
  return groups.filter((group) => group.items.length > 0);
}

export const allPermissionIds = (groups: PermissionGroup[]) => groups.flatMap((group) => group.items.map((item) => item.id));

/** Groups and permissions whose name, key or module contains the words searched for. */
export function filterGroups(groups: PermissionGroup[], query: string): PermissionGroup[] {
  const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return groups;
  const matches = (haystack: string) => words.every((word) => haystack.includes(word));
  return groups
    .map((group) => {
      const moduleText = group.module.toLocaleLowerCase();
      if (matches(moduleText)) return group;
      return {
        ...group,
        items: group.items.filter((item) =>
          matches(`${moduleText} ${item.name.toLocaleLowerCase()} ${item.key.toLocaleLowerCase()} ${readableKey(item.key).toLocaleLowerCase()}`),
        ),
      };
    })
    .filter((group) => group.items.length > 0);
}

/** A permission that only lets people look (a list or a view), not change anything. */
export function isLookOnlyKey(key: string): boolean {
  const lower = key.toLowerCase();
  if (/(^|_)(add|create|update|edit|delete|changes?|password|approve|reject|send|manage)(_|$)/.test(lower)) return false;
  return /(_list|_view|_dashboard|^admin_dashboard)$/.test(lower);
}

/** What a role allows, ready to be put into words by the page. */
export type RoleSummary =
  | { kind: "none" }
  | { kind: "full" }
  | { kind: "areas"; manage: string[]; see: string[] }
  /** The catalogue could not be read: only the number is known. */
  | { kind: "count"; count: number };

/**
 * "Can manage Companies and Packages; can see Support tickets": per module, "see" when every chosen
 * permission only looks, otherwise "manage". Modules keep the catalogue's order.
 */
export function summarizeRole(permissionKeys: readonly string[], groups: PermissionGroup[]): RoleSummary {
  const chosen = new Set(permissionKeys);
  if (chosen.size === 0) return { kind: "none" };
  if (groups.length === 0) return { kind: "count", count: chosen.size };
  const all = groups.flatMap((group) => group.items);
  if (all.length > 0 && all.every((item) => chosen.has(item.key))) return { kind: "full" };
  const manage: string[] = [];
  const see: string[] = [];
  for (const group of groups) {
    const picked = group.items.filter((item) => chosen.has(item.key));
    if (picked.length === 0) continue;
    const label = group.module || picked[0]!.name;
    if (picked.every((item) => isLookOnlyKey(item.key))) see.push(label);
    else manage.push(label);
  }
  if (manage.length === 0 && see.length === 0) return { kind: "count", count: chosen.size };
  return { kind: "areas", manage, see };
}

/* ---------------------------------------------------------------------------------------------- */
/* Rows from the backend                                                                         */
/* ---------------------------------------------------------------------------------------------- */

export type RoleRow = { id: string; name: string; active: boolean };

export function toRoleRows(data: unknown): RoleRow[] {
  if (!Array.isArray(data)) return [];
  return data
    .filter((row): row is Record<string, unknown> => typeof row === "object" && row !== null)
    .map((row) => ({ id: id(row._id), name: text(row.roleName), active: Number(row.status) !== 2 }))
    .filter((row) => row.id);
}

export type RoleDetail = RoleRow & {
  permissionIds: string[];
  permissionKeys: string[];
};

/** GET /role/details → the role, or null when it does not exist. */
export function toRoleDetail(data: unknown): RoleDetail | null {
  const record = (typeof data === "object" && data !== null ? data : {}) as Record<string, unknown>;
  const role = record.allPermission;
  if (typeof role !== "object" || role === null || Array.isArray(role)) return null;
  const row = role as Record<string, unknown>;
  const roleId = id(row._id);
  if (!roleId) return null;
  const permissions = Array.isArray(row.permissions) ? row.permissions : [];
  const valid = permissions.filter((entry): entry is Record<string, unknown> => typeof entry === "object" && entry !== null);
  return {
    id: roleId,
    name: text(row.roleName),
    active: Number(row.status) !== 2,
    permissionIds: valid.map((entry) => id(entry._id)).filter(Boolean),
    permissionKeys: valid.map((entry) => text(entry.permissionName)).filter(Boolean),
  };
}

/* ---------------------------------------------------------------------------------------------- */
/* The role form                                                                                 */
/* ---------------------------------------------------------------------------------------------- */

/** The server accepts letters of any language, marks, digits and spaces (createRoleValidator). */
export const ROLE_NAME_PATTERN = /^[\p{L}\p{M}0-9\s]+$/u;
/** The server sets no maximum; the old portal allowed 100. */
export const ROLE_NAME_MAX = 100;

const message = (key: MessageKey) => ({ error: key });

/** Ids travel in one hidden field, separated by commas. */
export const splitIds = (value: string) =>
  value
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => /^[a-f0-9]{24}$/i.test(entry));

export const roleFormSchema = z.object({
  roleName: z
    .string()
    .trim()
    .min(1, message("roles.errors.nameRequired"))
    .max(ROLE_NAME_MAX, message("roles.errors.nameLong"))
    .regex(ROLE_NAME_PATTERN, message("roles.errors.nameCharacters")),
  permissionIds: z
    .string()
    .refine((value) => splitIds(value).length > 0, message("roles.errors.permissionsRequired")),
});

export type RoleFormValues = z.infer<typeof roleFormSchema>;
