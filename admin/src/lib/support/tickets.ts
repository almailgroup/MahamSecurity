/**
 * Support tickets (inventory-admin-comms §6): the backend's rows turned into plain objects, the
 * list's filters in the address, and the rules for what the platform owner and sub admins can do.
 */
import { z } from "zod";

import { cleanSearch, first, readListParams, type SearchParams } from "@/lib/team/list-params";
import { isoDay } from "@/lib/team/dates";

/** SupportTicketStatus: Close 0, Open 1, Responded 2. */
export const TicketStatus = { CLOSED: 0, OPEN: 1, RESPONDED: 2 } as const;
/** SupportTicketReviewStatus: Pending review 0, Approved (given to a sub admin role) 1, Escalated back 2. */
export const ReviewStatus = { PENDING: 0, APPROVED: 1, ESCALATED: 2 } as const;
/** SupportTicketAssignType.SUB_ADMIN. */
export const ASSIGN_TO_SUB_ADMIN = 2;
export const MESSAGE_MAX = 2000;
export const ASSIGN_NOTES_MAX = 500;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown) => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");
const num = (value: unknown, otherwise: number) => {
  const parsed = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : otherwise;
};
const strings = (value: unknown) => (Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string" && entry !== "") : []);

export type Person = { id: string; name: string; photo: string; userType: number };

export type Ticket = {
  id: string;
  ticketNo: string;
  subject: string;
  message: string;
  media: string[];
  status: number;
  reviewStatus: number;
  userType: number;
  createdAt: string;
  raisedBy: Person & { active: boolean };
  /** Role name, "Admin" when sent back, or "" when nobody has it yet. */
  assignedTo: string;
  assignToRoleId: string;
  assignToUserIds: string[];
  assignmentNotes: string;
  escalatedAt: string;
  approvedAt: string;
  /** The server says the platform owner may give this ticket to a sub admin role. */
  canApprove: boolean;
};

function person(value: unknown): Person {
  const data = isRecord(value) ? value : {};
  return { id: str(data._id), name: str(data.name).trim(), photo: str(data.profileImage), userType: num(data.userType, 0) };
}

/** One row of GET /support/list-ticket (or the object from /support/ticket-details), or null. */
export function toTicket(value: unknown): Ticket | null {
  if (!isRecord(value)) return null;
  const id = str(value.ticketId) || str(value._id);
  if (!id) return null;
  const user = isRecord(value.userData) ? value.userData : {};
  const roleData = isRecord(value.assignToRoleData) ? value.assignToRoleData : {};
  return {
    id,
    ticketNo: str(value.ticketNo),
    subject: str(value.subject).trim(),
    message: str(value.message),
    media: strings(value.mediaMessage),
    status: num(value.status, TicketStatus.OPEN),
    reviewStatus: num(value.reviewStatus, ReviewStatus.PENDING),
    userType: num(value.userType, 0),
    createdAt: str(value.createdAt),
    raisedBy: { ...person(user), active: num(user.isActive, 1) === 1 && num(user.isDeleted, 0) !== 1 },
    assignedTo: str(value.assignedTo).trim() || str(roleData.roleName).trim(),
    assignToRoleId: str(value.assignToRoleId),
    assignToUserIds: strings(value.assignToUserIds),
    assignmentNotes: str(value.assignmentNotes),
    escalatedAt: str(value.escalatedAt),
    approvedAt: str(value.approvedAt),
    canApprove: value.canApprove === true,
  };
}

export function toTickets(value: unknown): Ticket[] {
  const list = Array.isArray(value) ? value : isRecord(value) && Array.isArray(value.tickets) ? value.tickets : [];
  return list.map(toTicket).filter((ticket): ticket is Ticket => ticket !== null);
}

export type TicketMessage = {
  id: string;
  text: string;
  media: string[];
  msgType: number;
  createdAt: string;
  sender: Person;
};

/** A row of GET /support/chat-list, or the `supportSendMessage` socket event's `ticketObj`. */
export function toTicketMessage(value: unknown): TicketMessage | null {
  if (!isRecord(value)) return null;
  const id = str(value._id);
  if (!id) return null;
  const user = isRecord(value.userData) ? value.userData : {};
  return {
    id,
    text: str(value.message),
    media: strings(value.mediaMessage),
    msgType: num(value.msgType, 1),
    createdAt: str(value.createdAt) || new Date().toISOString(),
    sender: {
      id: str(value.senderId) || str(user._id),
      name: str(user.name).trim() || str(value.name).trim(),
      photo: str(user.profileImage),
      userType: num(user.userType, num(value.senderType, 0)),
    },
  };
}

/** The chat list comes newest first; the screen shows oldest first. Duplicates are dropped. */
export function mergeMessages(current: readonly TicketMessage[], incoming: readonly TicketMessage[]): TicketMessage[] {
  const byId = new Map<string, TicketMessage>();
  for (const message of [...current, ...incoming]) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id));
}

