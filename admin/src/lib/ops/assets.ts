/**
 * Assets (inventory-company-ops §4.3): company equipment and who holds it. The company gives an
 * asset to a site (its supervisor) or straight to an employee there, and takes it back. Pure.
 */
import { z } from "zod";

import { cleanSearch, firstParam, isObjectId, readLimit, readPage } from "@/lib/companies/list";
import type { MessageKey } from "@/i18n/types";
import { arr, idOf, instant, num as readNum, obj, str } from "@/lib/time/read";

import { toFiles, type OpsFile } from "./common";

const num = (value: unknown): number => readNum(value) ?? -1;

export const ASSET_STATUSES = { available: 1, withSite: 3, withEmployee: 4 } as const;
export type AssetStatus = keyof typeof ASSET_STATUSES;
export const CONDITIONS = { good: 1, fair: 2, damaged: 3, lost: 4 } as const;
export type Condition = keyof typeof CONDITIONS;
/** AssetAssignmentLevel: company → site supervisor 1, site → employee 2. */
export const LEVELS = { site: 1, employee: 2 } as const;
export type GiveTarget = keyof typeof LEVELS;

const keyOf = <T extends Record<string, number>>(map: T, value: unknown, fallback: keyof T): keyof T =>
  (Object.keys(map) as (keyof T)[]).find((key) => map[key] === num(value)) ?? fallback;

export type AssetHistory = { id: string; action: string; by: string; from: string; to: string; notes: string; at: string };

export type Asset = {
  id: string;
  name: string;
  serial: string;
  categoryId: string;
  category: string;
  status: AssetStatus;
  condition: Condition;
  active: boolean;
  description: string;
  supervisor: string;
  employee: string;
  employeeId: string;
  sites: string;
  siteIds: string[];
  addedBy: string;
  createdAt: string;
  photos: OpsFile[];
  /** The holder's line can be returned (an active or partly returned hand-over). */
  returnable: boolean;
  history: AssetHistory[];
};

const RETURNABLE_BATCH = [2, 3];

export function toAsset(value: unknown, imageBase: string): Asset {
  const row = obj(value);
  const status = keyOf(ASSET_STATUSES, row.status, "available") as AssetStatus;
  const assignment = obj(row.activeAssignment);
  const batch = RETURNABLE_BATCH.includes(num(assignment.batchStatus)) && Boolean(str(assignment.batchId));
  const level = num(assignment.level);
  const siteIds = arr(row.currentSiteIds).map((entry) => idOf(entry)).filter(Boolean);
  const returnable =
    status === "withSite" ? (batch ? level === LEVELS.site : siteIds.length > 0) : status === "withEmployee" ? batch && level === LEVELS.employee : false;
  const name = (entry: Record<string, unknown>, ...keys: string[]) => keys.map((key) => str(entry[key])).find(Boolean) ?? "";
  return {
    id: idOf(row),
    name: str(row.name),
    serial: str(row.serialNumber),
    categoryId: idOf(row.category),
    category: str(row.categoryName) || str(obj(row.category).title),
    status,
    condition: keyOf(CONDITIONS, row.condition, "good") as Condition,
    active: num(row.isActive) !== 2 && num(row.isActive) !== 0,
    description: str(row.description),
    supervisor: str(row.currentSupervisorName),
    employee: str(row.currentGuardName),
    employeeId: idOf(row.currentGuardId),
    sites: str(row.currentSiteName),
    siteIds,
    addedBy: str(row.addedByName),
    createdAt: instant(row.createdAt),
    photos: toFiles(row.photos, imageBase),
    returnable,
    history: arr(row.history).map((entry) => {
      const item = obj(entry);
      return {
        id: idOf(item),
        action: str(item.action),
        by: str(item.actorName),
        from: name(item, "fromGuardName", "fromSupervisorName", "fromSiteName"),
        to: name(item, "toGuardName", "toSupervisorName", "toSiteName"),
        notes: str(item.notes),
        at: instant(item.createdAt),
      };
    }),
  };
}

/** Who has it now, in plain words. */
export const holderOf = (asset: Asset) =>
  asset.status === "withEmployee" ? asset.employee : asset.status === "withSite" ? [asset.sites, asset.supervisor].filter(Boolean).join(" · ") : "";

/** The old portal's company buttons (AssetActionButtons): what can be done with an asset now. */
export const canGive = (asset: Asset) => asset.active && asset.status === "available";
export const canTakeBack = (asset: Asset) => asset.returnable;
export const canGiveOn = (asset: Asset) => asset.active && asset.status !== "available";
export const canRemove = (asset: Asset) => asset.status === "available";
/** Only an available asset can be switched on or off. */
export const canSwitch = (asset: Asset) => asset.status === "available";

export type AssetFilters = { page: number; limit: number; search: string; status: "" | AssetStatus; condition: "" | Condition; category: string; site: string; state: "" | "active" | "off" };

