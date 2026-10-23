import { Request, Response } from "express";
import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import { Asset } from "../../models/assetModel";
import "../../models/assetCategoryModel";
import { AssetAssignmentBatch } from "../../models/assetAssignmentBatchModel";
import { AssetAssignmentLine } from "../../models/assetAssignmentLineModel";
import { AssetAssignmentHistory } from "../../models/assetAssignmentHistoryModel";
import {
  AssetAssignmentAction,
  AssetAssignmentBatchStatus,
  AssetAssignmentLineStatus,
  AssetAssignmentLevel,
  AssetCondition,
  AssetStatus,
  UserType,
} from "../../utils/enum";
import { getCompanyId } from "../../utils/helper/userHelper";
import {
  applyAssetHolders,
  ASSET_POPULATE,
  assertUniqueAssetFields,
  assertValidAssetCategory,
  canAssignBatch,
  canMutateCatalog,
  canReassignGuard,
  canUpdateAssetStatus,
  formatAssetDoc,
  getGuardProfile,
  getSiteGuardUserIds,
  getSiteManagementUser,
  getSiteUser,
  holderSnapshot,
  loadActiveAssignments,
  matchActiveAssignment,
  normalizeAssetPhotos,
  ObjectIdLike,
  refreshBatchStatus,
  ensureCompanyToSiteHolding,
  closeActiveCompanyToSiteHoldings,
  closeAllActiveHoldings,
  resolveReturnHolders,
  writeAssetHistory,
} from "../../utils/helper/assetHelper";
import { Guard } from "../../models/guardModel";
import { User } from "../../models/userModel";
import { getSiteSupervisorAssignedSiteIds } from "../../utils/helper/siteSupervisorHelper";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const routeParam = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value) || "";

const companyQuery = (companyId: ObjectIdLike) => ({
  companyId,
  isDeleted: 0,
});

const isCompanyActor = (userType: number) =>
  [UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType);

const assertCatalogAccess = (req: Request, res: Response) => {
  if (!canMutateCatalog(req.user.userType)) {
    return prepareErrorResponse(req, res, "asset.site_cannot_mutate", StatusCodes.FORBIDDEN);
  }
  return null;
};

const assertAssignAccess = (req: Request, res: Response) => {
  if (!canAssignBatch(req.user.userType)) {
    return prepareErrorResponse(req, res, "asset.unauthorized", StatusCodes.FORBIDDEN);
  }
  return null;
};

const assertStatusAccess = (req: Request, res: Response) => {
  if (!canUpdateAssetStatus(req.user.userType)) {
    return prepareErrorResponse(req, res, "asset.unauthorized", StatusCodes.FORBIDDEN);
  }
  return null;
};

const getActorSiteIds = async (req: Request, companyId: ObjectIdLike) => {
  if (req.user.userType === UserType.SITE_MANAGEMENT) {
    return [new mongoose.Types.ObjectId(String(req.user._id))];
  }
  if (req.user.userType === UserType.SITE_SUPERVISOR) {
    return getSiteSupervisorAssignedSiteIds(req.user._id, companyId);
  }
  return [] as mongoose.Types.ObjectId[];
};

const actorControlsSite = async (
  req: Request,
  companyId: ObjectIdLike,
  siteId: ObjectIdLike | null | undefined
) => {
  if (!siteId) return false;
  const siteIds = await getActorSiteIds(req, companyId);
  const target = String(siteId);
  return siteIds.some((id) => String(id) === target);
};

const actorControlsAssetSites = async (
  req: Request,
  companyId: ObjectIdLike,
  asset: { currentSiteIds?: any[] }
) => {
  const targets = Array.isArray(asset.currentSiteIds) ? asset.currentSiteIds : [];
  if (!targets.length) return false;
  const allowed = await getActorSiteIds(req, companyId);
  const allowedSet = new Set(allowed.map((id) => String(id)));
  return targets.some((id) => allowedSet.has(String(id)));
};

const assertSiteBatchAccess = async (
  req: Request,
  res: Response,
  companyId: ObjectIdLike,
  batch: { toSiteId?: any }
) => {
  if (req.user.userType !== UserType.SITE_SUPERVISOR) return null;
  const allowed = await actorControlsSite(req, companyId, batch.toSiteId);
  if (!allowed) {
    return prepareErrorResponse(req, res, "asset.unauthorized", StatusCodes.FORBIDDEN);
  }
  return null;
};

/** Site Management (view) or Site Supervisor (assign) — scoped to site(s). */
const isSiteAssetReader = (userType: UserType) =>
  userType === UserType.SITE_MANAGEMENT || userType === UserType.SITE_SUPERVISOR;

const loadScopedAsset = async (
  req: Request,
  assetId: string,
  companyId: ObjectIdLike
) => {
  if (!mongoose.Types.ObjectId.isValid(assetId)) return null;
  const query: any = { _id: assetId, ...companyQuery(companyId) };

  if (req.user.userType === UserType.GUARD) {
    query.currentGuardId = req.user._id;
  } else if (isSiteAssetReader(req.user.userType)) {
    Object.assign(query, await siteListScope(req, companyId));
  }

  return Asset.findOne(query);
};

