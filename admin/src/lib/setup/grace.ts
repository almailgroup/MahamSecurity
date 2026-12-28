/**
 * Attendance grace (/grace-config) and employee groups (/guard-groups): how late someone may check
 * in and how early they may check out without it counting. A person's own grace comes first, then
 * their group's, then their site's, then the company default (graceConfigService). Two tracks:
 * employees (5) and site supervisors (8). The ranges are the server's (graceConfigValidator,
 * guardGroupValidator). Pure.
 */
import { z } from "zod";

import { cleanSearch, firstParam, isObjectId, readLimit, readPage, type SearchParams } from "@/lib/companies/list";
import { searchPattern } from "@/lib/team/list-params";
import { readWorkforce, WORKFORCE_TYPE, type Workforce } from "@/lib/time/model";
import { arr, idOf, num, obj, str } from "@/lib/time/read";

import { wholeNumber } from "./numbers";

export const GRACE_MIN = 0;
export const GRACE_MAX = 240;
export const GROUP_NAME_MAX = 100;
export const GROUP_DESCRIPTION_MAX = 500;
export const GROUP_MEMBERS_MAX = 500;

export type GraceScope = "COMPANY" | "SITE" | "GROUP" | "GUARD";
export type Grace = { late: number; early: number };
export type GraceRule = Grace & { id: string; scope: GraceScope; targetId: string; targetName: string };

const scopeOf = (value: unknown): GraceScope => {
  const text = str(value);
  return text === "SITE" || text === "GROUP" || text === "GUARD" ? text : "COMPANY";
};
const minutes = (value: unknown) => num(value) ?? 0;

export function toGraceRule(value: unknown): GraceRule {
  const row = obj(value);
  const scope = scopeOf(row.scopeType);
  const target = scope === "SITE" ? row.siteManagmentId : scope === "GROUP" ? row.guardGroupId : scope === "GUARD" ? row.guardId : null;
  return { id: idOf(row), scope, late: minutes(row.lateCheckInTime), early: minutes(row.earlyCheckOutTime), targetId: idOf(target), targetName: str(obj(target).name) };
}

export const toGraceRules = (data: unknown): GraceRule[] => arr(data).map(toGraceRule).filter((rule) => rule.id);

/** GET /grace-config/baseline: the company default, or the system default when none is saved. */
export type GraceBaseline = Grace & { configId: string; source: "COMPANY" | "DEFAULT" };

export function toBaseline(data: unknown): GraceBaseline {
  const row = obj(data);
  return { configId: idOf(row.configId), late: minutes(row.lateCheckInTime), early: minutes(row.earlyCheckOutTime), source: str(row.sourceType) === "COMPANY" ? "COMPANY" : "DEFAULT" };
}

export type GraceGroup = {
  id: string;
  name: string;
  description: string;
  memberIds: string[];
  memberCount: number;
  rule: (Grace & { id: string }) | null;
};

export function toGraceGroup(value: unknown): GraceGroup {
  const row = obj(value);
  const rule = obj(row.graceConfig);
  const members = arr(row.members);
  const memberIds = (members.length > 0 ? members : arr(row.guardIds)).map(idOf).filter(Boolean);
  return {
    id: idOf(row),
    name: str(row.name),
    description: str(row.description),
    memberIds,
    memberCount: num(row.memberCount) ?? memberIds.length,
    rule: idOf(rule) ? { id: idOf(rule), late: minutes(rule.lateCheckInTime), early: minutes(rule.earlyCheckOutTime) } : null,
  };
}

export type GroupMember = { id: string; name: string; number: string; email: string };

/** GET /guard-groups/:id: the group with its members (name, email, employee number). */
export function toGroupDetails(data: unknown): GraceGroup & { members: GroupMember[] } {
  const row = obj(data);
  return {
    ...toGraceGroup(row),
    members: arr(row.members)
      .map((entry) => {
        const person = obj(entry);
        return { id: idOf(person), name: str(person.name), number: str(person.guardNumber), email: str(person.email) };
      })
      .filter((person) => person.id),
  };
}

/** GET /guard-groups/assignments: which group each person is in (a person is in one group at most). */
export function toAssignments(data: unknown): Map<string, { groupId: string; groupName: string }> {
  return new Map(
    arr(data).map((entry) => {
      const row = obj(entry);
      return [str(row.guardId), { groupId: str(row.groupId), groupName: str(row.groupName) }] as const;
    }),
  );
}

