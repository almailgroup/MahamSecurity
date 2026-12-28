/**
 * Incident reports (inventory-company-ops §1): the rows the backend sends, the list's filters
 * and query, the forms with the server's limits, and who may reply, assign or change a report
 * (the old portal's rules, which match the server's checks). Pure, so tests can check it.
 */
import { z } from "zod";

import { cleanSearch, firstParam, isObjectId, readLimit, readPage, type SearchParams } from "@/lib/companies/list";
import { isoDay } from "@/lib/companies/dates";
import { searchPattern } from "@/lib/team/list-params";
import type { MessageKey } from "@/i18n/types";
import { arr, idOf, instant, num, obj, str } from "@/lib/time/read";

import { HHMM, localText, OBJECT_ID, person, toFiles, type OpsFile, type Ref } from "./common";

export const INCIDENT_STATUSES = ["pending", "underInvestigation", "close"] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

/** Who filed it: the backend's creator types (reportType). */
export const FILED_BY = { employee: 5, site: 6, supervisor: 8 } as const;
export type FiledBy = keyof typeof FILED_BY;
const FILED_KEYS = Object.keys(FILED_BY) as FiledBy[];

export const readStatus = (value: unknown): IncidentStatus => {
  const text = str(value);
  return (INCIDENT_STATUSES as readonly string[]).includes(text) ? (text as IncidentStatus) : "pending";
};

export type IncidentReply = { action: IncidentStatus; text: string; files: OpsFile[]; at: string };

export type Incident = {
  id: string;
  subject: string;
  description: string;
  type: Ref | null;
  filedBy: FiledBy;
  createdById: string;
  site: Ref | null;
  supervisor: Ref | null;
  employee: Ref | null;
  /** When it happened (ISO), or "" for old reports. */
  happenedAt: string;
  createdAt: string;
  status: IncidentStatus;
  siteStatus: IncidentStatus;
  companyReplies: IncidentReply[];
  siteReplies: IncidentReply[];
  /** 4: a company role; 6: site management. */
  assignType: 4 | 6 | null;
  assignedTo: string[];
  assignedUsers: Ref[];
  assignedRole: Ref | null;
  files: OpsFile[];
  address: string;
  lat: number | null;
  lng: number | null;
};

const replies = (value: unknown, imageBase: string): IncidentReply[] =>
  arr(value).map((entry) => {
    const row = obj(entry);
    return { action: readStatus(row.action), text: str(row.response), files: toFiles(row.document, imageBase), at: instant(row.createdAt ?? row.updatedAt) };
  });

function filedByOf(row: Record<string, unknown>): FiledBy {
  const type = num(row.createdByType ?? row.reportType);
  return FILED_KEYS.find((key) => FILED_BY[key] === type) ?? "employee";
}

/** One row of GET /incident-report/list-incident-reports or get-incident-report-details. */
export function toIncident(value: unknown, imageBase: string, lang: string): Incident {
  const row = obj(value);
  const kind = obj(row.incidentTypeId);
  const typeName = localText(kind.title, lang);
  const role = obj(row.assignedToRoleData);
  const coordinates = arr(obj(row.location).coordinates);
  const lng = num(coordinates[0]);
  const lat = num(coordinates[1]);
  const assignType = num(row.assignType);
  return {
    id: idOf(row),
    subject: str(row.subject),
    description: str(row.description),
    type: idOf(kind) || typeName ? { id: idOf(row.incidentTypeId), name: typeName } : null,
    filedBy: filedByOf(row),
    createdById: idOf(row.createdById),
    site: person(row.siteManagementId),
    supervisor: person(row.siteSupervisorId),
    employee: person(row.guardId),
    happenedAt: instant(row.incidentDate),
    createdAt: instant(row.createdAt),
    status: readStatus(row.status),
    siteStatus: readStatus(row.siteStatus),
    companyReplies: replies(row.companyResponse, imageBase),
    siteReplies: replies(row.siteResponse, imageBase),
    assignType: assignType === 4 || assignType === 6 ? assignType : null,
    assignedTo: arr(row.assignedTo).map(idOf).filter(Boolean),
    assignedUsers: arr(row.assignedToUsers).map(person).filter((entry): entry is Ref => Boolean(entry?.name)),
    assignedRole: idOf(role) ? { id: idOf(role), name: str(role.roleName) } : idOf(row.assignedToRoleId) ? { id: idOf(row.assignedToRoleId), name: "" } : null,
    files: toFiles(row.document, imageBase),
    address: str(obj(row.address).fullAddress),
    lat: lat !== null && lng !== null && (lat !== 0 || lng !== 0) ? lat : null,
    lng: lat !== null && lng !== null && (lat !== 0 || lng !== 0) ? lng : null,
  };
}

/* ------------------------------------------------------------------------------------------ */
/* Who may do what                                                                            */
/* ------------------------------------------------------------------------------------------ */

export type Me = { id: string; userType: number; roleId: string };

