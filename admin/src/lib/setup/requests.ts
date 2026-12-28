/**
 * Account delete requests (GET /user/account-delete-request-list) and profile update requests
 * (GET /profile-update-requests) as the Company panel shows them: the filters in the address, the
 * backend query they become, and the rows. Pure, so the pages and the tests agree. Both servers
 * turn `search` into a regular expression without escaping it, so it is escaped here.
 */
import { z } from "zod";

import { isoDay } from "@/lib/companies/dates";
import { cleanSearch, firstParam, isObjectId, readLimit, readPage, type SearchParams } from "@/lib/companies/list";
import type { MessageKey } from "@/i18n/types";
import { searchPattern } from "@/lib/team/list-params";
import type { Label } from "@/lib/time/labels";
import { pictureUrl } from "@/lib/time/model";
import { idOf, instant, num, obj, ref, str, type Raw } from "@/lib/time/read";

type Params = SearchParams | Record<string, string | undefined>;
const param = (params: Params, name: string) => firstParam(params[name]);
const oneOf = <T extends string>(value: string, options: readonly T[]): T | "" => (options.includes(value as T) ? (value as T) : "");
const pattern = (search: string) => (search ? searchPattern(search) : undefined);

export type Paging = { page: number; limit: number };
const paging = (params: Params): Paging => ({ page: readPage(param(params, "page")), limit: readLimit(param(params, "limit")) });

/* ---------------------------------------------------------------------------------------------- */
/* Account delete requests                                                                        */
/* ---------------------------------------------------------------------------------------------- */

/** `AccountDeleteRequestStatus`: PENDING 1, APPROVED 2, REJECTED 3, ESCALATED 4. */
export const DELETE_STATUS = { pending: 1, approved: 2, rejected: 3, escalated: 4 } as const;

/** Who asked: the old portal's four tabs as one "From" filter. Company staff requests are the owner's only. */
export const REQUESTERS = ["employee", "site", "supervisor", "staff"] as const;
export type Requester = (typeof REQUESTERS)[number];
export const REQUESTER_TYPE: Record<Requester, 4 | 5 | 6 | 8> = { employee: 5, site: 6, supervisor: 8, staff: 4 };

export const DELETE_SITE_STATUSES = ["approved", "escalated"] as const;
export const DELETE_COMPANY_STATUSES = ["pending", "approved", "rejected"] as const;

export type DeleteFilters = Paging & {
  requester: Requester;
  search: string;
  siteStatus: (typeof DELETE_SITE_STATUSES)[number] | "";
  companyStatus: (typeof DELETE_COMPANY_STATUSES)[number] | "";
  site: string;
  from: string;
  to: string;
};

/** The requester types a viewer may choose: staff (4) never see other staff members' requests. */
export const requestersFor = (owner: boolean): readonly Requester[] => (owner ? REQUESTERS : REQUESTERS.filter((entry) => entry !== "staff"));

/** The site step and the site filter exist for employees (both) and site supervisors (site filter only). */
export const hasSiteStep = (requester: Requester) => requester === "employee";
export const hasSiteFilter = (requester: Requester) => requester === "employee" || requester === "supervisor";

export function readDeleteFilters(params: Params, owner: boolean): DeleteFilters {
  const requester = oneOf(param(params, "requester"), requestersFor(owner)) || "employee";
  return {
    ...paging(params),
    requester,
    search: cleanSearch(param(params, "search")),
    siteStatus: hasSiteStep(requester) ? oneOf(param(params, "siteStatus"), DELETE_SITE_STATUSES) : "",
    companyStatus: oneOf(param(params, "companyStatus"), DELETE_COMPANY_STATUSES),
    site: hasSiteFilter(requester) && isObjectId(param(params, "site")) ? param(params, "site") : "",
    from: isoDay(param(params, "from")),
    to: isoDay(param(params, "to")),
  };
}

export function deleteQuery(filters: DeleteFilters) {
  return {
    page: filters.page,
    limit: filters.limit,
    search: pattern(filters.search),
    requesterUserType: REQUESTER_TYPE[filters.requester],
    siteStatus: filters.siteStatus ? DELETE_STATUS[filters.siteStatus] : undefined,
    companyStatus: filters.companyStatus ? DELETE_STATUS[filters.companyStatus] : undefined,
    siteId: filters.site || undefined,
    startDate: filters.from || undefined,
    endDate: filters.to || undefined,
  };
}

export type DeleteRequest = {
  id: string;
  userId: string;
  name: string;
  requesterType: number;
  site: { id: string; name: string } | null;
  reason: string;
  createdAt: string;
  siteStatus: number | null;
  siteBy: string;
  siteReason: string;
  companyStatus: number | null;
  companyBy: string;
  companyReason: string;
  adminStatus: number | null;
  adminReason: string;
  escalatedAt: string;
};

const actor = (value: unknown) => str(obj(value).name);

