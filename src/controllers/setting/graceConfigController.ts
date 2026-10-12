import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { Types } from "mongoose";
import { AttendanceGraceConfig, ensureGraceConfigSiteManagmentField } from "../../models/attendanceGraceConfigModel";
import { Guard } from "../../models/guardModel";
import { GuardGroup } from "../../models/guardGroupModel";
import { User } from "../../models/userModel";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { getCompanyId } from "../../utils/helper/userHelper";
import { GraceScopeType, UserType } from "../../utils/enum";
import { invalidateCompanyGraceCache } from "../../services/graceConfigCacheService";
import { previewEffectiveGraceConfig, resolveGraceConfig } from "../../services/graceConfigService";
import { findScheduleTheGuardOpens } from "../../utils/helper/attendanceGraceHelper";

function graceTargetFilter(
  companyId: Types.ObjectId,
  scopeType: GraceScopeType,
  target: { guardId?: unknown; guardGroupId?: unknown; siteManagmentId?: unknown }
) {
  const filter: any = {
    companyId,
    scopeType,
    isDeleted: false,
  };
  if (scopeType === GraceScopeType.SITE && target.siteManagmentId) {
    filter.siteManagmentId = new Types.ObjectId(String(target.siteManagmentId));
  }
  if (scopeType === GraceScopeType.GROUP && target.guardGroupId) {
    filter.guardGroupId = new Types.ObjectId(String(target.guardGroupId));
  }
  if (scopeType === GraceScopeType.GUARD && target.guardId) {
    filter.guardId = new Types.ObjectId(String(target.guardId));
  }
  return filter;
}

function sendExistingGraceRule(req: Request, res: Response, existing: { _id: unknown; lateCheckInTime: number; earlyCheckOutTime: number }) {
  return res.status(StatusCodes.CONFLICT).send({
    error: req.t("setting.grace_already_exists"),
    existingId: String(existing._id),
    lateCheckInTime: existing.lateCheckInTime,
    earlyCheckOutTime: existing.earlyCheckOutTime,
  });
}

function parseObjectIdList(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return [];
  return value
    .split(",")
    .map((part) => part.trim())
    .filter((part) => Types.ObjectId.isValid(part))
    .slice(0, 100)
    .map((part) => new Types.ObjectId(part));
}