const lastOf = <T>(list: T[]): T | undefined => list[list.length - 1];

/** The company closed it (its status, or its last company reply). Nobody can reply after that. */
export const closedByCompany = (row: Incident) => row.status === "close" || lastOf(row.companyReplies)?.action === "close";

export const isAssigned = (row: Incident) => row.assignType !== null || row.assignedTo.length > 0 || Boolean(row.assignedRole);

/** The site this report belongs to is the one site management signed in as, or it was given to it by name. */
const givenToSite = (row: Incident, me: Me) => row.assignType === 6 && (row.assignedTo.includes(me.id) || row.site?.id === me.id);

/**
 * Who answers as the company:
 * - the company, unless it gave the report to site management; once given to a role, only that
 *   role's people (by name, or the whole role) — the server answers `Assigned_role_response_only`;
 * - site management, on reports the company gave to it (it answers as the company).
 */
export function canReply(row: Incident, me: Me): boolean {
  if (closedByCompany(row)) return false;
  if (me.userType === 6) return givenToSite(row, me);
  if (row.assignType === 6) return false;
  if (!isAssigned(row)) return true;
  if (row.assignedTo.includes(me.id)) return true;
  return row.assignedTo.length === 0 && Boolean(me.roleId) && me.roleId === row.assignedRole?.id;
}

/** The first reply is "add"; later ones go to "update" (which also adds an entry). */
export const replyMode = (row: Incident): "add" | "update" => (row.companyReplies.length > 0 ? "update" : "add");

/** Assign once, while it is open (the old portal; reassigning is not offered there either). */
export const canAssign = (row: Incident) => !isAssigned(row) && !closedByCompany(row);

/** Site management cannot get a report it filed itself. */
export const canGiveToSite = (row: Incident) => row.filedBy !== "site";

/** Site management changes or deletes its own reports while neither side has acted. */
export const canChange = (row: Incident, me: Me) =>
  me.userType === 6 && row.filedBy === "site" && row.createdById === me.id && row.status === "pending" && row.siteStatus === "pending";

/* ------------------------------------------------------------------------------------------ */
/* The list                                                                                   */
/* ------------------------------------------------------------------------------------------ */

type Params = SearchParams | Record<string, string | undefined>;
const param = (params: Params, name: string) => firstParam(params[name]);
const id = (value: string) => (isObjectId(value) ? value : "");

export type IncidentFilters = {
  page: number;
  limit: number;
  search: string;
  filed: FiledBy | "";
  status: IncidentStatus | "";
  site: string;
  employee: string;
  supervisor: string;
  from: string;
  to: string;
};

export function readIncidentFilters(params: Params): IncidentFilters {
  const filed = param(params, "filed");
  const status = param(params, "status");
  return {
    page: readPage(param(params, "page")),
    limit: readLimit(param(params, "limit")),
    search: cleanSearch(param(params, "search")),
    filed: FILED_KEYS.includes(filed as FiledBy) ? (filed as FiledBy) : "",
    status: (INCIDENT_STATUSES as readonly string[]).includes(status) ? (status as IncidentStatus) : "",
    site: id(param(params, "site")),
    employee: id(param(params, "employee")),
    supervisor: id(param(params, "supervisor")),
    from: isoDay(param(params, "from")),
    to: isoDay(param(params, "to")),
  };
}

/** GET /incident-report/list-incident-reports. The search is escaped: the server builds a pattern from it. */
export function incidentQuery(filters: IncidentFilters, panel: "company" | "site") {
  return {
    page: filters.page,
    limit: filters.limit,
    search: filters.search ? searchPattern(filters.search) : undefined,
    reportType: filters.filed ? FILED_BY[filters.filed] : undefined,
    status: filters.status || undefined,
    siteId: panel === "company" && filters.site ? filters.site : undefined,
    guardId: filters.employee || undefined,
    siteSupervisorId: filters.filed === "supervisor" && filters.supervisor ? filters.supervisor : undefined,
    fromDate: filters.from || undefined,
    toDate: filters.to || undefined,
  };
}

/** GET /incident-report/export-incident-reports: the same filters; the server takes no status. */
export function incidentExportQuery(filters: IncidentFilters, panel: "company" | "site", format: "excel" | "pdf") {
  const query: Record<string, string | number | undefined> = { ...incidentQuery(filters, panel), exportType: format === "pdf" ? 2 : 1 };
  delete query.page;
  delete query.limit;
  delete query.status;
  return query;
}

/* ------------------------------------------------------------------------------------------ */
/* Forms (addIncidentReportValidator, addCompanyIncidentResponseValidator, assign…)            */
/* ------------------------------------------------------------------------------------------ */

export const SUBJECT_MIN = 2;
export const SUBJECT_MAX = 200;
export const DESCRIPTION_MIN = 5;
/** The old form's limit; the server has none. */
export const DESCRIPTION_MAX = 2000;
export const ADDRESS_MAX = 300;
/** The server asks for 2 characters at least; the old form stopped at 1000. */
export const REPLY_MIN = 2;
export const REPLY_MAX = 1000;
export const NOTES_MAX = 500;

