/**
 * Deliveries (inventory-company-ops §4.2): a parcel at a site. Site management asks guards to watch
 * for an expected parcel, or a guard reports a walk-in; only site management approves and closes.
 * The company reads and keeps the list of delivery kinds. Pure.
 */
import { z } from "zod";

import { cleanSearch, firstParam, isObjectId, readLimit, readPage } from "@/lib/companies/list";
import { isoDay } from "@/lib/companies/dates";
import type { MessageKey } from "@/i18n/types";
import { arr, idOf, instant, num as readNum, obj, str } from "@/lib/time/read";

import { HHMM, localText, person, toFiles, type OpsFile, type Ref } from "./common";

const num = (value: unknown): number => readNum(value) ?? -1;

export const DELIVERY_STATUSES = { waitingGuard: 1, expected: 2, received: 3, approved: 4, closed: 5 } as const;
export type DeliveryStatus = keyof typeof DELIVERY_STATUSES;
const statusOf = (value: unknown): DeliveryStatus => (Object.keys(DELIVERY_STATUSES) as DeliveryStatus[]).find((key) => DELIVERY_STATUSES[key] === num(value)) ?? "waitingGuard";

export type DeliveryActivity = { action: string; by: string; comment: string; files: OpsFile[]; at: string };

export type Delivery = {
  id: string;
  origin: "walkIn" | "expected";
  status: DeliveryStatus;
  kind: string;
  comment: string;
  expectedAt: string;
  site: Ref | null;
  employee: Ref | null;
  createdAt: string;
  closedAt: string;
  files: OpsFile[];
  activities: DeliveryActivity[];
};

export function toDelivery(value: unknown, imageBase: string, lang: string): Delivery {
  const row = obj(value);
  return {
    id: idOf(row),
    origin: num(row.origin) === 1 ? "walkIn" : "expected",
    status: statusOf(row.status),
    kind: localText(obj(row.deliveryType).title, lang),
    comment: str(row.comment),
    expectedAt: instant(row.expectedAt),
    site: person(row.siteManagementId),
    employee: person(row.guardId),
    createdAt: instant(row.createdAt),
    closedAt: instant(row.closedAt),
    files: toFiles(row.documents, imageBase),
    activities: arr(row.activities).map((entry) => {
      const activity = obj(entry);
      return { action: str(activity.action), by: str(obj(activity.actorId).name), comment: str(activity.comment), files: toFiles(activity.documents, imageBase), at: instant(activity.createdAt) };
    }),
  };
}

/** Site management's next step: approve a received parcel, close a received or approved one. */
export const nextStep = (row: Delivery): "approve" | "close" | null => (row.status === "received" ? "approve" : row.status === "approved" ? "close" : null);
export const canClose = (row: Delivery) => row.status === "received" || row.status === "approved";

export type DeliveryFilters = { page: number; limit: number; search: string; status: "" | DeliveryStatus; kind: string; site: string; from: string; to: string };

export function readDeliveryFilters(params: Record<string, string | string[] | undefined>): DeliveryFilters {
  const pick = (name: string) => String(firstParam(params[name]) ?? "");
  const status = pick("status");
  return {
    page: readPage(pick("page")),
    limit: readLimit(pick("limit")),
    search: cleanSearch(pick("search")),
    status: status in DELIVERY_STATUSES ? (status as DeliveryStatus) : "",
    kind: isObjectId(pick("kind")) ? pick("kind") : "",
    site: isObjectId(pick("site")) ? pick("site") : "",
    from: isoDay(pick("from")),
    to: isoDay(pick("to")),
  };
}

export const deliveryQuery = (filters: DeliveryFilters, panel: "company" | "site") => ({
  page: filters.page,
  limit: filters.limit,
  // The server escapes this one itself; escaping twice would search for backslashes.
  search: filters.search || undefined,
  status: filters.status ? DELIVERY_STATUSES[filters.status] : undefined,
  deliveryType: filters.kind || undefined,
  siteManagementId: panel === "company" && filters.site ? filters.site : undefined,
  fromDate: filters.from || undefined,
  toDate: filters.to || undefined,
});