export type GraceSource = "GUARD" | "GROUP" | "SITE" | "COMPANY" | "DEFAULT";

/** GET /grace-config/resolve/:guardId: the grace that applies to one person, and where it comes from. */
export type GracePreview = Grace & {
  source: GraceSource;
  sourceName: string;
  personName: string;
  groupName: string;
  siteName: string;
  /** Where the site came from: today's schedule, the person's profile, or none. */
  siteSource: "SCHEDULE" | "PROFILE" | "NONE";
};

export function toGracePreview(data: unknown): GracePreview {
  const row = obj(data);
  const source = str(row.sourceType);
  return {
    late: minutes(row.lateCheckInTime),
    early: minutes(row.earlyCheckOutTime),
    source: source === "GUARD" || source === "GROUP" || source === "SITE" || source === "COMPANY" ? source : "DEFAULT",
    sourceName: str(row.sourceName),
    personName: str(row.guardName),
    groupName: str(row.groupName),
    siteName: str(row.siteName),
    siteSource: str(row.siteSource) === "SCHEDULE" ? "SCHEDULE" : str(row.siteSource) === "PROFILE" ? "PROFILE" : "NONE",
  };
}

const graceRange = { min: GRACE_MIN, max: GRACE_MAX, rangeKey: "setup.ranges.m0to240" } as const;

export const graceSchema = z.object({ late: wholeNumber(graceRange), early: wholeNumber(graceRange) });

export const groupSchema = z.object({
  name: z.string().trim().min(1, "setup.grace.errors.groupName").max(GROUP_NAME_MAX, "setup.grace.errors.groupName"),
  description: z.string().trim().max(GROUP_DESCRIPTION_MAX, "setup.grace.errors.groupDescription").optional(),
});

/** Adding one person to a group. */
export const memberSchema = z.object({ personId: z.string().regex(/^[a-f0-9]{24}$/i, "setup.grace.groups.errors.person") });

/* The page's views and filters ----------------------------------------------------------------- */

export const GRACE_VIEWS = ["company", "sites", "groups", "people", "check"] as const;
export type GraceView = (typeof GRACE_VIEWS)[number];

export type GraceFilters = { view: GraceView; workforce: Workforce; search: string; page: number; limit: number; person: string };

export function readGraceFilters(params: SearchParams): GraceFilters {
  const view = firstParam(params.view);
  const workforce = readWorkforce(firstParam(params.workforce));
  return {
    view: (GRACE_VIEWS as readonly string[]).includes(view) ? (view as GraceView) : "company",
    workforce,
    search: cleanSearch(firstParam(params.search)),
    page: readPage(firstParam(params.page)),
    limit: readLimit(firstParam(params.limit)),
    person: isObjectId(firstParam(params.person)) ? firstParam(params.person) : "",
  };
}

/**
 * The list behind a view: sites (GET /site/site-list), groups (GET /guard-groups) or people (GET
 * /gaurd/guard-list or /site-supervisor/list). The old page sends `isPermission=true` on the site
 * and people lists, so staff with grace permissions see them.
 */
export function graceListQuery(filters: GraceFilters) {
  const search = filters.search ? searchPattern(filters.search) : undefined;
  if (filters.view === "groups") return { page: filters.page, limit: filters.limit, search: filters.search || undefined, assigneeUserType: WORKFORCE_TYPE[filters.workforce] };
  // The old page lists active site supervisors only.
  return { page: filters.page, limit: filters.limit, search, isPermission: true, ...(filters.view === "people" && filters.workforce === "supervisor" ? { isActive: 1 } : {}) };
}

/** A row of the employee or site supervisor list, as the grace lists need it. */
export type GracePerson = { id: string; name: string; number: string; site: string };

export function toGracePerson(value: unknown): GracePerson {
  const row = obj(value);
  const inner = obj(row.guard ?? row.supervisor);
  return { id: idOf(row), name: str(row.name), number: str(inner.guardNumber ?? inner.supervisorNumber), site: str(obj(row.siteDetails).name) };
}

/** A row of the site list. */
export const toGraceSite = (value: unknown) => {
  const row = obj(value);
  return { id: idOf(row), name: str(row.name), active: num(row.isActive) !== 2 };
};
