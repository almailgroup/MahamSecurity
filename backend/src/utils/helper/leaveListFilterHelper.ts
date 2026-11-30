import { Types } from "mongoose";
import { LeaveApprovalStatus, LeaveStatus, UserType } from "../enum";
import { User } from "../../models/userModel";
import { Guard } from "../../models/guardModel";
import { getSiteSupervisorUserIdsForSite } from "./siteSupervisorHelper";

export const CLEARED_SITE_FILTER_VALUES = new Set(["", "all", "null", "undefined", "none"]);

export const getGuardUserIdsAssignedToSite = async (
  siteId: Types.ObjectId | string,
  companyId: Types.ObjectId | string
): Promise<Types.ObjectId[]> => {
  const assignedGuards = await Guard.find({
    siteManagementId: new Types.ObjectId(String(siteId)),
    companyId: new Types.ObjectId(String(companyId)),
  })
    .select("user")
    .lean();

  return assignedGuards
    .map((guard) => guard.user)
    .filter(Boolean)
    .map((id) => new Types.ObjectId(String(id)));
};

export const getGuardUserIdsAssignedToSites = async (
  siteIds: Array<Types.ObjectId | string>,
  companyId: Types.ObjectId | string
): Promise<Types.ObjectId[]> => {
  if (!siteIds.length) return [];
  const guardIdSets = await Promise.all(
    siteIds.map((siteId) => getGuardUserIdsAssignedToSite(siteId, companyId))
  );
  return [
    ...new Set(guardIdSets.flat().map((id) => String(id))),
  ].map((id) => new Types.ObjectId(id));
};

/** Guard + Site Supervisor user ids assigned to the given site(s). */
export const getLeaveSubjectUserIdsAssignedToSites = async (
  siteIds: Array<Types.ObjectId | string>,
  companyId: Types.ObjectId | string
): Promise<Types.ObjectId[]> => {
  if (!siteIds.length) return [];
  const [guardIds, ...ssIdSets] = await Promise.all([
    getGuardUserIdsAssignedToSites(siteIds, companyId),
    ...siteIds.map((siteId) => getSiteSupervisorUserIdsForSite(siteId, companyId)),
  ]);
  return [
    ...new Set([...guardIds, ...ssIdSets.flat()].map((id) => String(id))),
  ].map((id) => new Types.ObjectId(id));
};

/**
 * Company leave list filter `siteId` is a Site Management user id.
 */
export const resolveLeaveListSiteManagementFilterIds = async (
  siteIdParam: string | undefined,
  companyId: Types.ObjectId | string,
  userType: number
): Promise<Types.ObjectId[]> => {
  const trimmed = siteIdParam?.trim();
  const normalized = trimmed?.toLowerCase() ?? "";
  if (
    !trimmed ||
    CLEARED_SITE_FILTER_VALUES.has(normalized) ||
    !Types.ObjectId.isValid(trimmed) ||
    userType === UserType.SITE_SUPERVISOR ||
    userType === UserType.SITE_MANAGEMENT ||
    userType === UserType.GUARD
  ) {
    return [];
  }

  const siteManagementUser = await User.findOne({
    _id: new Types.ObjectId(trimmed),
    userType: UserType.SITE_MANAGEMENT,
    companyId: new Types.ObjectId(String(companyId)),
    isDeleted: 0,
  })
    .select("_id")
    .lean();

  if (!siteManagementUser) return [];

  return [new Types.ObjectId(String(siteManagementUser._id))];
};

/** @deprecated Use resolveLeaveListSiteManagementFilterIds */
export const resolveLeaveListSupervisorSiteFilterIds = resolveLeaveListSiteManagementFilterIds;

/** @deprecated Use resolveLeaveListSiteManagementFilterIds */
export const resolveLeaveListSiteFilterObjectId = async (
  siteIdParam: string | undefined,
  companyId: Types.ObjectId | string,
  userType: number
): Promise<Types.ObjectId | null> => {
  const ids = await resolveLeaveListSiteManagementFilterIds(siteIdParam, companyId, userType);
  return ids[0] ?? null;
};

