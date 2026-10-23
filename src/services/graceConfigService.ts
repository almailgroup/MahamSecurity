import { Types } from "mongoose";
import {
  AttendanceGraceConfig,
  ensureGraceConfigSiteManagmentField,
  normalizeGraceAssigneeUserType,
} from "../models/attendanceGraceConfigModel";
import { GuardGroupMember } from "../models/guardGroupMemberModel";
import { GuardGroup } from "../models/guardGroupModel";
import { User } from "../models/userModel";
import {
  DEFAULT_EARLY_CHECK_OUT_MINUTES,
  DEFAULT_LATE_CHECK_IN_MINUTES,
} from "../utils/constants/graceConfigConstants";
import { GraceScopeType, UserType } from "../utils/enum";
import {
  EffectiveGracePolicy,
  getCachedGraceConfig,
  invalidateCompanyGraceCache,
  setCachedGraceConfig,
} from "./graceConfigCacheService";

export interface ResolveGraceConfigParams {
  companyId: string | Types.ObjectId;
  guardId?: string | Types.ObjectId | null;
  siteManagmentId?: string | Types.ObjectId | null;
  /** Employee (GUARD) vs Site Supervisor track for Company/Site fallbacks */
  assigneeUserType?: number | null;
  skipCache?: boolean;
}

export interface GraceResolutionPreview extends EffectiveGracePolicy {
  sourceName?: string;
  guardName?: string;
  siteName?: string;
  groupName?: string;
  siteSource?: "SCHEDULE" | "PROFILE" | "NONE";
}

async function resolveAssigneeTrack(
  companyIdStr: string,
  guardIdStr: string | null,
  explicitType?: number | null
): Promise<number> {
  if (explicitType === UserType.SITE_SUPERVISOR || explicitType === UserType.GUARD) {
    return explicitType;
  }
  if (guardIdStr && Types.ObjectId.isValid(guardIdStr)) {
    const user = await User.findOne({
      _id: new Types.ObjectId(guardIdStr),
      companyId: new Types.ObjectId(companyIdStr),
      isDeleted: 0,
    })
      .select("userType")
      .lean<{ userType?: number }>();
    if (user?.userType === UserType.SITE_SUPERVISOR) return UserType.SITE_SUPERVISOR;
  }
  return UserType.GUARD;
}

export async function resolveGraceConfig(
  params: ResolveGraceConfigParams
): Promise<EffectiveGracePolicy> {
  await ensureGraceConfigSiteManagmentField();
  const companyIdStr = params.companyId.toString();
  const guardIdStr = params.guardId ? params.guardId.toString() : null;
  const siteManagmentIdStr = params.siteManagmentId ? params.siteManagmentId.toString() : null;
  const assigneeUserType = await resolveAssigneeTrack(
    companyIdStr,
    guardIdStr,
    params.assigneeUserType
  );

  // 1. Try cache
  if (!params.skipCache) {
    const cached = await getCachedGraceConfig(
      companyIdStr,
      guardIdStr,
      siteManagmentIdStr,
      assigneeUserType
    );
    if (cached) {
      return cached;
    }
  }

  const companyObjectId = new Types.ObjectId(companyIdStr);
  const now = new Date();

  const cacheWrite = async (result: EffectiveGracePolicy) => {
    if (!params.skipCache) {
      await setCachedGraceConfig(
        companyIdStr,
        guardIdStr,
        siteManagmentIdStr,
        result,
        assigneeUserType
      );
    }
  };

  // 2. Person-level override (Employee or Site Supervisor User._id on guardId)
  if (guardIdStr && Types.ObjectId.isValid(guardIdStr)) {
    const guardConfig = await AttendanceGraceConfig.findOne({
      companyId: companyObjectId,
      guardId: new Types.ObjectId(guardIdStr),
      scopeType: GraceScopeType.GUARD,
      isDeleted: false,
    }).lean();

    if (guardConfig) {
      const result: EffectiveGracePolicy = {
        lateCheckInTime: guardConfig.lateCheckInTime,
        earlyCheckOutTime: guardConfig.earlyCheckOutTime,
        sourceType: "GUARD",
        sourceId: guardIdStr,
        inherited: false,
        policyVersion: 1,
        resolvedAt: now,
      };
      await cacheWrite(result);
      return result;
    }

    // 3. Group override (Employee groups or Site Supervisor groups)
    const membership = await GuardGroupMember.findOne({
      companyId: companyObjectId,
      guardIds: new Types.ObjectId(guardIdStr),
      isDeleted: false,
    }).lean();

    if (membership && membership.guardGroupId) {
      const memberGroup = await GuardGroup.findOne({
        _id: membership.guardGroupId,
        companyId: companyObjectId,
        isDeleted: false,
      })
        .select("assigneeUserType")
        .lean<{ assigneeUserType?: number }>();

      const groupTrack =
        Number(memberGroup?.assigneeUserType) === UserType.SITE_SUPERVISOR
          ? UserType.SITE_SUPERVISOR
          : UserType.GUARD;

      if (groupTrack === assigneeUserType) {
        const groupConfig = await AttendanceGraceConfig.findOne({
          companyId: companyObjectId,
          guardGroupId: membership.guardGroupId,
          scopeType: GraceScopeType.GROUP,
          isDeleted: false,
        }).lean();

        if (groupConfig) {
          const result: EffectiveGracePolicy = {
            lateCheckInTime: groupConfig.lateCheckInTime,
            earlyCheckOutTime: groupConfig.earlyCheckOutTime,
            sourceType: "GROUP",
            sourceId: membership.guardGroupId.toString(),
            inherited: true,
            policyVersion: 1,
            resolvedAt: now,
          };
          await cacheWrite(result);
          return result;
        }
      }
    }
  }

  // 4. Site-level override for this assignee track
  if (siteManagmentIdStr && Types.ObjectId.isValid(siteManagmentIdStr)) {
    const siteConfig = await AttendanceGraceConfig.findOne({
      companyId: companyObjectId,
      siteManagmentId: new Types.ObjectId(siteManagmentIdStr),
      scopeType: GraceScopeType.SITE,
      assigneeUserType,
      isDeleted: false,
    }).lean();

    if (siteConfig) {
      const result: EffectiveGracePolicy = {
        lateCheckInTime: siteConfig.lateCheckInTime,
        earlyCheckOutTime: siteConfig.earlyCheckOutTime,
        sourceType: "SITE",
        sourceId: siteManagmentIdStr,
        inherited: true,
        policyVersion: 1,
        resolvedAt: now,
      };
      await cacheWrite(result);
      return result;
    }
  }

  // 5. Company default for this assignee track
  const companyConfig = await AttendanceGraceConfig.findOne({
    companyId: companyObjectId,
    scopeType: GraceScopeType.COMPANY,
    assigneeUserType,
    isDeleted: false,
  }).lean();

  if (companyConfig) {
    const result: EffectiveGracePolicy = {
      lateCheckInTime: companyConfig.lateCheckInTime,
      earlyCheckOutTime: companyConfig.earlyCheckOutTime,
      sourceType: "COMPANY",
      sourceId: companyIdStr,
      inherited: true,
      policyVersion: 1,
      resolvedAt: now,
    };
    await cacheWrite(result);
    return result;
  }

  const result: EffectiveGracePolicy = {
    lateCheckInTime: DEFAULT_LATE_CHECK_IN_MINUTES,
    earlyCheckOutTime: DEFAULT_EARLY_CHECK_OUT_MINUTES,
    sourceType: "DEFAULT",
    sourceId: null,
    inherited: true,
    policyVersion: 1,
    resolvedAt: now,
  };

  await cacheWrite(result);
  return result;
}

