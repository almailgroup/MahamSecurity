import { z } from "zod";

import type { MessageKey } from "@/i18n/types";

/*
 * Account delete requests (inventory §7; backend controllers/user/profileController.ts):
 * - GET /user/account-delete-request-list?page&limit&search&adminStatus&requesterUserType&startDate&endDate
 *   (dates `YYYY-MM-DD`, read in UTC for the admin panel), newest first, paging `meta`;
 * - POST /user/account-delete-request-approval-reject { requestId, status: 2 | 3, rejectReason? }
 *   (a reason is required to reject). Approving a company request deletes the company and every
 *   account under it; approving a sub admin request deletes that account.
 * Nobody may act on their own request; a sub admin may act on company requests only.
 */

export const RequestStatus = { PENDING: 1, APPROVED: 2, REJECTED: 3, ESCALATED: 4 } as const;
export const Requester = { SUB_ADMIN: 2, COMPANY: 3 } as const;

/** `?who=` in the address → the server's `requesterUserType`. */
export type Who = "company" | "sub-admin";
export const requesterOf: Record<Who, number> = { company: Requester.COMPANY, "sub-admin": Requester.SUB_ADMIN };

/** `?status=` in the address. Pending requests come first: no value means "waiting". */
export type StatusFilter = "waiting" | "approved" | "rejected" | "all";
export const statusFilters: readonly StatusFilter[] = ["waiting", "approved", "rejected", "all"];
const adminStatusOf: Record<StatusFilter, number | undefined> = {
  waiting: RequestStatus.PENDING,
  approved: RequestStatus.APPROVED,
  rejected: RequestStatus.REJECTED,
  all: undefined,
};

export function readStatusFilter(value: string): StatusFilter {
  return (statusFilters as readonly string[]).includes(value) ? (value as StatusFilter) : "waiting";
}

export const adminStatusParam = (filter: StatusFilter) => adminStatusOf[filter];

export type DeleteRequestRow = {
  id: string;
  /** The account that asked (company user or sub admin). */
  userId: string;
  name: string;
  requester: number | null;
  /** The platform's decision: 1 waiting, 2 approved, 3 rejected (null when not for the admin panel). */
  adminStatus: number | null;
  status: number | null;
  decidedBy: string;
  rejectReason: string;
  reason: string;
  createdAt: string;
  /** The server's own "this can still be decided" flag. */
  open: boolean;
};

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const id = (value: unknown) => (typeof value === "string" ? value : value == null ? "" : String(value));
const numberOrNull = (value: unknown) => (value === null || value === undefined || value === "" ? null : Number(value));

export function toRequestRows(data: unknown): DeleteRequestRow[] {
  if (!Array.isArray(data)) return [];
  return data
    .filter((row): row is Record<string, unknown> => typeof row === "object" && row !== null)
    .map((row) => {
      const by = typeof row.adminActionBy === "object" && row.adminActionBy !== null ? (row.adminActionBy as Record<string, unknown>) : null;
      return {
        id: id(row._id),
        userId: id(row.userId),
        name: text(row.name),
        requester: numberOrNull(row.requesterUserType),
        adminStatus: numberOrNull(row.adminStatus),
        status: numberOrNull(row.status),
        decidedBy: by ? text(by.name) : "",
        rejectReason: text(row.adminRejectReason),
        reason: text(row.accountDeleteReason),
        createdAt: text(row.createdAt),
        open: row.canAdminAct === true,
      };
    })
    .filter((row) => row.id);
}

/**
 * Can this person approve or reject the request? The server's rules: still waiting, never your own
 * request, and a sub admin only decides company requests.
 */
export function canDecide(row: DeleteRequestRow, viewer: { id: string; isOwner: boolean }): boolean {
  if (!row.open || row.adminStatus !== RequestStatus.PENDING) return false;
  if (row.userId && row.userId === viewer.id) return false;
  if (row.requester === Requester.COMPANY) return true;
  return viewer.isOwner && row.requester === Requester.SUB_ADMIN;
}

/** After approval the account is gone, so its page is linked only while it still exists. */
export const accountStillExists = (row: DeleteRequestRow) => row.adminStatus !== RequestStatus.APPROVED;

/** Typing the company's name to approve: spaces and letter case do not matter. */
export function namesMatch(typed: string, name: string): boolean {
  const clean = (value: string) => value.normalize("NFC").replace(/\s+/g, " ").trim().toLocaleLowerCase();
  return clean(typed) !== "" && clean(typed) === clean(name);
}

/** The server needs a reason to reject and sets no limit; 500 characters keeps it readable. */
export const REJECT_REASON_MAX = 500;

const message = (key: MessageKey) => ({ error: key });

export const rejectSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, message("deleteRequests.errors.reasonRequired"))
    .max(REJECT_REASON_MAX, message("deleteRequests.errors.reasonLong")),
});
