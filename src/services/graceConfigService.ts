import { Types } from "mongoose";
import { AttendanceGraceConfig, ensureGraceConfigSiteManagmentField } from "../models/attendanceGraceConfigModel";
import { GuardGroupMember } from "../models/guardGroupMemberModel";
import { GuardGroup } from "../models/guardGroupModel";
import { User } from "../models/userModel";
import {
  DEFAULT_EARLY_CHECK_OUT_MINUTES,
  DEFAULT_LATE_CHECK_IN_MINUTES,
} from "../utils/constants/graceConfigConstants";
import { GraceScopeType } from "../utils/enum";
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
  skipCache?: boolean;
}

export interface GraceResolutionPreview extends EffectiveGracePolicy {
  sourceName?: string;
  guardName?: string;
  siteName?: string;
  groupName?: string;
  siteSource?: "SCHEDULE" | "PROFILE" | "NONE";
}

export async function resolveGraceConfig(
  params: ResolveGraceConfigParams
): Promise<EffectiveGracePolicy> {
  await ensureGraceConfigSiteManagmentField();
  const companyIdStr = params.companyId.toString();
  const guardIdStr = params.guardId ? params.guardId.toString() : null;
  const siteManagmentIdStr = params.siteManagmentId ? params.siteManagmentId.toString() : null;

  // 1. Try cache
  if (!params.skipCache) {
    const cached = await getCachedGraceConfig(companyIdStr, guardIdStr, siteManagmentIdStr);
    if (cached) {
      return cached;
    }
  }

  const companyObjectId = new Types.ObjectId(companyIdStr);
  const now = new Date();

  // 2. Guard-level override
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
      if (!params.skipCache) {
        await setCachedGraceConfig(companyIdStr, guardIdStr, siteManagmentIdStr, result);
      }
      return result;
    }

    // 3. Guard Group override (1 guard can belong to only 1 group)
    const membership = await GuardGroupMember.findOne({
      companyId: companyObjectId,
      guardIds: new Types.ObjectId(guardIdStr),
      isDeleted: false,
    }).lean();

    if (membership && membership.guardGroupId) {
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
        if (!params.skipCache) {
          await setCachedGraceConfig(companyIdStr, guardIdStr, siteManagmentIdStr, result);
        }
        return result;
      }
    }
  }

  // 4. Site-level override
  if (siteManagmentIdStr && Types.ObjectId.isValid(siteManagmentIdStr)) {
    const siteConfig = await AttendanceGraceConfig.findOne({
      companyId: companyObjectId,
      siteManagmentId: new Types.ObjectId(siteManagmentIdStr),
      scopeType: GraceScopeType.SITE,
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
      if (!params.skipCache) {
        await setCachedGraceConfig(companyIdStr, guardIdStr, siteManagmentIdStr, result);
      }
      return result;
    }
  }

  // 5. Company Default configuration
  const companyConfig = await AttendanceGraceConfig.findOne({
    companyId: companyObjectId,
    scopeType: GraceScopeType.COMPANY,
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
    if (!params.skipCache) {
      await setCachedGraceConfig(companyIdStr, guardIdStr, siteManagmentIdStr, result);
    }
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

  if (!params.skipCache) {
    await setCachedGraceConfig(companyIdStr, guardIdStr, siteManagmentIdStr, result);
  }
  return result;
}

/**
 * Preview helper for admin UI: includes resolved names (Guard, Group, Site, Source)
 */
export async function previewEffectiveGraceConfig(
  companyId: string | Types.ObjectId,
  guardId?: string | Types.ObjectId | null,
  siteManagmentId?: string | Types.ObjectId | null
): Promise<GraceResolutionPreview> {
  const policy = await resolveGraceConfig({
    companyId,
    guardId,
    siteManagmentId,
    skipCache: true, // Preview always gets fresh database state
  });

  const preview: GraceResolutionPreview = {
    ...policy,
  };

  if (guardId && Types.ObjectId.isValid(String(guardId))) {
    const guardUser = await User.findById(guardId).select("name").lean();
    preview.guardName = guardUser?.name || "";

    const membership = await GuardGroupMember.findOne({
      companyId: new Types.ObjectId(String(companyId)),
      guardIds: new Types.ObjectId(String(guardId)),
      isDeleted: false,
    }).lean();

    if (membership?.guardGroupId) {
      const group = await GuardGroup.findById(membership.guardGroupId).select("name").lean();
      preview.groupName = group?.name || "";
    }
  }

  if (siteManagmentId && Types.ObjectId.isValid(String(siteManagmentId))) {
    const siteUser = await User.findById(siteManagmentId).select("name").lean();
    preview.siteName = siteUser?.name || "";
  }

  if (policy.sourceType === "GUARD") {
    preview.sourceName = preview.guardName ? `${preview.guardName} (Individual Guard)` : "Individual Guard";
  } else if (policy.sourceType === "GROUP") {
    preview.sourceName = preview.groupName ? `${preview.groupName} (Guard Group)` : "Guard Group";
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