/**
 * Preview helper for admin UI: includes resolved names (Guard, Group, Site, Source)
 */
export async function previewEffectiveGraceConfig(
  companyId: string | Types.ObjectId,
  guardId?: string | Types.ObjectId | null,
  siteManagmentId?: string | Types.ObjectId | null,
  assigneeUserType?: number | null
): Promise<GraceResolutionPreview> {
  const policy = await resolveGraceConfig({
    companyId,
    guardId,
    siteManagmentId,
    assigneeUserType,
    skipCache: true,
  });

  const preview: GraceResolutionPreview = {
    ...policy,
  };

  if (guardId && Types.ObjectId.isValid(String(guardId))) {
    const guardUser = await User.findById(guardId).select("name userType").lean();
    preview.guardName = guardUser?.name || "";

    const membership = await GuardGroupMember.findOne({
      companyId: new Types.ObjectId(String(companyId)),
      guardIds: new Types.ObjectId(String(guardId)),
      isDeleted: false,
    }).lean();

    if (membership?.guardGroupId) {
      const group = await GuardGroup.findById(membership.guardGroupId)
        .select("name assigneeUserType")
        .lean();
      preview.groupName = group?.name || "";
    }
  }

  if (siteManagmentId && Types.ObjectId.isValid(String(siteManagmentId))) {
    const siteUser = await User.findById(siteManagmentId).select("name").lean();
    preview.siteName = siteUser?.name || "";
  }

  if (policy.sourceType === "GUARD") {
    preview.sourceName = preview.guardName
      ? `${preview.guardName} (Individual)`
      : "Individual override";
  } else if (policy.sourceType === "GROUP") {
    preview.sourceName = preview.groupName ? `${preview.groupName} (Employee Group)` : "Employee Group";
  } else if (policy.sourceType === "SITE") {
    preview.sourceName = preview.siteName ? `${preview.siteName} (Site)` : "Site";
  } else if (policy.sourceType === "COMPANY") {
    preview.sourceName = "Company Default";
  } else {
    preview.sourceName = "System Default";
  }

  return preview;
}

function toObjectId(value: unknown) {
  if (!value) return null;
  const id = String(value);
  return Types.ObjectId.isValid(id) ? new Types.ObjectId(id) : null;
}

/** Soft-delete the grace row owned by a guard or site that is being deleted. */
export async function softDeleteGraceConfigsForOwner(params: {
  companyId: unknown;
  guardId?: unknown;
  siteManagmentId?: unknown;
  updatedBy?: unknown;
}) {
  const companyId = toObjectId(params.companyId);
  if (!companyId) return;

  await ensureGraceConfigSiteManagmentField();

  const filter: Record<string, unknown> = {
    companyId,
    isDeleted: false,
  };

  const guardId = toObjectId(params.guardId);
  const siteManagmentId = toObjectId(params.siteManagmentId);
  if (guardId) {
    filter.scopeType = GraceScopeType.GUARD;
    filter.guardId = guardId;
  } else if (siteManagmentId) {
    filter.scopeType = GraceScopeType.SITE;
    filter.siteManagmentId = siteManagmentId;
  } else {
    return;
  }

  const updatedBy = toObjectId(params.updatedBy);

  const result = await AttendanceGraceConfig.updateMany(filter, {
    $set: { isDeleted: true, updatedBy },
  });

  if (result.modifiedCount > 0) {
    await invalidateCompanyGraceCache(String(companyId));
  }
}

export { normalizeGraceAssigneeUserType };