async function getGraceConfigs(req: Request, res: Response) {
  try {
    const companyId = await getCompanyId(req);
    await ensureGraceConfigSiteManagmentField();
    const { scopeType, siteManagmentId, guardGroupId, guardId, page = 1, limit = 10 } = req.query;
    const siteManagmentIds = parseObjectIdList(req.query.siteManagmentIds);
    const guardIds = parseObjectIdList(req.query.guardIds);

    const filter: any = {
      companyId: new Types.ObjectId(String(companyId)),
      isDeleted: false,
    };

    if (scopeType && Object.values(GraceScopeType).includes(scopeType as GraceScopeType)) {
      filter.scopeType = scopeType;
    }
    if (siteManagmentId && Types.ObjectId.isValid(String(siteManagmentId))) {
      filter.siteManagmentId = new Types.ObjectId(String(siteManagmentId));
    }
    if (guardGroupId && Types.ObjectId.isValid(String(guardGroupId))) {
      filter.guardGroupId = new Types.ObjectId(String(guardGroupId));
    }
    if (guardId && Types.ObjectId.isValid(String(guardId))) {
      filter.guardId = new Types.ObjectId(String(guardId));
    }
    if (siteManagmentIds.length > 0) {
      filter.scopeType = GraceScopeType.SITE;
      filter.siteManagmentId = { $in: siteManagmentIds };
    }
    if (guardIds.length > 0) {
      filter.scopeType = GraceScopeType.GUARD;
      filter.guardId = { $in: guardIds };
    }

    const scopedToIds = siteManagmentIds.length > 0 || guardIds.length > 0;
    const pageNum = scopedToIds ? 1 : Math.max(1, Number(page) || 1);
    const limitNum = scopedToIds
      ? Math.max(siteManagmentIds.length, guardIds.length, 1)
      : Math.min(100, Math.max(1, Number(limit) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [configs, total] = await Promise.all([
      AttendanceGraceConfig.find(filter)
        .populate("guardId", "name email mobile")
        .populate("siteManagmentId", "name email mobile")
        .populate("guardGroupId", "name description")
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      AttendanceGraceConfig.countDocuments(filter),
    ]);

    return preparePaginationResponse(
      StatusCodes.OK,
      req,
      res,
      configs,
      {
        page: pageNum,
        perPage: limitNum,
        total,
      }
    );
  } catch (error: any) {
    console.error("Error getting grace configs:", error);
    return prepareErrorResponse(req, res, "error.internal_server_error", StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

async function createGraceConfig(req: Request, res: Response) {
  try {
    const companyId = await getCompanyId(req);
    const userId = req.user?._id;
    await ensureGraceConfigSiteManagmentField();
    const { scopeType, lateCheckInTime, earlyCheckOutTime, guardId, guardGroupId, siteManagmentId } = req.body;

    const companyObjectId = new Types.ObjectId(String(companyId));

    // Validate cross-company entity ownership
    if (scopeType === GraceScopeType.SITE && siteManagmentId) {
      const site = await User.findOne({
        _id: new Types.ObjectId(String(siteManagmentId)),
        companyId: companyObjectId,
        userType: UserType.SITE_MANAGEMENT,
        isDeleted: 0,
      });
      if (!site) {
        return prepareErrorResponse(req, res, "setting.grace_site_not_found", StatusCodes.NOT_FOUND);
      }
    } else if (scopeType === GraceScopeType.GUARD && guardId) {
      const guard = await User.findOne({
        _id: new Types.ObjectId(String(guardId)),
        companyId: companyObjectId,
        userType: UserType.GUARD,
        isDeleted: 0,
      });
      if (!guard) {
        return prepareErrorResponse(req, res, "setting.grace_guard_not_found", StatusCodes.NOT_FOUND);
      }
    } else if (scopeType === GraceScopeType.GROUP && guardGroupId) {
      const group = await GuardGroup.findOne({
        _id: new Types.ObjectId(String(guardGroupId)),
        companyId: companyObjectId,
        isDeleted: false,
      });
      if (!group) {
        return prepareErrorResponse(req, res, "setting.grace_group_not_found", StatusCodes.NOT_FOUND);
      }
    }

    const existing = await AttendanceGraceConfig.findOne(
      graceTargetFilter(companyObjectId, scopeType, { guardId, guardGroupId, siteManagmentId })
    );
    if (existing) {
      return sendExistingGraceRule(req, res, existing);
    }

    const newConfig = await AttendanceGraceConfig.create({
      companyId: companyObjectId,
      scopeType,
      lateCheckInTime,
      earlyCheckOutTime,
      guardId: guardId ? new Types.ObjectId(String(guardId)) : null,
      guardGroupId: guardGroupId ? new Types.ObjectId(String(guardGroupId)) : null,
      siteManagmentId: siteManagmentId ? new Types.ObjectId(String(siteManagmentId)) : null,
      createdBy: userId ? new Types.ObjectId(String(userId)) : null,
      updatedBy: userId ? new Types.ObjectId(String(userId)) : null,
      isDeleted: false,
    });

    await invalidateCompanyGraceCache(String(companyId));

    return prepareSuccessResponse(
      StatusCodes.CREATED,
      req,
      res,
      "setting.grace_config_created",
      newConfig
    );
  } catch (error: any) {
    console.error("Error creating grace config:", error);
    if (error?.code === 11000) {
      try {
        const companyObjectId = new Types.ObjectId(String(await getCompanyId(req)));
        const existing = await AttendanceGraceConfig.findOne(
          graceTargetFilter(companyObjectId, req.body?.scopeType, req.body || {})
        );
        if (existing) {
          return sendExistingGraceRule(req, res, existing);
        }
      } catch (lookupError) {
        console.error("Error looking up existing grace config:", lookupError);
      }
      return prepareErrorResponse(req, res, "setting.grace_already_exists", StatusCodes.CONFLICT);
    }
    return prepareErrorResponse(req, res, "error.internal_server_error", StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

async function updateGraceConfig(req: Request, res: Response) {
  try {
    const companyId = await getCompanyId(req);
    const userId = req.user?._id;
    const id = String(req.params.id);
    const { lateCheckInTime, earlyCheckOutTime } = req.body;

    if (!Types.ObjectId.isValid(id)) {
      return prepareErrorResponse(req, res, "setting.grace_invalid_config_id", StatusCodes.BAD_REQUEST);
    }

    const config = await AttendanceGraceConfig.findOne({
      _id: new Types.ObjectId(id),
      companyId: new Types.ObjectId(String(companyId)),
      isDeleted: false,
    });

    if (!config) {
      return prepareErrorResponse(req, res, "setting.grace_config_not_found", StatusCodes.NOT_FOUND);
    }

    if (lateCheckInTime !== undefined) config.lateCheckInTime = lateCheckInTime;
    if (earlyCheckOutTime !== undefined) config.earlyCheckOutTime = earlyCheckOutTime;
    if (userId) config.updatedBy = new Types.ObjectId(String(userId));

    await config.save();
    await invalidateCompanyGraceCache(String(companyId));

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "setting.grace_config_updated",
      config
    );
  } catch (error: any) {
    console.error("Error updating grace config:", error);
    return prepareErrorResponse(req, res, "error.internal_server_error", StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

async function deleteGraceConfig(req: Request, res: Response) {
  try {
    const companyId = await getCompanyId(req);
    const userId = req.user?._id;
    const id = String(req.params.id);

    if (!Types.ObjectId.isValid(id)) {
      return prepareErrorResponse(req, res, "setting.grace_invalid_config_id", StatusCodes.BAD_REQUEST);
    }

    const config = await AttendanceGraceConfig.findOne({
      _id: new Types.ObjectId(id),
      companyId: new Types.ObjectId(String(companyId)),
      isDeleted: false,
    });

    if (!config) {
      return prepareErrorResponse(req, res, "setting.grace_config_not_found", StatusCodes.NOT_FOUND);
    }

    if (config.scopeType === GraceScopeType.COMPANY) {
      return prepareErrorResponse(
        req,
        res,
        "setting.grace_company_cannot_delete",
        StatusCodes.BAD_REQUEST
      );
    }

    config.isDeleted = true;
    if (userId) config.updatedBy = new Types.ObjectId(String(userId));
    await config.save();

    await invalidateCompanyGraceCache(String(companyId));

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "setting.grace_config_deleted"
    );
  } catch (error: any) {
    console.error("Error deleting grace config:", error);
    return prepareErrorResponse(req, res, "error.internal_server_error", StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

async function getCompanyGraceBaseline(req: Request, res: Response) {
  try {
    const companyId = await getCompanyId(req);
    const companyObjectId = new Types.ObjectId(String(companyId));
    const [config, resolved] = await Promise.all([
      AttendanceGraceConfig.findOne({
        companyId: companyObjectId,
        scopeType: GraceScopeType.COMPANY,
        isDeleted: false,
      })
        .select("_id lateCheckInTime earlyCheckOutTime")
        .lean(),
      resolveGraceConfig({ companyId: String(companyId), skipCache: true }),
    ]);

    return prepareSuccessResponse(StatusCodes.OK, req, res, "setting.grace_policy_preview_retrieved", {
      configId: config?._id || null,
      lateCheckInTime: config ? config.lateCheckInTime : resolved.lateCheckInTime,
      earlyCheckOutTime: config ? config.earlyCheckOutTime : resolved.earlyCheckOutTime,
      sourceType: config ? "COMPANY" : resolved.sourceType,
    });
  } catch (error: any) {
    console.error("Error getting company grace baseline:", error);
    return prepareErrorResponse(req, res, "error.internal_server_error", StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

async function resolvePreviewSite(
  companyId: string,
  guardUserId: string
): Promise<{ siteId: string | null; siteSource: "SCHEDULE" | "PROFILE" | "NONE" }> {
  const opened = await findScheduleTheGuardOpens({
    companyId,
    guardId: guardUserId,
  });
  if (opened) {
    return {
      siteId: opened.siteId,
      siteSource: opened.siteId ? ("SCHEDULE" as const) : ("NONE" as const),
    };
  }

  const profile = await Guard.findOne({ user: new Types.ObjectId(guardUserId) })
    .select("siteManagementId")
    .lean();
  if (profile?.siteManagementId) {
    return { siteId: String(profile.siteManagementId), siteSource: "PROFILE" as const };
  }

  return { siteId: null, siteSource: "NONE" as const };
}

async function previewGraceConfig(req: Request, res: Response) {
  try {
    const companyId = await getCompanyId(req);
    const guardId = String(req.params.guardId);

    if (!Types.ObjectId.isValid(guardId)) {
      return prepareErrorResponse(req, res, "setting.grace_invalid_guard_id", StatusCodes.BAD_REQUEST);
    }

    // Verify guard belongs to tenant
    const guard = await User.findOne({
      _id: new Types.ObjectId(guardId),
      companyId: new Types.ObjectId(String(companyId)),
      userType: UserType.GUARD,
      isDeleted: 0,
    });
    if (!guard) {
      return prepareErrorResponse(req, res, "setting.grace_guard_not_in_company", StatusCodes.NOT_FOUND);
    }

    const resolvedSite = await resolvePreviewSite(String(companyId), guardId);
    let siteId = resolvedSite.siteId;
    let siteSource = resolvedSite.siteSource;

    if (siteId) {
      const site = await User.findOne({
        _id: new Types.ObjectId(siteId),
        companyId: new Types.ObjectId(String(companyId)),
        userType: UserType.SITE_MANAGEMENT,
        isDeleted: 0,
      });
      if (!site) {
        siteId = null;
        siteSource = "NONE";
      }
    }

    const preview = await previewEffectiveGraceConfig(
      String(companyId),
      guardId,
      siteId || null,
    );

    const sourceLabels: Record<string, { plain: string; named: string; name?: string }> = {
      GUARD: {
        plain: "setting.grace_source_guard",
        named: "setting.grace_source_guard_named",
        name: preview.guardName,
      },
      GROUP: {
        plain: "setting.grace_source_group",
        named: "setting.grace_source_group_named",
        name: preview.groupName,
      },
      SITE: {
        plain: "setting.grace_source_site",
        named: "setting.grace_source_site_named",
        name: preview.siteName,
      },
      COMPANY: {
        plain: "setting.grace_source_company",
        named: "setting.grace_source_company",
      },
      DEFAULT: {
        plain: "setting.grace_source_default",
        named: "setting.grace_source_default",
      },
    };
    const sourceLabel = sourceLabels[preview.sourceType];
    if (sourceLabel) {
      preview.sourceName = sourceLabel.name
        ? req.t(sourceLabel.named, { name: sourceLabel.name })
        : req.t(sourceLabel.plain);
    }
    preview.siteSource = siteSource;

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "setting.grace_policy_preview_retrieved",
      preview
    );
  } catch (error: any) {
    console.error("Error previewing grace policy:", error);
    return prepareErrorResponse(req, res, "error.internal_server_error", StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

export default {
  getGraceConfigs,
  getCompanyGraceBaseline,
  createGraceConfig,
  updateGraceConfig,
  deleteGraceConfig,
  previewGraceConfig,
};