const siteListScope = async (req: Request, companyId: ObjectIdLike) => {
  const siteIds = await getActorSiteIds(req, companyId);
  const guardIdLists = await Promise.all(
    siteIds.map((siteId) => getSiteGuardUserIds(companyId, siteId))
  );
  const guardIds = guardIdLists.flat();
  return {
    status: { $in: [AssetStatus.WITH_SITE, AssetStatus.WITH_GUARD] },
    $or: [
      { currentSiteIds: { $in: siteIds } },
      { currentGuardId: { $in: guardIds } },
    ],
  };
};

export const createAsset = async (req: Request, res: Response) => {
  try {
    const denied = assertCatalogAccess(req, res);
    if (denied) return denied;

    const companyId = await getCompanyId(req);
    const { name, serialNumber, category, condition, description, photos } = req.body;
    const resolvedSerial = String(serialNumber || "").trim();

    await assertUniqueAssetFields({
      companyId,
      serialNumber: resolvedSerial,
    });
    await assertValidAssetCategory(category, companyId);

    const asset = await Asset.create({
      companyId,
      name: name.trim(),
      serialNumber: resolvedSerial,
      category,
      condition: condition ?? AssetCondition.GOOD,
      description: description?.trim() || null,
      photos: normalizeAssetPhotos(photos),
      status: AssetStatus.AVAILABLE,
      currentSiteIds: [],
      isActive: 1,
      isDeleted: 0,
      addedBy: req.user._id,
    });

    await writeAssetHistory({
      assetId: asset._id,
      actorId: req.user._id,
      action: AssetAssignmentAction.CREATED,
      to: holderSnapshot(asset),
    });

    const populated = await Asset.findById(asset._id).populate(ASSET_POPULATE).lean();
    return prepareSuccessResponse(
      StatusCodes.CREATED,
      req,
      res,
      "asset.created",
      formatAssetDoc(populated)
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const updateAsset = async (req: Request, res: Response) => {
  try {
    const denied = assertCatalogAccess(req, res);
    if (denied) return denied;

    const companyId = await getCompanyId(req);
    const asset = await loadScopedAsset(req, routeParam(req.params.id), companyId);
    if (!asset) {
      return prepareErrorResponse(req, res, "asset.not_found", StatusCodes.NOT_FOUND);
    }

    const { name, serialNumber, category, condition, description, photos } = req.body;
    const nextSerial =
      serialNumber !== undefined ? String(serialNumber).trim() : asset.serialNumber;

    await assertUniqueAssetFields({
      companyId,
      serialNumber: nextSerial,
      excludeId: asset._id,
    });

    if (name != null) asset.name = name.trim();
    if (serialNumber !== undefined) asset.serialNumber = nextSerial;
    if (category != null) {
      await assertValidAssetCategory(category, companyId);
      asset.category = category;
    }
    if (condition != null) asset.condition = condition;
    if (description !== undefined) asset.description = description?.trim() || null;
    if (photos !== undefined) asset.photos = normalizeAssetPhotos(photos) as any;

    await asset.save();

    await writeAssetHistory({
      assetId: asset._id,
      actorId: req.user._id,
      action: AssetAssignmentAction.UPDATED,
      from: holderSnapshot(asset),
      to: holderSnapshot(asset),
    });

    const populated = await Asset.findById(asset._id).populate(ASSET_POPULATE).lean();
    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "asset.updated",
      formatAssetDoc(populated)
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const updateAssetStatus = async (req: Request, res: Response) => {
  try {
    const denied = assertStatusAccess(req, res);
    if (denied) return denied;

    const companyId = await getCompanyId(req);
    const asset = await loadScopedAsset(req, routeParam(req.params.id), companyId);
    if (!asset) {
      return prepareErrorResponse(req, res, "asset.not_found", StatusCodes.NOT_FOUND);
    }

    if (
      req.body.isActive === 2 &&
      [AssetStatus.WITH_SITE, AssetStatus.WITH_GUARD].includes(
        asset.status
      )
    ) {
      return prepareErrorResponse(
        req,
        res,
        "asset.cannot_deactivate_assigned",
        StatusCodes.BAD_REQUEST
      );
    }

    const from = holderSnapshot(asset);
    asset.isActive = req.body.isActive;
    await asset.save();

    await writeAssetHistory({
      assetId: asset._id,
      actorId: req.user._id,
      action:
        req.body.isActive === 1
          ? AssetAssignmentAction.ACTIVATED
          : AssetAssignmentAction.DEACTIVATED,
      from,
      to: holderSnapshot(asset),
    });

    const populated = await Asset.findById(asset._id).populate(ASSET_POPULATE).lean();
    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "asset.status_updated",
      formatAssetDoc(populated)
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const deleteAsset = async (req: Request, res: Response) => {
  try {
    const denied = assertCatalogAccess(req, res);
    if (denied) return denied;

    const companyId = await getCompanyId(req);
    const asset = await loadScopedAsset(req, routeParam(req.params.id), companyId);
    if (!asset) {
      return prepareErrorResponse(req, res, "asset.not_found", StatusCodes.NOT_FOUND);
    }

    if (
      [AssetStatus.WITH_SITE, AssetStatus.WITH_GUARD].includes(
        asset.status
      )
    ) {
      return prepareErrorResponse(
        req,
        res,
        "asset.cannot_delete_assigned",
        StatusCodes.BAD_REQUEST
      );
    }

    const from = holderSnapshot(asset);
    asset.isDeleted = 1;
    await asset.save();

    await writeAssetHistory({
      assetId: asset._id,
      actorId: req.user._id,
      action: AssetAssignmentAction.DELETED,
      from,
      to: holderSnapshot(asset),
    });

    return prepareSuccessResponse(StatusCodes.OK, req, res, "asset.deleted");
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const getAssets = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const requestedPage = parseInt(req.query.page as string);
    const requestedLimit = parseInt(req.query.limit as string);
    const hasPagination = requestedPage > 0 && requestedLimit > 0;
    const page = requestedPage || 1;
    const limit = requestedLimit || 10;
    const skip = (page - 1) * limit;

    const query: any = { ...companyQuery(companyId) };
    if (req.user.userType === UserType.GUARD) {
      query.currentGuardId = req.user._id;
    } else if (isSiteAssetReader(req.user.userType)) {
      Object.assign(query, await siteListScope(req, companyId));
    }

    const category = req.query.category as string;
    const status = req.query.status as string;
    const condition = req.query.condition as string;
    const isActive = req.query.isActive as string;
    const siteId = req.query.siteId as string;
    const supervisorId = req.query.supervisorId as string;
    const guardId = req.query.guardId as string;
    const search = (req.query.search as string)?.trim();

    if (category && mongoose.Types.ObjectId.isValid(category)) {
      query.category = new mongoose.Types.ObjectId(category);
    }
    if (status && !Number.isNaN(Number(status))) query.status = Number(status);
    if (condition && !Number.isNaN(Number(condition))) query.condition = Number(condition);
    if (isActive && !Number.isNaN(Number(isActive))) query.isActive = Number(isActive);

    if (
      siteId &&
      mongoose.Types.ObjectId.isValid(siteId) &&
      isCompanyActor(req.user.userType)
    ) {
      const siteObjectId = new mongoose.Types.ObjectId(siteId);
      query.$and = [
        ...(query.$and || []),
        { currentSiteIds: siteObjectId },
      ];
    }
    if (supervisorId && mongoose.Types.ObjectId.isValid(supervisorId)) {
      query.currentSupervisorId = new mongoose.Types.ObjectId(supervisorId);
    }
    if (guardId && mongoose.Types.ObjectId.isValid(guardId)) {
      query.currentGuardId = new mongoose.Types.ObjectId(guardId);
    }

    if (search) {
      const regex = new RegExp(escapeRegex(search), "i");
      query.$and = [
        ...(query.$and || []),
        {
          $or: [{ name: regex }, { serialNumber: regex }],
        },
      ];
    }

    const findQuery = Asset.find(query)
      .populate(ASSET_POPULATE)
      .sort({ createdAt: -1 });
    if (hasPagination) findQuery.skip(skip).limit(limit);

    const [rows, total] = await Promise.all([
      findQuery.lean(),
      Asset.countDocuments(query),
    ]);

    const formatted = rows.map(formatAssetDoc);
    const assignments = await loadActiveAssignments(formatted.map((row: any) => row._id));
    let data = formatted.map((row: any) => ({
      ...row,
      activeAssignment: matchActiveAssignment(
        row.status,
        assignments.get(String(row._id)) || null
      ),
    }));
    if (req.user.userType === UserType.GUARD) {
      const guardData = await getGuardProfile(req.user._id, companyId);
      const guardCanReturn = Boolean(guardData?.profile?.assetReturnEnabled);
      data = data.map((row) => ({ ...row, canReturn: guardCanReturn }));
    }

    return preparePaginationResponse(
      StatusCodes.OK,
      req,
      res,
      data,
      { total, page, limit }
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const getAssetById = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const asset = await loadScopedAsset(req, routeParam(req.params.id), companyId);
    if (!asset) {
      return prepareErrorResponse(req, res, "asset.not_found", StatusCodes.NOT_FOUND);
    }

    const populated = await Asset.findById(asset._id).populate(ASSET_POPULATE).lean();
    const history = await AssetAssignmentHistory.find({ assetId: asset._id })
      .populate("actorId", "name")
      .populate("fromSupervisorId", "name")
      .populate("fromGuardId", "name")
      .populate("fromSiteId", "name")
      .populate("toSupervisorId", "name")
      .populate("toGuardId", "name")
      .populate("toSiteId", "name")
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    const assignments = await loadActiveAssignments([asset._id]);
    const activeAssignment = matchActiveAssignment(
      populated?.status,
      assignments.get(String(asset._id)) || null
    );

    const detailed = formatAssetDoc(populated);
    let guardCanReturn: boolean | undefined;
    if (req.user.userType === UserType.GUARD) {
      const guardData = await getGuardProfile(req.user._id, companyId);
      guardCanReturn = Boolean(guardData?.profile?.assetReturnEnabled);
    }
    return prepareSuccessResponse(StatusCodes.OK, req, res, "asset.details_retrieved", {
      ...detailed,
      ...(guardCanReturn !== undefined ? { canReturn: guardCanReturn } : {}),
      history: history.map((item: any) => ({
        ...item,
        actorName: item.actorId?.name || null,
        fromSupervisorName: item.fromSupervisorId?.name || null,
        fromGuardName: item.fromGuardId?.name || null,
        fromSiteName: item.fromSiteId?.name || null,
        toSupervisorName: item.toSupervisorId?.name || null,
        toGuardName: item.toGuardId?.name || null,
        toSiteName: item.toSiteId?.name || null,
      })),
      activeAssignment,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const createAssignment = async (req: Request, res: Response) => {
  try {
    const denied = assertAssignAccess(req, res);
    if (denied) return denied;

    const companyId = await getCompanyId(req);
    const { toUserId, toSiteId, assetIds, notes, level: bodyLevel, reassign } = req.body;
    const isReassign = reassign === true;
    const uniqueAssetIds = [...new Set(assetIds as string[])];

    const isSiteActor = req.user.userType === UserType.SITE_SUPERVISOR;
    const level: AssetAssignmentLevel =
      bodyLevel ??
      (isSiteActor ? AssetAssignmentLevel.SITE_TO_GUARD : AssetAssignmentLevel.COMPANY_TO_SITE);

    if (isSiteActor && level !== AssetAssignmentLevel.SITE_TO_GUARD) {
      return prepareErrorResponse(req, res, "asset.unauthorized", StatusCodes.FORBIDDEN);
    }
    if (
      !isSiteActor &&
      ![UserType.COMPANY, UserType.COMPANY_ROLE].includes(req.user.userType)
    ) {
      return prepareErrorResponse(req, res, "asset.unauthorized", StatusCodes.FORBIDDEN);
    }
    if (
      !isSiteActor &&
      ![AssetAssignmentLevel.COMPANY_TO_SITE, AssetAssignmentLevel.SITE_TO_GUARD].includes(level)
    ) {
      return prepareErrorResponse(req, res, "asset.unauthorized", StatusCodes.FORBIDDEN);
    }

    const assets = await Asset.find({
      _id: { $in: uniqueAssetIds },
      ...companyQuery(companyId),
      isActive: 1,
    });
    if (assets.length !== uniqueAssetIds.length) {
      return prepareErrorResponse(req, res, "asset.asset_ids_invalid", StatusCodes.BAD_REQUEST);
    }

    let batchToUserId: ObjectIdLike;
    let batchToSiteId: ObjectIdLike;
    let nextSiteIds: ObjectIdLike[] = [];
    let nextStatus: AssetStatus;
    let nextGuardId: ObjectIdLike | null = null;
    let nextSupervisorId: ObjectIdLike | null = null;

    if (level === AssetAssignmentLevel.COMPANY_TO_SITE) {
      if (!toSiteId) {
        return prepareErrorResponse(req, res, "asset.to_site_required", StatusCodes.BAD_REQUEST);
      }
      if (!toUserId) {
        return prepareErrorResponse(req, res, "asset.to_user_required", StatusCodes.BAD_REQUEST);
      }
      const siteUser = await getSiteManagementUser(toSiteId, companyId);
      if (!siteUser) {
        return prepareErrorResponse(req, res, "asset.site_not_found", StatusCodes.NOT_FOUND);
      }
      const supervisor = await getSiteUser(toUserId, companyId);
      if (!supervisor || Number(supervisor.isActive) !== 1) {
        return prepareErrorResponse(req, res, "asset.supervisor_not_found", StatusCodes.NOT_FOUND);
      }
      const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(toUserId, companyId);
      const supervisorAtSite = assignedSiteIds.some((id) => String(id) === String(toSiteId));
      if (!supervisorAtSite) {
        return prepareErrorResponse(req, res, "asset.supervisor_not_at_site", StatusCodes.BAD_REQUEST);
      }
      if (isReassign) {
        if (
          assets.some(
            (asset) =>
              ![AssetStatus.WITH_SITE, AssetStatus.WITH_GUARD].includes(asset.status)
          )
        ) {
          return prepareErrorResponse(req, res, "asset.assets_not_available", StatusCodes.BAD_REQUEST);
        }
        if (
          assets.some(
            (asset) =>
              asset.status === AssetStatus.WITH_SITE &&
              String(asset.currentSupervisorId || "") === String(toUserId)
          )
        ) {
          return prepareErrorResponse(req, res, "asset.same_recipient", StatusCodes.BAD_REQUEST);
        }
      } else if (assets.some((asset) => asset.status !== AssetStatus.AVAILABLE)) {
        return prepareErrorResponse(req, res, "asset.assets_not_available", StatusCodes.BAD_REQUEST);
      }
      // Pin the asset to the selected supervisor, but only at the chosen site.
      batchToUserId = toUserId;
      batchToSiteId = toSiteId;
      nextSiteIds = [toSiteId];
      nextSupervisorId = toUserId;
      nextStatus = AssetStatus.WITH_SITE;
    } else {
      if (!toUserId) {
        return prepareErrorResponse(req, res, "asset.to_user_required", StatusCodes.BAD_REQUEST);
      }
      const guardData = await getGuardProfile(toUserId, companyId);
      if (!guardData?.profile) {
        return prepareErrorResponse(req, res, "asset.guard_not_found", StatusCodes.NOT_FOUND);
      }
      if (!guardData.profile.siteManagementId) {
        return prepareErrorResponse(req, res, "asset.guard_no_site", StatusCodes.BAD_REQUEST);
      }
      const guardSiteId = String(guardData.profile.siteManagementId);
      if (isSiteActor) {
        const controlsGuardSite = await actorControlsSite(req, companyId, guardSiteId);
        if (!controlsGuardSite) {
          return prepareErrorResponse(req, res, "asset.unauthorized", StatusCodes.FORBIDDEN);
        }
        if (isReassign) {
          if (assets.some((asset) => asset.status !== AssetStatus.WITH_GUARD)) {
            return prepareErrorResponse(req, res, "asset.not_with_guard", StatusCodes.BAD_REQUEST);
          }
          if (assets.some((asset) => String(asset.currentGuardId || "") === String(toUserId))) {
            return prepareErrorResponse(req, res, "asset.same_recipient", StatusCodes.BAD_REQUEST);
          }
        } else if (assets.some((asset) => asset.status !== AssetStatus.WITH_SITE)) {
          return prepareErrorResponse(req, res, "asset.assets_not_with_site", StatusCodes.BAD_REQUEST);
        }
        const assetAtGuardSite = (asset: any) => {
          const ids = (Array.isArray(asset.currentSiteIds) ? asset.currentSiteIds : []).map((id: any) =>
            String(id)
          );
          return ids.includes(guardSiteId);
        };
        if (assets.some((asset) => !assetAtGuardSite(asset))) {
          return prepareErrorResponse(req, res, "asset.assets_not_at_site", StatusCodes.BAD_REQUEST);
        }
        const assetsAtAssignedSites = await Promise.all(
          assets.map((asset) => actorControlsAssetSites(req, companyId, asset))
        );
        if (assetsAtAssignedSites.some((ok) => !ok)) {
          return prepareErrorResponse(req, res, "asset.unauthorized", StatusCodes.FORBIDDEN);
        }
      } else {
        const atGuardSite = (asset: any) => {
          const ids = (Array.isArray(asset.currentSiteIds) ? asset.currentSiteIds : []).map((id: any) =>
            String(id)
          );
          return ids.includes(String(guardSiteId));
        };
        const companyCanAssign = (asset: any) => {
          if (isReassign) {
            return (
              [AssetStatus.WITH_SITE, AssetStatus.WITH_GUARD].includes(asset.status) &&
              String(asset.currentGuardId || "") !== String(toUserId)
            );
          }
          return (
            asset.status === AssetStatus.AVAILABLE ||
            (asset.status === AssetStatus.WITH_SITE && atGuardSite(asset))
          );
        };
        if (assets.some((asset) => !companyCanAssign(asset))) {
          const sameGuard =
            isReassign &&
            assets.some(
              (asset) =>
                asset.status === AssetStatus.WITH_GUARD &&
                String(asset.currentGuardId || "") === String(toUserId)
            );
          return prepareErrorResponse(
            req,
            res,
            sameGuard ? "asset.same_recipient" : "asset.assets_not_available",
            StatusCodes.BAD_REQUEST
          );
        }
      }

      batchToUserId = toUserId;
      batchToSiteId = guardData.profile.siteManagementId;
      nextSiteIds = [guardData.profile.siteManagementId];
      nextStatus = AssetStatus.WITH_GUARD;
      nextGuardId = toUserId;
    }

    const batch = await AssetAssignmentBatch.create({
      companyId,
      level,
      fromUserId: req.user._id,
      toUserId: batchToUserId,
      toSiteId: batchToSiteId,
      status: AssetAssignmentBatchStatus.ACTIVE,
      notes: notes?.trim() || null,
      createdBy: req.user._id,
      isDeleted: 0,
    });

    for (const asset of assets) {
      const from = holderSnapshot(asset);
      if (isReassign) {
        await closeAllActiveHoldings(asset._id);
      }
      const line = await AssetAssignmentLine.create({
        batchId: batch._id,
        assetId: asset._id,
        status: AssetAssignmentLineStatus.ACTIVE,
        conditionAtAssign: asset.condition,
        previousStatus: asset.status,
        previousSupervisorId: asset.currentSupervisorId,
        previousGuardId: asset.currentGuardId,
        previousSiteId: Array.isArray(asset.currentSiteIds) ? asset.currentSiteIds[0] : null,
        handoverAt: new Date(),
      });

      const nextHolders = {
        status: nextStatus,
        currentSupervisorId: nextSupervisorId,
        currentGuardId: nextGuardId,
        currentSiteIds: nextSiteIds,
      };
      await applyAssetHolders(asset._id, nextHolders);
      await writeAssetHistory({
        assetId: asset._id,
        actorId: req.user._id,
        action: isReassign ? AssetAssignmentAction.REASSIGN : AssetAssignmentAction.ASSIGN,
        batchId: batch._id,
        lineId: line._id,
        from,
        to: nextHolders,
        notes,
      });
    }

    return prepareSuccessResponse(StatusCodes.CREATED, req, res, isReassign ? "asset.reassigned" : "asset.assigned", {
      batchId: batch._id,
      level: batch.level,
      status: batch.status,
      assetIds: uniqueAssetIds,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

const coerceObjectId = (value: unknown): mongoose.Types.ObjectId | null => {
  if (value == null || value === "") return null;
  if (value instanceof mongoose.Types.ObjectId) return value;
  const asString = String(value).trim();
  if (!mongoose.Types.ObjectId.isValid(asString)) return null;
  return new mongoose.Types.ObjectId(asString);
};

const loadCompanyBatch = async (
  batchId: string,
  companyId: ObjectIdLike
) => {
  const batchObjectId = coerceObjectId(batchId);
  const companyObjectId = coerceObjectId(companyId);
  if (!batchObjectId || !companyObjectId) return null;
  return AssetAssignmentBatch.findOne({
    _id: batchObjectId,
    companyId: companyObjectId,
    isDeleted: 0,
  });
};


/** Return a single asset by asset id (resolves its active line internally). */
export const returnAssetById = async (req: Request, res: Response) => {
  try {
    const isGuardActor = req.user.userType === UserType.GUARD;
    if (!isGuardActor) {
      const denied = assertAssignAccess(req, res);
      if (denied) return denied;
    }

    const companyId = await getCompanyId(req);
    const asset = await loadScopedAsset(req, routeParam(req.params.id), companyId);
    if (!asset) {
      return prepareErrorResponse(req, res, "asset.not_found", StatusCodes.NOT_FOUND);
    }

    const returnTo =
      typeof req.body.returnTo === "string" ? String(req.body.returnTo).toLowerCase().trim() : "";

    if (isGuardActor) {
      if (asset.status !== AssetStatus.WITH_GUARD) {
        return prepareErrorResponse(req, res, "asset.not_with_guard", StatusCodes.BAD_REQUEST);
      }
      if (String(asset.currentGuardId || "") !== String(req.user._id)) {
        return prepareErrorResponse(req, res, "asset.unauthorized", StatusCodes.FORBIDDEN);
      }
      const guardData = await getGuardProfile(req.user._id, companyId);
      if (!guardData?.profile?.assetReturnEnabled) {
        return prepareErrorResponse(req, res, "asset.guard_return_disabled", StatusCodes.FORBIDDEN);
      }
      if (!["company", "site"].includes(returnTo)) {
        return prepareErrorResponse(req, res, "asset.return_to_required", StatusCodes.BAD_REQUEST);
      }
    } else if (req.user.userType === UserType.SITE_SUPERVISOR) {
      if (![AssetStatus.WITH_SITE, AssetStatus.WITH_GUARD].includes(asset.status)) {
        return prepareErrorResponse(req, res, "asset.assets_not_with_site", StatusCodes.BAD_REQUEST);
      }
      if (!(await actorControlsAssetSites(req, companyId, asset))) {
        return prepareErrorResponse(req, res, "asset.unauthorized", StatusCodes.FORBIDDEN);
      }
    } else if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(req.user.userType)) {
      if (![AssetStatus.WITH_SITE, AssetStatus.WITH_GUARD].includes(asset.status)) {
        return prepareErrorResponse(req, res, "asset.assets_not_with_site", StatusCodes.BAD_REQUEST);
      }
    } else {
      return prepareErrorResponse(req, res, "asset.unauthorized", StatusCodes.FORBIDDEN);
    }

    const assignments = await loadActiveAssignments([asset._id]);
    const activeAssignment = matchActiveAssignment(
      asset.status,
      assignments.get(String(asset._id)) || null
    );

    let batch: any = null;
    let line: any = null;

    if (activeAssignment?.batchId && activeAssignment?.lineId) {
      batch = await loadCompanyBatch(String(activeAssignment.batchId), companyId);
      if (batch) {
        const siteDenied = await assertSiteBatchAccess(req, res, companyId, batch);
        if (siteDenied) return siteDenied;
        line = await AssetAssignmentLine.findOne({
          _id: activeAssignment.lineId,
          batchId: batch._id,
          assetId: asset._id,
          status: AssetAssignmentLineStatus.ACTIVE,
        });
      }
    }

    // WITH_SITE without an active line: company/supervisor/site can still return to company pool.
    if (!line && asset.status === AssetStatus.WITH_SITE) {
      if (
        ![UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_SUPERVISOR].includes(req.user.userType)
      ) {
        return prepareErrorResponse(req, res, "asset.no_returnable_lines", StatusCodes.BAD_REQUEST);
      }
      if (
        req.user.userType === UserType.SITE_SUPERVISOR &&
        !(await actorControlsAssetSites(req, companyId, asset))
      ) {
        return prepareErrorResponse(req, res, "asset.unauthorized", StatusCodes.FORBIDDEN);
      }
      const from = holderSnapshot(asset);
      const nextHolders = {
        status: AssetStatus.AVAILABLE,
        currentSupervisorId: null as ObjectIdLike | null,
        currentGuardId: null as ObjectIdLike | null,
        currentSiteIds: [] as ObjectIdLike[],
        condition: asset.condition,
      };
      await applyAssetHolders(asset._id, nextHolders);
      await closeActiveCompanyToSiteHoldings(asset._id as ObjectIdLike);
      await writeAssetHistory({
        assetId: asset._id,
        actorId: req.user._id,
        action: AssetAssignmentAction.RETURN,
        from,
        to: nextHolders,
        notes: req.body.notes,
      });
      return prepareSuccessResponse(StatusCodes.OK, req, res, "asset.returned", {
        assetId: asset._id,
        status: nextHolders.status,
      });
    }

    if (!batch || !line) {
      return prepareErrorResponse(req, res, "asset.no_returnable_lines", StatusCodes.BAD_REQUEST);
    }

    if (
      ![
        AssetAssignmentBatchStatus.ACTIVE,
        AssetAssignmentBatchStatus.PARTIALLY_RETURNED,
      ].includes(batch.status)
    ) {
      return prepareErrorResponse(req, res, "asset.batch_not_active", StatusCodes.BAD_REQUEST);
    }

    if (
      batch.level === AssetAssignmentLevel.COMPANY_TO_SITE &&
      asset.status === AssetStatus.WITH_GUARD
    ) {
      return prepareErrorResponse(
        req,
        res,
        "asset.already_assigned_to_employee",
        StatusCodes.BAD_REQUEST
      );
    }

    const from = holderSnapshot(asset);
    line.status = AssetAssignmentLineStatus.RETURNED;
    line.returnedAt = new Date();
    await line.save();

    // Site return of employee → site pool (WITH_SITE).
    // Guard may choose site or company via returnTo.
    // Company / supervisor return → company pool (AVAILABLE).
    const nextHolders = resolveReturnHolders({
      actorUserType: req.user.userType,
      batchLevel: batch.level,
      returnTo,
      siteId: (batch.toSiteId ||
        (Array.isArray(asset.currentSiteIds) ? asset.currentSiteIds[0] : null)) as ObjectIdLike,
      condition: asset.condition,
    });
    const returnToSitePool = nextHolders.status === AssetStatus.WITH_SITE;
    const returnSiteId = Array.isArray(nextHolders.currentSiteIds)
      ? nextHolders.currentSiteIds[0]
      : null;

    await applyAssetHolders(asset._id, nextHolders);
    await writeAssetHistory({
      assetId: asset._id,
      actorId: req.user._id,
      action: AssetAssignmentAction.RETURN,
      batchId: batch._id,
      lineId: line._id,
      from,
      to: nextHolders,
      notes: req.body.notes,
    });

    if (returnToSitePool && returnSiteId) {
      await ensureCompanyToSiteHolding({
        companyId: companyId as ObjectIdLike,
        assetId: asset._id as ObjectIdLike,
        siteId: returnSiteId as ObjectIdLike,
        actorId: req.user._id as ObjectIdLike,
        condition: nextHolders.condition,
        notes: req.body.notes,
      });
    } else if (nextHolders.status === AssetStatus.AVAILABLE) {
      await closeActiveCompanyToSiteHoldings(asset._id as ObjectIdLike);
    }

    await refreshBatchStatus(batch._id);
    return prepareSuccessResponse(StatusCodes.OK, req, res, "asset.returned", {
      assetId: asset._id,
      batchId: batch._id,
      status: nextHolders.status,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const reassignGuard = async (req: Request, res: Response) => {
  try {
    if (!canReassignGuard(req.user.userType)) {
      return prepareErrorResponse(req, res, "asset.unauthorized", StatusCodes.FORBIDDEN);
    }

    const companyId = await getCompanyId(req);
    const { fromGuardId, toGuardId, notes } = req.body;
    const asset = await loadScopedAsset(req, routeParam(req.params.id), companyId);
    if (!asset) {
      return prepareErrorResponse(req, res, "asset.not_found", StatusCodes.NOT_FOUND);
    }
    if (asset.status !== AssetStatus.WITH_GUARD) {
      return prepareErrorResponse(req, res, "asset.not_with_guard", StatusCodes.BAD_REQUEST);
    }
    if (String(asset.currentGuardId) !== String(fromGuardId)) {
      return prepareErrorResponse(req, res, "asset.from_guard_mismatch", StatusCodes.BAD_REQUEST);
    }

    const fromGuard = await getGuardProfile(fromGuardId, companyId);
    const toGuard = await getGuardProfile(toGuardId, companyId);
    if (!fromGuard?.profile || !toGuard?.profile) {
      return prepareErrorResponse(req, res, "asset.guard_not_found", StatusCodes.NOT_FOUND);
    }
    if (!fromGuard.profile.siteManagementId || !toGuard.profile.siteManagementId) {
      return prepareErrorResponse(req, res, "asset.guard_no_site", StatusCodes.BAD_REQUEST);
    }
    if (
      String(fromGuard.profile.siteManagementId) !==
      String(toGuard.profile.siteManagementId)
    ) {
      return prepareErrorResponse(req, res, "asset.guards_different_site", StatusCodes.BAD_REQUEST);
    }
    if (Number(toGuard.guardUser.isActive) !== 1) {
      return prepareErrorResponse(req, res, "asset.guard_not_found", StatusCodes.NOT_FOUND);
    }

    const guardSiteId = toGuard.profile.siteManagementId;

    if (req.user.userType === UserType.GUARD) {
      if (String(req.user._id) !== String(asset.currentGuardId)) {
        return prepareErrorResponse(req, res, "asset.unauthorized", StatusCodes.FORBIDDEN);
      }
    } else if (req.user.userType === UserType.SITE_SUPERVISOR) {
      if (!(await actorControlsSite(req, companyId, guardSiteId))) {
        return prepareErrorResponse(req, res, "asset.unauthorized", StatusCodes.FORBIDDEN);
      }
    } else if (!isCompanyActor(req.user.userType)) {
      return prepareErrorResponse(req, res, "asset.unauthorized", StatusCodes.FORBIDDEN);
    }

    const from = holderSnapshot(asset);
    const nextHolders = {
      status: AssetStatus.WITH_GUARD,
      currentSupervisorId: null as ObjectIdLike | null,
      currentGuardId: toGuardId,
      currentSiteIds: [guardSiteId],
    };
    await applyAssetHolders(asset._id, nextHolders);

    const assignments = await loadActiveAssignments([asset._id]);
    const activeAssignment = matchActiveAssignment(
      AssetStatus.WITH_GUARD,
      assignments.get(String(asset._id)) || null
    );
    if (activeAssignment?.batchId) {
      await AssetAssignmentBatch.updateOne(
        { _id: activeAssignment.batchId, isDeleted: 0 },
        { $set: { toUserId: toGuardId, toSiteId: guardSiteId } }
      );
    }

    await writeAssetHistory({
      assetId: asset._id,
      actorId: req.user._id,
      action: AssetAssignmentAction.REASSIGN,
      from,
      to: nextHolders,
      notes,
    });

    const populated = await Asset.findById(asset._id).populate(ASSET_POPULATE).lean();
    return prepareSuccessResponse(StatusCodes.OK, req, res, "asset.reassigned", formatAssetDoc(populated));
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const getGuardAssignedAssets = async (req: Request, res: Response) => {
  try {
    const guardId = String(req.user._id);
    const companyId = await getCompanyId(req);
    const guardData = await getGuardProfile(guardId, companyId);
    if (!guardData?.profile) {
      return prepareErrorResponse(req, res, "asset.guard_not_found", StatusCodes.NOT_FOUND);
    }

    const assignedQuery: any = {
      ...companyQuery(companyId),
      currentGuardId: new mongoose.Types.ObjectId(guardId),
      status: AssetStatus.WITH_GUARD,
    };

    const requestedPage = parseInt(req.query.page as string);
    const requestedLimit = parseInt(req.query.limit as string);
    const hasPagination = requestedPage > 0 && requestedLimit > 0;
    const page = requestedPage || 1;
    const limit = requestedLimit || 10;
    const skip = (page - 1) * limit;
    const search = (req.query.search as string)?.trim();

    const listQuery: any = { ...assignedQuery };
    if (search) {
      const regex = new RegExp(escapeRegex(search), "i");
      listQuery.$or = [{ name: regex }, { serialNumber: regex }];
    }

    const findQuery = Asset.find(listQuery)
      .populate(ASSET_POPULATE)
      .sort({ updatedAt: -1 });
    if (hasPagination) findQuery.skip(skip).limit(limit);

    const [rows, total] = await Promise.all([
      findQuery.lean(),
      Asset.countDocuments(listQuery),
    ]);

    const formatted = rows.map(formatAssetDoc);
    const assignments = await loadActiveAssignments(formatted.map((row: any) => row._id));
    const canReturn = Boolean(guardData.profile.assetReturnEnabled);
    const data = formatted.map((row: any) => {
      const activeAssignment = matchActiveAssignment(
        row.status,
        assignments.get(String(row._id)) || null
      );
      return {
        ...row,
        activeAssignment,
        canReturn:
          canReturn &&
          !!activeAssignment?.batchId &&
          activeAssignment.level === AssetAssignmentLevel.SITE_TO_GUARD &&
          row.status === AssetStatus.WITH_GUARD &&
          [
            AssetAssignmentBatchStatus.ACTIVE,
            AssetAssignmentBatchStatus.PARTIALLY_RETURNED,
          ].includes(activeAssignment.batchStatus),
      };
    });

    return preparePaginationResponse(StatusCodes.OK, req, res, data, {
      total,
      page,
      limit,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

/** Other active guards on the current guard's site, for a site-tool shift handover. */
export const getHandoverGuards = async (req: Request, res: Response) => {
  try {
    if (req.user.userType !== UserType.GUARD) {
      return prepareErrorResponse(req, res, "asset.unauthorized", StatusCodes.FORBIDDEN);
    }
    const companyId = await getCompanyId(req);
    const guardData = await getGuardProfile(req.user._id, companyId);
    if (!guardData?.profile?.siteManagementId) {
      return prepareErrorResponse(req, res, "asset.guard_no_site", StatusCodes.BAD_REQUEST);
    }
    const peers = await Guard.find({
      companyId,
      siteManagementId: guardData.profile.siteManagementId,
      user: { $ne: req.user._id },
    })
      .select("user")
      .lean();
    const users = await User.find({
      _id: { $in: peers.map((peer) => peer.user).filter(Boolean) },
      companyId,
      userType: UserType.GUARD,
      isDeleted: 0,
      isActive: 1,
    })
      .select("name")
      .sort({ name: 1 })
      .lean();

    return prepareSuccessResponse(StatusCodes.OK, req, res, "asset.list_retrieved", users);
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};