const text = z.string().default("");
type Ctx = z.RefinementCtx;
const add = (ctx: Ctx, path: string, message: MessageKey) => ctx.addIssue({ code: "custom", message, path: [path] });

/** File and edit a report. `now` is the company's day and time: a time in the future is refused. */
export function incidentSchema(now: { day: string; time: string }) {
  return z
    .object({ typeId: text, date: text, time: text, subject: text, description: text, address: text, lat: text, lng: text })
    .superRefine((value, ctx) => {
      if (!OBJECT_ID.test(value.typeId)) add(ctx, "typeId", "ops.incidents.errors.type");
      const day = isoDay(value.date);
      if (!day) add(ctx, "date", "ops.incidents.errors.date");
      else if (day > now.day) add(ctx, "date", "ops.incidents.errors.future");
      if (!HHMM.test(value.time)) add(ctx, "time", "ops.incidents.errors.time");
      else if (day && day === now.day && value.time > now.time) add(ctx, "time", "ops.incidents.errors.future");
      const subject = value.subject.trim();
      if (!subject) add(ctx, "subject", "ops.incidents.errors.subject");
      else if (subject.length < SUBJECT_MIN || subject.length > SUBJECT_MAX) add(ctx, "subject", "ops.incidents.errors.subjectLength");
      const description = value.description.trim();
      if (!description) add(ctx, "description", "ops.incidents.errors.description");
      else if (description.length < DESCRIPTION_MIN || description.length > DESCRIPTION_MAX) add(ctx, "description", "ops.incidents.errors.descriptionLength");
      if (value.address.trim().length > ADDRESS_MAX) add(ctx, "address", "ops.incidents.errors.address");
      const hasLat = value.lat.trim() !== "";
      const hasLng = value.lng.trim() !== "";
      if (hasLat !== hasLng) add(ctx, hasLat ? "lng" : "lat", "ops.incidents.errors.bothCoordinates");
      if (hasLat) {
        const lat = Number(value.lat);
        if (!Number.isFinite(lat) || lat < -90 || lat > 90) add(ctx, "lat", "ops.incidents.errors.lat");
      }
      if (hasLng) {
        const lng = Number(value.lng);
        if (!Number.isFinite(lng) || lng < -180 || lng > 180) add(ctx, "lng", "ops.incidents.errors.lng");
      }
    });
}
export type IncidentValues = z.infer<ReturnType<typeof incidentSchema>>;

export const replySchema = z.object({ action: text, response: text }).superRefine((value, ctx) => {
  if (value.action !== "underInvestigation" && value.action !== "close") add(ctx, "action", "ops.incidents.errors.action");
  const response = value.response.trim();
  if (!response) add(ctx, "response", "ops.incidents.errors.reply");
  else if (response.length < REPLY_MIN || response.length > REPLY_MAX) add(ctx, "response", "ops.incidents.errors.replyLength");
});

export const assignSchema = z.object({ assignType: text, roleId: text, site: text, notes: text }).superRefine((value, ctx) => {
  if (value.assignType !== "4" && value.assignType !== "6") add(ctx, "assignType", "ops.incidents.errors.assignType");
  if (value.assignType === "4" && !OBJECT_ID.test(value.roleId)) add(ctx, "roleId", "ops.incidents.errors.role");
  if (value.assignType === "6" && !OBJECT_ID.test(value.site)) add(ctx, "site", "ops.incidents.errors.site");
  if (value.notes.trim().length > NOTES_MAX) add(ctx, "notes", "ops.incidents.errors.notes");
});

/* Assignment history (GET /incident-report/incident-assignment-history) ---------------------- */

export type AssignmentEntry = { action: string; at: string; by: string; to: string[]; previous: string[]; role: string; notes: string };

export function toAssignmentHistory(data: unknown): AssignmentEntry[] {
  return arr(data)
    .map((entry) => {
      const row = obj(entry);
      const names = (value: unknown) => arr(value).map((item) => str(obj(item).name)).filter(Boolean);
      return {
        action: str(row.action),
        at: instant(row.createdAt),
        by: str(obj(row.assignedBy).name),
        to: names(row.assignedTo),
        previous: names(row.previousAssignee),
        role: str(row.assignedToRoleName),
        notes: str(row.assignmentNotes),
      };
    })
    .sort((a, b) => b.at.localeCompare(a.at));
}

/** GET /common/roles-list?module=incident-reports: only roles that may handle incidents. */
export function toIncidentRoles(data: unknown): Ref[] {
  return arr(data)
    .map((entry) => obj(entry))
    .filter((row) => row.hasIncidentReportPermission !== false)
    .map((row) => ({ id: idOf(row), name: str(row.roleName ?? row.name) }))
    .filter((row) => row.id && row.name);
}
