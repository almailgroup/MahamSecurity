/**
 * Complaints (inventory-company-ops §5.1): an employee, a site supervisor or site management raises
 * a problem; the company owner approves it and gives it to someone; that person replies and sets
 * the status. The server decides who may approve, reassign or reply (canApprove, canReassign,
 * canReply on each row); the forms use the server's limits, which are stricter than the old
 * portal's (subject 2–50 letters, digits and spaces; description 5–255; reply 2–255). Pure.
 */
import { z } from "zod";

import { cleanSearch, firstParam, isObjectId, readLimit, readPage } from "@/lib/companies/list";
import { isoDay } from "@/lib/companies/dates";
import { searchPattern } from "@/lib/team/list-params";
import type { MessageKey } from "@/i18n/types";
import { arr, idOf, instant, num as readNum, obj, str } from "@/lib/time/read";

import { OBJECT_ID, person, toFiles, type OpsFile, type Ref } from "./common";

const num = (value: unknown): number => readNum(value) ?? -1;

export const COMPLAINT_STATUSES = { pending: 0, inProgress: 1, resolved: 2, closed: 3 } as const;
export type ComplaintStatus = keyof typeof COMPLAINT_STATUSES;
export const REVIEW = { pending: 0, approved: 1, escalated: 2 } as const;
export type Review = keyof typeof REVIEW;
export const COMPLAINT_PRIORITIES = { low: 1, medium: 2, high: 3, urgent: 4 } as const;
export type ComplaintPriority = keyof typeof COMPLAINT_PRIORITIES;
/** Who filed it (complainType). */
export const FILED = { employee: 1, site: 2, supervisor: 3 } as const;
export type Filed = keyof typeof FILED;
/** Who it is given to (assignType): a company role, a site supervisor or site management. */
export const ASSIGN = { role: 4, supervisor: 8, site: 6 } as const;
export type AssignTo = keyof typeof ASSIGN;

const keyOf = <T extends Record<string, number>>(map: T, value: unknown, fallback: keyof T): keyof T =>
  (Object.keys(map) as (keyof T)[]).find((key) => map[key] === num(value)) ?? fallback;

export type ComplaintEvent = { action: string; by: string; to: string; from: ComplaintStatus | null; status: ComplaintStatus | null; reply: string; notes: string; at: string };

export type Complaint = {
  id: string;
  number: string;
  subject: string;
  description: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  review: Review;
  filed: Filed;
  filer: Ref | null;
  filerType: number;
  assignType: AssignTo | null;
  role: string;
  users: string[];
  siteName: string;
  supervisorName: string;
  notes: string;
  reply: string;
  createdAt: string;
  files: OpsFile[];
  replyFiles: OpsFile[];
  canApprove: boolean;
  canReply: boolean;
  canReassign: boolean;
  viewOnly: boolean;
  history: ComplaintEvent[];
};

const statusOrNull = (value: unknown): ComplaintStatus | null => {
  if (value === null || value === undefined || value === "") return null;
  return keyOf(COMPLAINT_STATUSES, value, "pending") as ComplaintStatus;
};

/** One row of GET /complain/get-complain, or get-complain-one-details. */
export function toComplaint(value: unknown, imageBase: string): Complaint {
  const row = obj(value);
  const user = obj(row.user ?? row.userId);
  const assignType = num(row.assignType);
  return {
    id: idOf(row),
    number: str(row.complainNumber),
    subject: str(row.subject),
    description: str(row.description),
    priority: keyOf(COMPLAINT_PRIORITIES, row.priority, "medium") as ComplaintPriority,
    status: keyOf(COMPLAINT_STATUSES, row.status, "pending") as ComplaintStatus,
    review: keyOf(REVIEW, row.reviewStatus ?? 0, "pending") as Review,
    filed: keyOf(FILED, row.complainType, "employee") as Filed,
    filer: person(user),
    filerType: num(user.userType),
    assignType: assignType === 4 ? "role" : assignType === 8 ? "supervisor" : assignType === 6 ? "site" : null,
    role: str(obj(row.assignToRoleData).roleName),
    users: arr(row.assignToUsersData).map((entry) => str(obj(entry).name)).filter(Boolean),
    siteName: str(obj(row.assignToSiteManagementData).name),
    supervisorName: str(obj(row.assignToSiteSupervisorData).name),
    notes: str(row.assignmentNotes),
    reply: str(row.reply),
    createdAt: instant(row.createdAt),
    files: toFiles(row.documents, imageBase),
    replyFiles: toFiles(row.replyDocuments, imageBase),
    canApprove: row.canApprove === true,
    canReply: row.canReply === true,
    canReassign: row.canReassign === true,
    viewOnly: row.companyViewOnly === true,
    history: arr(row.history).map((entry) => {
      const event = obj(entry);
      return {
        action: str(event.action),
        by: str(obj(event.actionBy).name),
        to: str(obj(event.actionAssign).name),
        from: statusOrNull(event.fromStatus),
        status: statusOrNull(event.toStatus),
        reply: str(event.reply),
        notes: str(event.assignmentNotes),
        at: instant(event.createdAt),
      };
    }),
  };
}

