/**
 * Support tickets in the Company and Site panels (inventory-company-ops §6.1): the two lists of
 * the Company panel ("We asked Admin", "Asked to us"), the three of the Site panel (its own, and
 * those of its employees and site supervisors given to it), the filters in the address, and the
 * rules for replying, closing and giving a ticket to someone. Built on the Admin ticket mapper.
 */
import { z } from "zod";

import { cleanSearch, firstParam, readLimit, readPage, type SearchParams } from "@/lib/companies/list";
import { ReviewStatus, TicketStatus, toTicket, type Ticket } from "@/lib/support/tickets";

/** Employees (5), site management (6) and site supervisors (8): the company handles their tickets. */
export const MANAGED_TYPES: readonly number[] = [5, 6, 8];
export const isManaged = (ticket: Pick<Ticket, "userType">) => MANAGED_TYPES.includes(ticket.userType);

/** SupportTicketAssignType: a company role (4), a site supervisor (8), site management (6). */
export const AssignType = { ROLE: 4, SUPERVISOR: 8, SITE: 6 } as const;
export type AssignTo = "role" | "supervisor" | "site";
const ASSIGN_TYPE: Record<AssignTo, number> = { role: AssignType.ROLE, supervisor: AssignType.SUPERVISOR, site: AssignType.SITE };
export const assignTypeOf = (to: AssignTo) => ASSIGN_TYPE[to];

export const SUBJECT_MIN = 5;
export const SUBJECT_MAX = 100;
export const MESSAGE_MIN = 5;
export const MESSAGE_MAX = 500;
export const NOTES_MAX = 500;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown) => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");
const nameOf = (value: unknown) => (isRecord(value) ? str(value.name).trim() : "");
const idOf = (value: unknown) => (isRecord(value) ? str(value._id) : str(value));

/** Who holds a ticket now, for one plain status sentence. */
export type Holder =
  | { kind: "closed" }
  | { kind: "review" }
  | { kind: "role"; name: string }
  | { kind: "supervisor"; name: string }
  | { kind: "site"; name: string }
  | { kind: "admin" }
  | { kind: "company" }
  | { kind: "open" }
  | { kind: "answered" };

export type CompanyTicket = Ticket & {
  assignType: number;
  assignedSiteId: string;
  assignedSupervisorId: string;
  assignedSiteName: string;
  assignedSupervisorName: string;
  roleName: string;
};

/** A row of GET /support/list-ticket or /support/ticket-details, or null. */
export function toCompanyTicket(value: unknown): CompanyTicket | null {
  const ticket = toTicket(value);
  if (!ticket || !isRecord(value)) return null;
  const roleData = isRecord(value.assignToRoleData) ? value.assignToRoleData : {};
  return {
    ...ticket,
    assignType: Number(value.assignType) || 0,
    assignedSiteId: idOf(value.assignToSiteManagementId),
    assignedSupervisorId: idOf(value.assignToSiteSupervisorId),
    assignedSiteName: nameOf(value.assignToSiteManagementData),
    assignedSupervisorName: nameOf(value.assignToSiteSupervisorData),
    roleName: str(roleData.roleName).trim(),
  };
}

export function toCompanyTickets(value: unknown): CompanyTicket[] {
  const list = Array.isArray(value) ? value : isRecord(value) && Array.isArray(value.tickets) ? value.tickets : [];
  return list.map(toCompanyTicket).filter((ticket): ticket is CompanyTicket => ticket !== null);
}

/** True once the owner gave a managed ticket to a role, a supervisor or a site. */
export function handedOver(ticket: CompanyTicket): boolean {
  if (ticket.reviewStatus === ReviewStatus.APPROVED) return true;
  return ticket.reviewStatus === ReviewStatus.ESCALATED && Boolean(ticket.assignToRoleId || ticket.assignedSiteId || ticket.assignedSupervisorId);
}