export function toDeleteRequest(value: unknown): DeleteRequest {
  const row = obj(value);
  const siteId = idOf(row.siteId ?? row.siteManagementId);
  const siteName = str(row.siteName) || str(obj(row.siteManagementId).name);
  return {
    id: idOf(row),
    userId: idOf(row.userId),
    name: str(row.name) || str(obj(row.userId).name),
    requesterType: num(row.requesterUserType) ?? 5,
    site: siteId || siteName ? { id: siteId, name: siteName } : null,
    reason: str(row.accountDeleteReason),
    createdAt: instant(row.createdAt),
    siteStatus: num(row.siteStatus),
    siteBy: actor(row.siteActionBy),
    siteReason: str(row.siteRejectReason),
    companyStatus: num(row.companyStatus),
    companyBy: actor(row.companyActionBy),
    companyReason: str(row.companyRejectReason),
    adminStatus: num(row.adminStatus),
    adminReason: str(row.adminRejectReason),
    escalatedAt: instant(row.escalatedAt),
  };
}

/** The reason shown in the list: the company's own, else the site's, else the Admin's (the old column). */
export const refusalReason = (row: DeleteRequest) => row.companyReason || row.siteReason || row.adminReason;

/**
 * The old portal's rule for the two buttons (the server checks the same): the company has not
 * decided, the site step is done, it is not the viewer's own request, and staff never decide on
 * another staff member's request.
 */
export function canDecideDelete(row: DeleteRequest, viewer: { id: string; userType: number }): boolean {
  if (!row.id || row.userId === viewer.id) return false;
  if (viewer.userType === 4 && row.requesterType === 4) return false;
  return row.companyStatus === DELETE_STATUS.pending && (row.siteStatus === DELETE_STATUS.approved || row.siteStatus === DELETE_STATUS.escalated);
}

export function deleteStatusLabel(status: number | null): Label {
  switch (status) {
    case DELETE_STATUS.approved:
      return { tone: "success", key: "setup.requests.status.approved" };
    case DELETE_STATUS.rejected:
      return { tone: "danger", key: "setup.requests.status.refused" };
    case DELETE_STATUS.escalated:
      return { tone: "info", key: "setup.requests.status.escalated" };
    case DELETE_STATUS.pending:
      return { tone: "pending", key: "setup.requests.status.pending" };
    default:
      return { tone: "neutral", key: "setup.requests.status.none" };
  }
}

/* ---------------------------------------------------------------------------------------------- */
/* Profile update requests                                                                        */
/* ---------------------------------------------------------------------------------------------- */

/** `ProfileUpdateStatus`: PENDING 0, APPROVED 1, REJECTED 2, ESCALATED 3 (not the delete numbers). */
export const PROFILE_STATUS = { pending: 0, approved: 1, rejected: 2, escalated: 3 } as const;

export const PROFILE_SITE_STATUSES = ["approved", "escalated"] as const;
export const PROFILE_COMPANY_STATUSES = ["pending", "approved", "rejected"] as const;

export type ProfileFilters = Paging & {
  search: string;
  siteStatus: (typeof PROFILE_SITE_STATUSES)[number] | "";
  companyStatus: (typeof PROFILE_COMPANY_STATUSES)[number] | "";
  site: string;
  from: string;
  to: string;
};

export function readProfileFilters(params: Params): ProfileFilters {
  return {
    ...paging(params),
    search: cleanSearch(param(params, "search")),
    siteStatus: oneOf(param(params, "siteStatus"), PROFILE_SITE_STATUSES),
    companyStatus: oneOf(param(params, "companyStatus"), PROFILE_COMPANY_STATUSES),
    site: isObjectId(param(params, "site")) ? param(params, "site") : "",
    from: isoDay(param(params, "from")),
    to: isoDay(param(params, "to")),
  };
}

export function profileQuery(filters: ProfileFilters) {
  return {
    page: filters.page,
    limit: filters.limit,
    search: pattern(filters.search),
    siteStatus: filters.siteStatus ? PROFILE_STATUS[filters.siteStatus] : undefined,
    companyStatus: filters.companyStatus ? PROFILE_STATUS[filters.companyStatus] : undefined,
    siteId: filters.site || undefined,
    startDate: filters.from || undefined,
    endDate: filters.to || undefined,
  };
}

/** The fields a profile request can change, in the order the review shows them. */
export const PROFILE_FIELDS = [
  "name",
  "email",
  "mobile",
  "profileImage",
  "gender",
  "dateOfBirth",
  "nationality",
  "height",
  "weight",
  "civilId",
  "civilIdExpiryDate",
  "passportNumber",
  "passportExpiryDate",
  "drivingLicence",
  "drivingLicenceExpiryDate",
  "presentAddress",
  "permanentAddress",
  "qualification",
  "experience",
] as const;
export type ProfileField = (typeof PROFILE_FIELDS)[number];

const DATE_FIELDS: readonly ProfileField[] = ["dateOfBirth", "civilIdExpiryDate", "passportExpiryDate", "drivingLicenceExpiryDate"];
const LTR_FIELDS: readonly ProfileField[] = ["email", "mobile", "civilId", "passportNumber", "drivingLicence"];

export type ChangeKind = "text" | "date" | "photo" | "gender";

/** One line of "before → after". Dates are instants (shown in the company zone), photos are addresses. */
export type ProfileChange = { field: ProfileField; kind: ChangeKind; before: string; after: string; ltr: boolean };