/** Who has it now, in plain words ("Waiting for the owner", "Night desk: Haya", "Sharq Pearl Residence"). */
export function holderOf(row: Complaint): { kind: "owner" | "role" | "site" | "supervisor" | "none"; name: string } {
  if (row.review === "pending") return { kind: "owner", name: "" };
  if (row.assignType === "role") return { kind: "role", name: [row.role, row.users.join(", ")].filter(Boolean).join(": ") };
  if (row.assignType === "site") return { kind: "site", name: row.siteName };
  if (row.assignType === "supervisor") return { kind: "supervisor", name: row.supervisorName };
  return { kind: "none", name: "" };
}

/** Who a complaint may be given to, by who filed it (the server's matrix). */
export const assignChoices = (filed: Filed): AssignTo[] => (filed === "employee" ? ["role", "supervisor", "site"] : filed === "supervisor" ? ["role", "site"] : ["role"]);

/** Site management changes or deletes its own complaint while the owner has not reviewed it. */
export const canChangeOwn = (row: Complaint, me: { id: string }) => row.review === "pending" && row.filer?.id === me.id;

/* ---------------------------------------------------------------------------------------------- */
/* Filters                                                                                        */
/* ---------------------------------------------------------------------------------------------- */

/** Site panel: its own complaints, or those of its employees / supervisors given to it. */
export const SITE_SCOPES = ["own", "employee", "supervisor"] as const;
export type SiteScope = (typeof SITE_SCOPES)[number];

export type ComplaintFilters = {
  page: number;
  limit: number;
  filed: "" | Filed;
  scope: SiteScope;
  search: string;
  status: "" | ComplaintStatus;
  review: "" | Review;
  priority: "" | ComplaintPriority;
  site: string;
  from: string;
  to: string;
};

type Params = Record<string, string | string[] | undefined>;

export function readComplaintFilters(params: Params): ComplaintFilters {
  const pick = (name: string) => String(firstParam(params[name]) ?? "");
  const filed = pick("filed");
  const scope = pick("scope");
  const status = pick("status");
  const review = pick("review");
  const priority = pick("priority");
  return {
    page: readPage(pick("page")),
    limit: readLimit(pick("limit")),
    filed: filed in FILED ? (filed as Filed) : "",
    scope: (SITE_SCOPES as readonly string[]).includes(scope) ? (scope as SiteScope) : "own",
    search: cleanSearch(pick("search")),
    status: status in COMPLAINT_STATUSES ? (status as ComplaintStatus) : "",
    review: review in REVIEW ? (review as Review) : "",
    priority: priority in COMPLAINT_PRIORITIES ? (priority as ComplaintPriority) : "",
    site: isObjectId(pick("site")) ? pick("site") : "",
    from: isoDay(pick("from")),
    to: isoDay(pick("to")),
  };
}