export function holderOf(ticket: CompanyTicket): Holder {
  if (ticket.status === TicketStatus.CLOSED) return { kind: "closed" };
  if (isManaged(ticket)) {
    if (ticket.reviewStatus === ReviewStatus.PENDING) return { kind: "review" };
    if (ticket.reviewStatus === ReviewStatus.ESCALATED && !handedOver(ticket)) return { kind: "company" };
    if (ticket.assignType === AssignType.SUPERVISOR || ticket.assignedSupervisorId) return { kind: "supervisor", name: ticket.assignedSupervisorName };
    if (ticket.assignType === AssignType.SITE || ticket.assignedSiteId) return { kind: "site", name: ticket.assignedSiteName };
    return { kind: "role", name: ticket.roleName || ticket.assignedTo };
  }
  // Tickets raised to Admin.
  if (ticket.reviewStatus === ReviewStatus.APPROVED && (ticket.roleName || ticket.assignedTo)) return { kind: "role", name: ticket.roleName || ticket.assignedTo };
  if (ticket.reviewStatus === ReviewStatus.ESCALATED) return { kind: "admin" };
  return ticket.status === TicketStatus.RESPONDED ? { kind: "answered" } : { kind: "open" };
}

/* ---------------------------------------------------------------------------------------------- */
/* Who may do what (old ChatPage.tsx and the server's routes)                                     */
/* ---------------------------------------------------------------------------------------------- */

export type TicketViewer = {
  id: string;
  userType: number;
  /** Staff with the managed-ticket keys (owner and site management pass). */
  canChatManaged: boolean;
  canSendManaged: boolean;
  canCloseManaged: boolean;
};

/** The company sees a managed ticket's conversation only after the owner's review (canShowSupportTicketChat). */
export function conversationHidden(ticket: CompanyTicket, viewer: Pick<TicketViewer, "userType" | "canChatManaged">): "review" | "noPermission" | null {
  if (!isManaged(ticket)) return null;
  if (viewer.userType === 6) return null;
  if (!viewer.canChatManaged) return "noPermission";
  if (ticket.reviewStatus === ReviewStatus.PENDING) return "review";
  return null;
}

/** Why the reply box is not there, or null when the person can reply. */
export type CompanyReplyBlock = "closed" | "handedOver" | "noPermission" | null;

export function companyReplyBlock(ticket: CompanyTicket, viewer: TicketViewer): CompanyReplyBlock {
  if (ticket.status === TicketStatus.CLOSED) return "closed";
  if (!isManaged(ticket)) return null;
  if (viewer.userType === 3) return handedOver(ticket) ? "handedOver" : null;
  if (viewer.userType === 4) return viewer.canSendManaged ? null : "noPermission";
  // Site management: its own tickets, and those given to it.
  if (ticket.raisedBy.id === viewer.id) return null;
  return ticket.assignedSiteId === viewer.id ? null : "noPermission";
}

/** Close: managed tickets only (the company's own tickets are closed by Admin). */
export function canCloseCompanyTicket(ticket: CompanyTicket, viewer: TicketViewer): boolean {
  if (ticket.status === TicketStatus.CLOSED || !isManaged(ticket)) return false;
  if (viewer.userType === 3) return !handedOver(ticket);
  if (viewer.userType === 4) return viewer.canCloseManaged;
  if (viewer.userType === 6) return ticket.assignedSiteId === viewer.id;
  return false;
}

/** Who a ticket can be given to, by who raised it (approveTicket in the backend). */
export function assignChoices(userType: number): AssignTo[] {
  if (userType === 5) return ["role", "supervisor", "site"];
  if (userType === 8) return ["role", "site"];
  return ["role"];
}

/** Approve (pending review, owner only) or give again (escalated back to the company). */
export function assignMode(ticket: CompanyTicket, viewerType: number): "approve" | "assign" | null {
  if (!isManaged(ticket) || ticket.status === TicketStatus.CLOSED || !ticket.canApprove) return null;
  if (ticket.reviewStatus === ReviewStatus.PENDING) return viewerType === 3 ? "approve" : null;
  if (ticket.reviewStatus === ReviewStatus.ESCALATED) return viewerType === 3 || viewerType === 4 ? "assign" : null;
  return null;
}