export const COMMENT_MAX = 2000;
const text = z.string().optional().default("");
const issue = (ctx: z.RefinementCtx, path: string, message: MessageKey) => ctx.addIssue({ code: "custom", path: [path], message });

/** Site management asks for an expected parcel: kind, when (future, company zone), comment, 1–5 files. */
export const deliverySchema = (now: { day: string; time: string }) =>
  z
    // `fileCount` is the form's count of uploaded files (the server checks the files themselves).
    .object({ kind: text, date: text, time: text, comment: text, fileCount: text })
    .superRefine((value, ctx) => {
      if (!/^[a-f0-9]{24}$/i.test(value.kind)) issue(ctx, "kind", "ops.deliveries.errors.kind");
      if (!isoDay(value.date)) issue(ctx, "date", "ops.deliveries.errors.date");
      else if (!HHMM.test(value.time)) issue(ctx, "time", "ops.deliveries.errors.time");
      else if (value.date < now.day || (value.date === now.day && value.time <= now.time)) issue(ctx, "time", "ops.deliveries.errors.past");
      const comment = value.comment.trim();
      if (!comment) issue(ctx, "comment", "ops.deliveries.errors.comment");
      else if (comment.length > COMMENT_MAX) issue(ctx, "comment", "ops.deliveries.errors.commentLength");
      if (value.fileCount === "0") issue(ctx, "files", "ops.deliveries.errors.files");
    });

export const handleSchema = (step: "approve" | "close") =>
  z
    .object({ comment: text })
    .superRefine((value, ctx) => {
      const comment = value.comment.trim();
      if (step === "approve" && !comment) issue(ctx, "comment", "ops.deliveries.errors.handling");
      if (comment.length > COMMENT_MAX) issue(ctx, "comment", "ops.deliveries.errors.commentLength");
    });

/* Delivery kinds (company) */

export const LANGS = ["en", "ar", "hi", "ur"] as const;
export type KindTitle = Record<(typeof LANGS)[number], string>;
export type DeliveryKind = { id: string; title: KindTitle; active: boolean };

export function toKind(value: unknown): DeliveryKind {
  const row = obj(value);
  const title = obj(row.title);
  return { id: idOf(row), title: { en: str(title.en), ar: str(title.ar), hi: str(title.hi), ur: str(title.ur) }, active: num(row.isActive) !== 2 };
}

const KIND_NAME = /^(?=.*\p{L})[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u;

/** Names in English, Arabic, Hindi and Urdu, each 2–50, starting with a letter or digit and holding a letter. */
export const kindSchema = z
  .object({ en: text, ar: text, hi: text, ur: text })
  .superRefine((value, ctx) => {
    for (const lang of LANGS) {
      const name = value[lang].trim();
      if (!name) issue(ctx, lang, "ops.deliveries.errors.kindName");
      else if (name.length < 2 || name.length > 50) issue(ctx, lang, "ops.deliveries.errors.kindLength");
      else if (!KIND_NAME.test(name)) issue(ctx, lang, "ops.deliveries.errors.kindChars");
    }
  });

export type KindFilters = { page: number; limit: number; search: string; state: "" | "active" | "off" };

export function readKindFilters(params: Record<string, string | string[] | undefined>): KindFilters {
  const pick = (name: string) => String(firstParam(params[name]) ?? "");
  const state = pick("state");
  return { page: readPage(pick("page")), limit: readLimit(pick("limit")), search: cleanSearch(pick("search")), state: state === "active" || state === "off" ? state : "" };
}

export const kindQuery = (filters: KindFilters) => ({
  page: filters.page,
  limit: filters.limit,
  search: filters.search || undefined,
  isActive: filters.state === "active" ? 1 : filters.state === "off" ? 2 : undefined,
});