export type HistoryEntry = {
  id: string;
  action: string;
  by: string;
  byType: number;
  to: string;
  toPerson: string;
  notes: string;
  createdAt: string;
};

/** GET /support/escalation-history → entries, oldest first. */
export function toHistory(value: unknown): HistoryEntry[] {
  const list = Array.isArray(value) ? value : isRecord(value) && Array.isArray(value.history) ? value.history : [];
  return list
    .map((entry, index): HistoryEntry | null => {
      if (!isRecord(entry)) return null;
      const by = isRecord(entry.actionBy) ? entry.actionBy : {};
      const assign = isRecord(entry.actionAssign) ? entry.actionAssign : {};
      return {
        id: str(entry._id) || String(index),
        action: str(entry.action),
        by: str(by.name).trim(),
        byType: num(by.userType, 0),
        to: str(assign.name).trim(),
        toPerson: str(assign.specificUserName).trim(),
        notes: str(entry.notes).trim(),
        createdAt: str(entry.createdAt),
      };
    })
    .filter((entry): entry is HistoryEntry => entry !== null)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}

/* ---------------------------------------------------------------------------------------------- */
/* What the signed-in person may do                                                               */
/* ---------------------------------------------------------------------------------------------- */

/** Company owners (3) and company staff roles (4) raise tickets to the admin team. */
export const isCompanyTicket = (ticket: Pick<Ticket, "userType">) => ticket.userType === 3 || ticket.userType === 4;

/**
 * canAdminInteractWithCompanyTicket in the backend: the platform owner may reply to or close a
 * company ticket only while it is open and not given to a sub admin role.
 */
export function ownerMayAct(ticket: Pick<Ticket, "userType" | "status" | "reviewStatus">): boolean {
  if (!isCompanyTicket(ticket)) return ticket.status !== TicketStatus.CLOSED;
  return ticket.status !== TicketStatus.CLOSED && ticket.reviewStatus !== ReviewStatus.APPROVED;
}

/** Why the reply box is not there, or null when the person can reply. */
export type ReplyBlock = "closed" | "assigned" | "noPermission" | null;

export function replyBlock(
  ticket: Pick<Ticket, "userType" | "status" | "reviewStatus">,
  viewer: { isOwner: boolean; canSend: boolean },
): ReplyBlock {
  if (ticket.status === TicketStatus.CLOSED) return "closed";
  if (viewer.isOwner) return ownerMayAct(ticket) ? null : "assigned";
  return viewer.canSend ? null : "noPermission";
}

/** Close is offered when the ticket is open and the server would accept it from this person. */
export function canCloseTicket(
  ticket: Pick<Ticket, "userType" | "status" | "reviewStatus">,
  viewer: { isOwner: boolean; canClose: boolean },
): boolean {
  if (ticket.status === TicketStatus.CLOSED) return false;
  return viewer.isOwner ? ownerMayAct(ticket) : viewer.canClose;
}

/* ---------------------------------------------------------------------------------------------- */
/* The list's filters, kept in the address                                                        */
/* ---------------------------------------------------------------------------------------------- */