/* ---------------------------------------------------------------------------------------------- */
/* Filters in the address                                                                         */
/* ---------------------------------------------------------------------------------------------- */

/** Company tabs: tickets the company raised to Admin, and tickets raised to the company. */
export const COMPANY_TABS = ["admin", "ours"] as const;
/** Site tabs: its own tickets, and those of its employees or site supervisors given to it. */
export const SITE_TABS = ["own", "employees", "supervisors"] as const;
export type TicketTab = (typeof COMPANY_TABS)[number] | (typeof SITE_TABS)[number];

export const RAISED = ["employee", "site", "supervisor"] as const;
export type Raised = (typeof RAISED)[number];
const RAISED_TYPE: Record<Raised, number> = { employee: 5, site: 6, supervisor: 8 };
export const raisedOf = (userType: number): Raised | null => (RAISED.find((key) => RAISED_TYPE[key] === userType) ?? null);

export const STATUSES = ["open", "responded", "closed"] as const;
export type StatusFilter = (typeof STATUSES)[number];
const STATUS_VALUE: Record<StatusFilter, number> = { open: TicketStatus.OPEN, responded: TicketStatus.RESPONDED, closed: TicketStatus.CLOSED };

export const REVIEWS = ["pending", "approved", "escalated"] as const;
export type ReviewFilter = (typeof REVIEWS)[number];
const REVIEW_VALUE: Record<ReviewFilter, number> = { pending: ReviewStatus.PENDING, approved: ReviewStatus.APPROVED, escalated: ReviewStatus.ESCALATED };

export type CompanyTicketFilters = {
  tab: TicketTab;
  raised: Raised | "";
  status: StatusFilter | "";
  review: ReviewFilter | "";
  from: string;
  to: string;
  search: string;
  page: number;
  limit: number;
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const day = (value: string) => (DAY.test(value) && !Number.isNaN(Date.parse(value)) ? value : "");
const pick = <T extends string>(options: readonly T[], value: string): T | "" => ((options as readonly string[]).includes(value) ? (value as T) : "");

/** The filters of the support list. `managed`: the viewer may see "Asked to us" (company panel). */
export function readTicketFilters(params: SearchParams, panel: "company" | "site", managed = true): CompanyTicketFilters {
  const tabs: readonly TicketTab[] = panel === "site" ? SITE_TABS : managed ? COMPANY_TABS : ["admin"];
  const tab = (tabs as readonly string[]).includes(firstParam(params.tab)) ? (firstParam(params.tab) as TicketTab) : tabs[0];
  let from = day(firstParam(params.from));
  let to = day(firstParam(params.to));
  if (from && to && from > to) [from, to] = [to, from];
  const ours = tab === "ours";
  return {
    tab,
    raised: ours ? pick(RAISED, firstParam(params.raised)) : "",
    status: pick(STATUSES, firstParam(params.status)),
    review: ours ? pick(REVIEWS, firstParam(params.review)) : "",
    from,
    to,
    search: cleanSearch(firstParam(params.search)),
    page: readPage(firstParam(params.page)),
    limit: readLimit(firstParam(params.limit)),
  };
}

/** The address values (defaults left out). */
export function ticketFilterValues(filters: CompanyTicketFilters, defaultTab: TicketTab): Record<string, string | number> {
  return {
    tab: filters.tab === defaultTab ? "" : filters.tab,
    raised: filters.raised,
    status: filters.status,
    review: filters.review,
    from: filters.from,
    to: filters.to,
    search: filters.search,
    limit: filters.limit,
    page: filters.page,
  };
}

export function ticketsFiltered(filters: CompanyTicketFilters): boolean {
  return Boolean(filters.raised || filters.status || filters.review || filters.from || filters.to || filters.search);
}

/**
 * Query for GET /support/list-ticket and /support/export-ticket (search not yet escaped): the
 * Company panel names the raisers' types; site management names its scope and the raisers' type.
 */
export function companyTicketQuery(filters: CompanyTicketFilters) {
  const base = {
    status: filters.status ? STATUS_VALUE[filters.status] : undefined,
    fromDate: filters.from || undefined,
    toDate: filters.to || undefined,
  };
  switch (filters.tab) {
    case "admin":
      return { ...base, userType: "3,4" };
    case "ours":
      return {
        ...base,
        userType: filters.raised ? String(RAISED_TYPE[filters.raised]) : "5,6,8",
        reviewStatus: filters.review ? REVIEW_VALUE[filters.review] : undefined,
      };
    case "own":
      return { ...base, listScope: "own", userType: "6" };
    case "employees":
      return { ...base, listScope: "assigned", userType: "5" };
    case "supervisors":
      return { ...base, listScope: "assigned", userType: "8" };
  }
}

/* ---------------------------------------------------------------------------------------------- */
/* Forms                                                                                          */
/* ---------------------------------------------------------------------------------------------- */

/** POST /support/create-ticket (createTicketValidator: the subject needs a letter, any alphabet). */
export const createTicketSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(1, "companyComms.support.errors.subjectRequired")
    .min(SUBJECT_MIN, "companyComms.support.errors.subjectShort")
    .max(SUBJECT_MAX, "companyComms.support.errors.subjectLong")
    .refine((value) => /\p{L}/u.test(value), "companyComms.support.errors.subjectLetters"),
  message: z
    .string()
    .trim()
    .min(1, "companyComms.support.errors.messageRequired")
    .min(MESSAGE_MIN, "companyComms.support.errors.messageShort")
    .max(MESSAGE_MAX, "companyComms.support.errors.messageLong"),
});