export const buildLeaveListResolvedSiteIdMatchStage = (
  siteFilterIds: Types.ObjectId | Types.ObjectId[]
): Record<string, unknown> => {
  const ids = Array.isArray(siteFilterIds) ? siteFilterIds : [siteFilterIds];
  if (ids.length === 0) {
    return { $match: { _id: { $exists: false } } };
  }
  const resolvedFromScheduleOrGuard: Record<string, unknown> = {
    $ifNull: ["$latestSchedule.siteManagementId", "$guardProfile.siteManagementId"],
  };
  const ssSiteIds: Record<string, unknown> = {
    $ifNull: ["$siteSupervisorProfile.siteManagementIds", []],
  };

  if (ids.length === 1) {
    return {
      $match: {
        $expr: {
          $or: [
            { $eq: [resolvedFromScheduleOrGuard, ids[0]] },
            { $in: [ids[0], ssSiteIds] },
          ],
        },
      },
    };
  }
  return {
    $match: {
      $expr: {
        $or: [
          { $in: [resolvedFromScheduleOrGuard, ids] },
          {
            $gt: [
              {
                $size: {
                  $setIntersection: [ssSiteIds, ids],
                },
              },
              0,
            ],
          },
        ],
      },
    },
  };
};

/** Legacy overall leave status cancelled (LeaveStatus.CANCELED = 4). */
const CANCELLED_STATUS_FILTER = LeaveStatus.CANCELED;
/**
 * Actor-status (siteStatus/companyStatus) cancelled filter value.
 * Kept distinct from LeaveApprovalStatus.ESCALATED (= 4).
 */
export const LEAVE_ACTOR_CANCELLED_FILTER = 99;

export const parseOptionalLeaveStatusQuery = (value: unknown): number | undefined => {
  if (value == null || String(value).trim() === "") return undefined;
  const parsed = parseInt(String(value), 10);
  return Number.isNaN(parsed) ? undefined : parsed;
};

export const buildLeaveActorStatusMatch = (
  field: "siteStatus" | "companyStatus",
  filterValue: number
): Record<string, unknown> => {
  // Dedicated cancelled sentinel for actor-status filters (avoids clash with ESCALATED = 4).
  if (filterValue === LEAVE_ACTOR_CANCELLED_FILTER) {
    return { isCancelled: true };
  }

  if (filterValue === LeaveApprovalStatus.ESCALATED) {
    return {
      isCancelled: { $ne: true },
      [field]: LeaveApprovalStatus.ESCALATED,
    };
  }

  const legacyByApproval: Partial<Record<number, number>> = {
    [LeaveApprovalStatus.PENDING]: LeaveStatus.PENDING,
    [LeaveApprovalStatus.APPROVED]: LeaveStatus.APPROVED,
    [LeaveApprovalStatus.REJECTED]: LeaveStatus.REJECTED,
  };

  const legacyStatus = legacyByApproval[filterValue];
  if (legacyStatus == null) {
    return { [field]: filterValue };
  }

  return {
    isCancelled: { $ne: true },
    $or: [
      { [field]: filterValue },
      { [field]: { $exists: false }, status: legacyStatus },
    ],
  };
};

export const applyLeaveListStatusFilters = (
  matchFilter: Record<string, unknown>,
  options: {
    status?: number;
    siteStatus?: number;
    companyStatus?: number;
  }
) => {
  const conditions: Record<string, unknown>[] = [];

  if (options.siteStatus != null) {
    conditions.push(buildLeaveActorStatusMatch("siteStatus", options.siteStatus));
  }
  if (options.companyStatus != null) {
    conditions.push(buildLeaveActorStatusMatch("companyStatus", options.companyStatus));
  }

  if (conditions.length === 1) {
    Object.assign(matchFilter, conditions[0]);
  } else if (conditions.length > 1) {
    const existingAnd = Array.isArray(matchFilter.$and) ? matchFilter.$and : [];
    matchFilter.$and = [...existingAnd, ...conditions];
  }

  if (options.status != null && options.siteStatus == null && options.companyStatus == null) {
    if (
      options.status === CANCELLED_STATUS_FILTER ||
      options.status === LEAVE_ACTOR_CANCELLED_FILTER
    ) {
      matchFilter.isCancelled = true;
    } else {
      matchFilter.status = options.status;
    }
  }
};