export const whoFilters = ["all", "owner", "staff"] as const;
export type WhoFilter = (typeof whoFilters)[number];
export const statusFilters = ["all", "open", "responded", "closed"] as const;
export type StatusFilter = (typeof statusFilters)[number];
export const reviewFilters = ["all", "pending", "assigned", "escalated"] as const;
export type ReviewFilter = (typeof reviewFilters)[number];

export type TicketFilters = {
  who: WhoFilter;
  status: StatusFilter;
  review: ReviewFilter;
  from: string;
  to: string;
  search: string;
  page: number;
  limit: number;
};

const pick = <T extends string>(options: readonly T[], value: string, otherwise: T): T =>
  (options as readonly string[]).includes(value) ? (value as T) : otherwise;

export function readTicketFilters(params: SearchParams): TicketFilters {
  const { page, limit, search } = readListParams(params);
  let from = isoDay(first(params.from));
  let to = isoDay(first(params.to));
  if (from && to && from > to) [from, to] = [to, from];
  return {
    who: pick(whoFilters, first(params.who), "all"),
    status: pick(statusFilters, first(params.status), "all"),
    review: pick(reviewFilters, first(params.review), "all"),
    from,
    to,
    search: cleanSearch(search),
    page,
    limit,
  };
}

/** The address values for a filter set ("all" is left out). */
export function filterValues(filters: TicketFilters): Record<string, string | number> {
  return {
    who: filters.who === "all" ? "" : filters.who,
    status: filters.status === "all" ? "" : filters.status,
    review: filters.review === "all" ? "" : filters.review,
    from: filters.from,
    to: filters.to,
    search: filters.search,
    limit: filters.limit,
    page: filters.page,
  };
}

const statusParam: Record<StatusFilter, number | undefined> = {
  all: undefined,
  open: TicketStatus.OPEN,
  responded: TicketStatus.RESPONDED,
  closed: TicketStatus.CLOSED,
};
const reviewParam: Record<ReviewFilter, number | undefined> = {
  all: undefined,
  pending: ReviewStatus.PENDING,
  assigned: ReviewStatus.APPROVED,
  escalated: ReviewStatus.ESCALATED,
};
const whoParam: Record<WhoFilter, string | undefined> = { all: undefined, owner: "3", staff: "4" };

/** Query for GET /support/list-ticket and /support/export-ticket (search not yet escaped). */
export function ticketQuery(filters: TicketFilters) {
  return {
    status: statusParam[filters.status],
    reviewStatus: reviewParam[filters.review],
    userType: whoParam[filters.who],
    fromDate: filters.from || undefined,
    toDate: filters.to || undefined,
  };
}

export function isFiltered(filters: TicketFilters): boolean {
  return Boolean(
    filters.search || filters.from || filters.to || filters.status !== "all" || filters.review !== "all" || filters.who !== "all",
  );
}

/* ---------------------------------------------------------------------------------------------- */
/* Forms                                                                                          */
/* ---------------------------------------------------------------------------------------------- */

/** The reply: text up to 2000 characters, or at least one file (supportTicketValidator.ts). */
export const replySchema = z
  .object({
    message: z.string().trim().max(MESSAGE_MAX, "support.errors.messageTooLong"),
    files: z.array(z.string().min(1)).max(5, "support.errors.tooManyFiles"),
  })
  .refine((value) => value.message.length > 0 || value.files.length > 0, {
    message: "support.errors.messageRequired",
    path: ["message"],
  });

/** Assign: a role is required; people of that role and a note are optional (assignTicket validator). */
export const assignSchema = z.object({
  roleId: z.string().regex(/^[a-f0-9]{24}$/i, "support.errors.roleRequired"),
  userIds: z.array(z.string().regex(/^[a-f0-9]{24}$/i)).max(100),
  notes: z.string().trim().max(ASSIGN_NOTES_MAX, "support.errors.notesTooLong"),
});