const objectId = z.string().regex(/^[a-f0-9]{24}$/i);

/** Approve or give again: to a role (and optionally some of its people), a site supervisor or a site. */
export const assignTicketSchema = z
  .object({
    assignTo: z.enum(["role", "supervisor", "site"], { message: "companyComms.support.errors.assignTo" }),
    roleId: z.string(),
    supervisor: z.string(),
    site: z.string(),
    notes: z.string().trim().max(NOTES_MAX, "companyComms.support.errors.notesLong"),
  })
  .superRefine((value, context) => {
    if (value.assignTo === "role" && !objectId.safeParse(value.roleId).success) {
      context.addIssue({ code: "custom", path: ["roleId"], message: "companyComms.support.errors.roleRequired" });
    }
    if (value.assignTo === "supervisor" && !objectId.safeParse(value.supervisor).success) {
      context.addIssue({ code: "custom", path: ["supervisor"], message: "companyComms.support.errors.supervisorRequired" });
    }
    if (value.assignTo === "site" && value.site && !objectId.safeParse(value.site).success) {
      context.addIssue({ code: "custom", path: ["site"], message: "companyComms.support.errors.siteRequired" });
    }
  });

/** GET /common/guard-default-site: the ticket's sites and site supervisors. */
export type DefaultSite = { site: { id: string; name: string } | null; sites: { id: string; name: string }[]; supervisors: { id: string; name: string }[] };

export function toDefaultSite(data: unknown): DefaultSite {
  const record = isRecord(data) ? data : {};
  const list = (value: unknown) =>
    (Array.isArray(value) ? value : [])
      .map((entry) => ({ id: idOf(entry), name: nameOf(entry) }))
      .filter((entry) => /^[a-f0-9]{24}$/i.test(entry.id) && entry.name);
  const own = /^[a-f0-9]{24}$/i.test(str(record._id)) ? { id: str(record._id), name: str(record.name).trim() } : null;
  const sites = list(record.sites);
  return { site: own, sites: sites.length > 0 ? sites : own ? [own] : [], supervisors: list(record.supervisors) };
}