function address(value: unknown): string {
  if (typeof value === "string") return value.trim();
  const place = obj(value);
  const parts = [str(place.fullAddress), str(place.city), str(place.state), str(place.country)].map((part) => part.trim()).filter(Boolean);
  return [...new Set(parts)].join(", ");
}

function fieldValue(field: ProfileField, value: unknown, imageBase: string): string {
  if (value === null || value === undefined) return "";
  if (field === "presentAddress" || field === "permanentAddress") return address(value);
  if (field === "profileImage") return pictureUrl(imageBase, value) ?? "";
  if (DATE_FIELDS.includes(field)) return instant(value);
  return str(value).trim();
}

const kindOf = (field: ProfileField): ChangeKind =>
  field === "profileImage" ? "photo" : field === "gender" ? "gender" : DATE_FIELDS.includes(field) ? "date" : "text";

/** The fields the person asked to change: those with a requested value that differs from the current one. */
export function profileChanges(row: Raw, imageBase: string): ProfileChange[] {
  const changes: ProfileChange[] = [];
  for (const field of PROFILE_FIELDS) {
    const entry = row[field];
    if (typeof entry !== "object" || entry === null || !("requestedValue" in entry)) continue;
    const { currentValue, requestedValue } = entry as { currentValue?: unknown; requestedValue?: unknown };
    if (requestedValue === undefined) continue;
    const before = fieldValue(field, currentValue, imageBase);
    const after = fieldValue(field, requestedValue, imageBase);
    const same = kindOf(field) === "date" ? before.slice(0, 10) === after.slice(0, 10) : before === after;
    if (same) continue;
    changes.push({ field, kind: kindOf(field), before, after, ltr: LTR_FIELDS.includes(field) });
  }
  return changes;
}

export type ProfileRequest = {
  id: string;
  person: { id: string; name: string };
  site: { id: string; name: string } | null;
  createdAt: string;
  status: number | null;
  siteStatus: number | null;
  siteBy: string;
  companyStatus: number | null;
  companyBy: string;
  reason: string;
  changes: ProfileChange[];
};

export function toProfileRequest(value: unknown, imageBase: string): ProfileRequest {
  const row = obj(value);
  const person = ref(row.guardId);
  return {
    id: idOf(row),
    person: { id: person?.id ?? "", name: person?.name || str(obj(row.name).currentValue) },
    site: ref(row.siteManagementId),
    createdAt: instant(row.createdAt),
    status: num(row.status),
    siteStatus: num(row.siteStatus),
    siteBy: actor(row.siteActionBy),
    companyStatus: num(row.companyStatus),
    companyBy: actor(row.companyApprovedBy),
    reason: str(row.rejectionReason),
    changes: profileChanges(row, imageBase),
  };
}

/** The old portal's rule (and the server's): still open, waiting for the company, and the site step is done. */
export const canDecideProfile = (row: ProfileRequest) =>
  Boolean(row.id) &&
  row.status === PROFILE_STATUS.pending &&
  row.companyStatus === PROFILE_STATUS.pending &&
  (row.siteStatus === PROFILE_STATUS.approved || row.siteStatus === PROFILE_STATUS.escalated);

export function profileStatusLabel(status: number | null): Label {
  switch (status) {
    case PROFILE_STATUS.approved:
      return { tone: "success", key: "setup.requests.status.approved" };
    case PROFILE_STATUS.rejected:
      return { tone: "danger", key: "setup.requests.status.refused" };
    case PROFILE_STATUS.escalated:
      return { tone: "info", key: "setup.requests.status.escalated" };
    case PROFILE_STATUS.pending:
      return { tone: "pending", key: "setup.requests.status.pending" };
    default:
      return { tone: "neutral", key: "setup.requests.status.none" };
  }
}

/** Dictionary key of a profile field's name. */
export const profileFieldKey = (field: ProfileField): MessageKey => `setup.profileRequests.fields.${field}`;

/* ---------------------------------------------------------------------------------------------- */
/* Refusing                                                                                       */
/* ---------------------------------------------------------------------------------------------- */

/** The old form's limits for refusing a delete request (the server only asks for a reason). */
export const DELETE_REASON_MIN = 3;
export const DELETE_REASON_MAX = 500;
/** actionProfileUpdateRequestValidator: 10 to 250 characters. */
export const PROFILE_REASON_MIN = 10;
export const PROFILE_REASON_MAX = 250;

export const deleteRefuseSchema = z.object({
  rejectReason: z.string().trim().min(1, "setup.requests.errors.reasonRequired").min(DELETE_REASON_MIN, "setup.deleteRequests.errors.reasonLength").max(DELETE_REASON_MAX, "setup.deleteRequests.errors.reasonLength"),
});

export const profileRefuseSchema = z.object({
  rejectionReason: z.string().trim().min(1, "setup.requests.errors.reasonRequired").min(PROFILE_REASON_MIN, "setup.profileRequests.errors.reasonLength").max(PROFILE_REASON_MAX, "setup.profileRequests.errors.reasonLength"),
});