export function complaintQuery(filters: ComplaintFilters, panel: "company" | "site", isOwner: boolean) {
  const who =
    panel === "site"
      ? filters.scope === "own"
        ? { listScope: "own" }
        : { listScope: "assigned", userType: filters.scope === "employee" ? 5 : 8 }
      : filters.filed === "employee"
        ? { complainType: FILED.employee }
        : filters.filed === "site"
          ? { creatorUserType: 6 }
          : filters.filed === "supervisor"
            ? { creatorUserType: 8 }
            : {};
  return {
    page: filters.page,
    limit: filters.limit,
    ...who,
    search: filters.search ? searchPattern(filters.search) : undefined,
    status: filters.status ? COMPLAINT_STATUSES[filters.status] : undefined,
    // The review filter is the owner's (the web never showed it to staff).
    reviewStatus: isOwner && filters.review ? REVIEW[filters.review] : undefined,
    priority: filters.priority ? COMPLAINT_PRIORITIES[filters.priority] : undefined,
    siteId: panel === "company" && filters.site ? filters.site : undefined,
    fromDate: filters.from || undefined,
    toDate: filters.to || undefined,
  };
}

export function complaintExportQuery(filters: ComplaintFilters, isOwner: boolean, format: "excel" | "pdf") {
  const { page: _page, limit: _limit, ...rest } = complaintQuery(filters, "company", isOwner);
  void _page;
  void _limit;
  return { ...rest, exportType: format === "pdf" ? 2 : 1 };
}

/* ---------------------------------------------------------------------------------------------- */
/* Forms (the server's limits)                                                                    */
/* ---------------------------------------------------------------------------------------------- */

export const SUBJECT_MIN = 2;
export const SUBJECT_MAX = 50;
export const DESCRIPTION_MIN = 5;
export const DESCRIPTION_MAX = 255;
export const REPLY_MIN = 2;
export const REPLY_MAX = 255;
export const NOTES_MAX = 500;
const SUBJECT_CHARS = /^[\p{L}\p{M}0-9\s]+$/u;

const text = z.string().optional().default("");
const issue = (ctx: z.RefinementCtx, path: string, message: MessageKey) => ctx.addIssue({ code: "custom", path: [path], message });

export const complaintSchema = z
  .object({ subject: text, description: text, priority: text })
  .superRefine((value, ctx) => {
    const subject = value.subject.trim();
    if (!subject) issue(ctx, "subject", "ops.complaints.errors.subject");
    else if (subject.length < SUBJECT_MIN || subject.length > SUBJECT_MAX) issue(ctx, "subject", "ops.complaints.errors.subjectLength");
    else if (!SUBJECT_CHARS.test(subject)) issue(ctx, "subject", "ops.complaints.errors.subjectChars");
    const description = value.description.trim();
    if (!description) issue(ctx, "description", "ops.complaints.errors.description");
    else if (description.length < DESCRIPTION_MIN || description.length > DESCRIPTION_MAX) issue(ctx, "description", "ops.complaints.errors.descriptionLength");
    if (value.priority && !(value.priority in COMPLAINT_PRIORITIES)) issue(ctx, "priority", "ops.complaints.errors.priority");
  });

export const complaintReplySchema = z
  .object({ status: text, reply: text })
  .superRefine((value, ctx) => {
    if (value.status !== "inProgress" && value.status !== "resolved") issue(ctx, "status", "ops.complaints.errors.status");
    const reply = value.reply.trim();
    if (reply && (reply.length < REPLY_MIN || reply.length > REPLY_MAX)) issue(ctx, "reply", "ops.complaints.errors.replyLength");
  });

export const complaintAssignSchema = z
  .object({ assignTo: text, roleId: text, supervisor: text, site: text, notes: text })
  .superRefine((value, ctx) => {
    if (!(value.assignTo in ASSIGN)) issue(ctx, "assignTo", "ops.complaints.errors.assignTo");
    else if (value.assignTo === "role" && !OBJECT_ID.test(value.roleId)) issue(ctx, "roleId", "ops.complaints.errors.role");
    else if (value.assignTo === "supervisor" && !OBJECT_ID.test(value.supervisor)) issue(ctx, "supervisor", "ops.complaints.errors.supervisor");
    else if (value.assignTo === "site" && !OBJECT_ID.test(value.site)) issue(ctx, "site", "ops.complaints.errors.site");
    if (value.notes.trim().length > NOTES_MAX) issue(ctx, "notes", "ops.complaints.errors.notes");
  });

/** Roles a complaint can be given to (GET /common/roles-list?module=complain&listType=assign). */
export function toRoles(data: unknown): Ref[] {
  return arr(data)
    .map((entry) => obj(entry))
    .map((row) => ({ id: idOf(row), name: str(row.roleName ?? row.name) }))
    .filter((row) => row.id && row.name);
}