export function readAssetFilters(params: Record<string, string | string[] | undefined>): AssetFilters {
  const pick = (name: string) => String(firstParam(params[name]) ?? "");
  const status = pick("status");
  const condition = pick("condition");
  const state = pick("state");
  return {
    page: readPage(pick("page")),
    limit: readLimit(pick("limit")),
    search: cleanSearch(pick("search")),
    status: status in ASSET_STATUSES ? (status as AssetStatus) : "",
    condition: condition in CONDITIONS ? (condition as Condition) : "",
    category: isObjectId(pick("category")) ? pick("category") : "",
    site: isObjectId(pick("site")) ? pick("site") : "",
    state: state === "active" || state === "off" ? state : "",
  };
}

export const assetQuery = (filters: AssetFilters, panel: "company" | "site") => ({
  page: filters.page,
  limit: filters.limit,
  // The server escapes the asset search itself.
  search: filters.search || undefined,
  status: filters.status ? ASSET_STATUSES[filters.status] : undefined,
  condition: filters.condition ? CONDITIONS[filters.condition] : undefined,
  category: filters.category || undefined,
  siteId: panel === "company" && filters.site ? filters.site : undefined,
  isActive: filters.state === "active" ? 1 : filters.state === "off" ? 2 : undefined,
});

/* Form limits (assetValidator: the client and server agree) */

export const NAME_MAX = 50;
export const SERIAL_MAX = 50;
export const DESCRIPTION_MAX = 255;
export const NOTES_MAX = 255;
const NAME = /^[\p{L}\p{N} ._-]+$/u;
const SERIAL = /^[\p{L}\p{N}._\-/]+$/u;

const text = z.string().optional().default("");
const issue = (ctx: z.RefinementCtx, path: string, message: MessageKey) => ctx.addIssue({ code: "custom", path: [path], message });

export const assetSchema = z
  .object({ name: text, serial: text, category: text, condition: text, description: text })
  .superRefine((value, ctx) => {
    const name = value.name.trim();
    if (!name) issue(ctx, "name", "ops.assets.errors.name");
    else if (name.length < 2 || name.length > NAME_MAX) issue(ctx, "name", "ops.assets.errors.nameLength");
    else if (!NAME.test(name)) issue(ctx, "name", "ops.assets.errors.nameChars");
    const serial = value.serial.trim();
    if (!serial) issue(ctx, "serial", "ops.assets.errors.serial");
    else if (serial.length < 2 || serial.length > SERIAL_MAX) issue(ctx, "serial", "ops.assets.errors.serialLength");
    else if (!SERIAL.test(serial)) issue(ctx, "serial", "ops.assets.errors.serialChars");
    if (!/^[a-f0-9]{24}$/i.test(value.category)) issue(ctx, "category", "ops.assets.errors.category");
    if (!(value.condition in CONDITIONS)) issue(ctx, "condition", "ops.assets.errors.condition");
    if (value.description.trim().length > DESCRIPTION_MAX) issue(ctx, "description", "ops.assets.errors.description");
  });

export const giveSchema = z
  .object({ target: text, site: text, person: text, notes: text })
  .superRefine((value, ctx) => {
    if (value.target !== "site" && value.target !== "employee") issue(ctx, "target", "ops.assets.errors.target");
    if (!/^[a-f0-9]{24}$/i.test(value.site)) issue(ctx, "site", "ops.assets.errors.site");
    if (!/^[a-f0-9]{24}$/i.test(value.person)) issue(ctx, "person", value.target === "employee" ? "ops.assets.errors.employee" : "ops.assets.errors.supervisor");
    if (value.notes.trim().length > NOTES_MAX) issue(ctx, "notes", "ops.assets.errors.notes");
  });

export const notesSchema = z.object({ notes: text }).superRefine((value, ctx) => {
  if (value.notes.trim().length > NOTES_MAX) issue(ctx, "notes", "ops.assets.errors.notes");
});

/* Categories */

export type AssetCategory = { id: string; title: string; active: boolean };
export const toCategory = (value: unknown): AssetCategory => {
  const row = obj(value);
  return { id: idOf(row), title: str(row.title), active: num(row.isActive) !== 2 };
};

const CATEGORY = /^[\p{L}\p{N} .\-_]+$/u;
export const categorySchema = z.object({ title: text }).superRefine((value, ctx) => {
  const title = value.title.trim();
  if (!title) issue(ctx, "title", "ops.assets.errors.categoryName");
  else if (title.length < 2 || title.length > 50) issue(ctx, "title", "ops.assets.errors.categoryLength");
  else if (!CATEGORY.test(title)) issue(ctx, "title", "ops.assets.errors.categoryChars");
});

export type CategoryFilters = { page: number; limit: number; search: string; state: "" | "active" | "off" };
export function readCategoryFilters(params: Record<string, string | string[] | undefined>): CategoryFilters {
  const pick = (name: string) => String(firstParam(params[name]) ?? "");
  const state = pick("state");
  return { page: readPage(pick("page")), limit: readLimit(pick("limit")), search: cleanSearch(pick("search")), state: state === "active" || state === "off" ? state : "" };
}
