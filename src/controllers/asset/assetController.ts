import { Request, Response } from "express";
import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import { Asset } from "../../models/assetModel";
import "../../models/assetCategoryModel";
import { AssetAssignmentBatch } from "../../models/assetAssignmentBatchModel";
import { AssetAssignmentLine } from "../../models/assetAssignmentLineModel";
import { AssetAssignmentHistory } from "../../models/assetAssignmentHistoryModel";
import { User } from "../../models/userModel";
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
  holderSnapshot,
  normalizeAssetPhotos,
  ObjectIdLike,
  refreshBatchStatus,
  writeAssetHistory,
} from "../../utils/helper/assetHelper";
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

const assertSiteBatchAccess = (req: Request, res: Response, batch: { toSiteId?: any }) => {
  if (req.user.userType === UserType.SITES && String(batch.toSiteId || "") !== String(req.user._id)) {
    return prepareErrorResponse(req, res, "asset.unauthorized", StatusCodes.FORBIDDEN);
  }
  return null;
};

const loadScopedAsset = async (
  req: Request,
  assetId: string,
  companyId: ObjectIdLike
) => {
  if (!mongoose.Types.ObjectId.isValid(assetId)) return null;
  const query: any = { _id: assetId, ...companyQuery(companyId) };

  if (req.user.userType === UserType.SITES) {
    const guardIds = await getSiteGuardUserIds(companyId, req.user._id);
    query.$or = [
      { currentSiteId: req.user._id },
      { currentGuardId: { $in: guardIds } },
      { status: AssetStatus.AVAILABLE },
    ];
  }

  return Asset.findOne(query);
};

const siteListScope = async (req: Request, companyId: ObjectIdLike) => {
  const guardIds = await getSiteGuardUserIds(companyId, req.user._id);
  return {
    $or: [
      { currentSiteId: req.user._id },
      { currentGuardId: { $in: guardIds } },
      { status: AssetStatus.AVAILABLE },
    ],
  };
};

export const createAsset = async (req: Request, res: Response) => {
  try {
    const denied = assertCatalogAccess(req, res);
    if (denied) return denied;

    const companyId = await getCompanyId(req);
    const { name, assetTag, serialNumber, category, condition, description, photos } = req.body;

    await assertUniqueAssetFields({
      companyId,
      assetTag,
      serialNumber,
    });
    await assertValidAssetCategory(category, companyId);

    const asset = await Asset.create({
      companyId,
      name: name.trim(),
      assetTag: assetTag.trim(),
      serialNumber: serialNumber?.trim() || null,
      category,
      condition: condition ?? AssetCondition.GOOD,
      description: description?.trim() || null,
      photos: normalizeAssetPhotos(photos),
      status: AssetStatus.AVAILABLE,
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

    const { name, assetTag, serialNumber, category, condition, description, photos } = req.body;
    const nextTag = assetTag != null ? String(assetTag).trim() : asset.assetTag;
    const nextSerial =
      serialNumber !== undefined ? (serialNumber?.trim() || null) : asset.serialNumber;

    await assertUniqueAssetFields({
      companyId,
      assetTag: nextTag,
      serialNumber: nextSerial,
      excludeId: asset._id,
    });

    if (name != null) asset.name = name.trim();
    if (assetTag != null) asset.assetTag = nextTag;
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
      [AssetStatus.PENDING_HANDOVER, AssetStatus.WITH_SUPERVISOR, AssetStatus.WITH_GUARD].includes(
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
      [AssetStatus.PENDING_HANDOVER, AssetStatus.WITH_SUPERVISOR, AssetStatus.WITH_GUARD].includes(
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
    if (req.user.userType === UserType.SITES) {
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
      [UserType.COMPANY, UserType.SUPERVISOR].includes(req.user.userType)
    ) {
      query.currentSiteId = new mongoose.Types.ObjectId(siteId);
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
          $or: [{ name: regex }, { assetTag: regex }, { serialNumber: regex }],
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

    return preparePaginationResponse(
      StatusCodes.OK,
      req,
      res,
      rows.map(formatAssetDoc),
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

    const activeLine = await AssetAssignmentLine.findOne({
      assetId: asset._id,
      status: {
        $in: [AssetAssignmentLineStatus.PENDING_HANDOVER, AssetAssignmentLineStatus.ACTIVE],
      },
    }).sort({ createdAt: -1 });

    let activeAssignment = null;
    if (activeLine) {
      const batch = await AssetAssignmentBatch.findOne({
        _id: activeLine.batchId,
        isDeleted: 0,
      }).lean();
      if (batch) {
        activeAssignment = {
          batchId: batch._id,
          lineId: activeLine._id,
          level: batch.level,
          batchStatus: batch.status,
          lineStatus: activeLine.status,
          fromUserId: batch.fromUserId,
          toUserId: batch.toUserId,
          toSiteId: batch.toSiteId,
          notes: batch.notes,
        };
      }
    }

    return prepareSuccessResponse(StatusCodes.OK, req, res, "asset.details_retrieved", {
      ...formatAssetDoc(populated),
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
    const { toUserId, toSiteId, assetIds, notes, conditionAtAssign } = req.body;
    const uniqueAssetIds = [...new Set(assetIds as string[])];

    const assets = await Asset.find({
      _id: { $in: uniqueAssetIds },
      ...companyQuery(companyId),
      isActive: 1,
    });
    if (assets.length !== uniqueAssetIds.length) {
      return prepareErrorResponse(req, res, "asset.asset_ids_invalid", StatusCodes.BAD_REQUEST);
    }

    if (assets.some((asset) => asset.status !== AssetStatus.AVAILABLE)) {
      return prepareErrorResponse(req, res, "asset.assets_not_available", StatusCodes.BAD_REQUEST);
    }

    const guardData = await getGuardProfile(toUserId, companyId);
    if (!guardData?.profile) {
      return prepareErrorResponse(req, res, "asset.guard_not_found", StatusCodes.NOT_FOUND);
    }
    if (!guardData.profile.siteId) {
      return prepareErrorResponse(req, res, "asset.guard_no_site", StatusCodes.BAD_REQUEST);
    }
    if (toSiteId && String(guardData.profile.siteId) !== String(toSiteId)) {
      return prepareErrorResponse(req, res, "asset.guard_not_at_site", StatusCodes.BAD_REQUEST);
    }

    const resolvedToSiteId = new mongoose.Types.ObjectId(String(guardData.profile.siteId));

    const batch = await AssetAssignmentBatch.create({
      companyId,
      level: AssetAssignmentLevel.SUPERVISOR_TO_GUARD,
      fromUserId: req.user._id,
      toUserId,
      toSiteId: resolvedToSiteId,
      status: AssetAssignmentBatchStatus.PENDING_HANDOVER,
      notes: notes?.trim() || null,
      createdBy: req.user._id,
      isDeleted: 0,
    });

    for (const asset of assets) {
      const from = holderSnapshot(asset);
      const line = await AssetAssignmentLine.create({
        batchId: batch._id,
        assetId: asset._id,
        status: AssetAssignmentLineStatus.PENDING_HANDOVER,
        conditionAtAssign: conditionAtAssign ?? asset.condition,
        previousStatus: asset.status,
        previousSupervisorId: asset.currentSupervisorId,
        previousGuardId: asset.currentGuardId,
        previousSiteId: asset.currentSiteId,
      });

      const nextHolders = {
        status: AssetStatus.PENDING_HANDOVER,
        currentSupervisorId: null as ObjectIdLike | null,
        currentGuardId: toUserId,
        currentSiteId: resolvedToSiteId,
      };
      await applyAssetHolders(asset._id, nextHolders);
      await writeAssetHistory({
        assetId: asset._id,
        actorId: req.user._id,
        action: AssetAssignmentAction.ASSIGN,
        batchId: batch._id,
        lineId: line._id,
        from,
        to: nextHolders,
        notes,
      });
    }

    return prepareSuccessResponse(StatusCodes.CREATED, req, res, "asset.assigned", {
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

const loadCompanyBatch = async (
  batchId: string,
  companyId: ObjectIdLike
) => {
  if (!mongoose.Types.ObjectId.isValid(batchId)) return null;
  return AssetAssignmentBatch.findOne({
    _id: batchId,
    companyId,
    isDeleted: 0,
  });
};

export const handoverAssignment = async (req: Request, res: Response) => {
  try {
    const denied = assertAssignAccess(req, res);
    if (denied) return denied;

    const companyId = await getCompanyId(req);
    const batch = await loadCompanyBatch(routeParam(req.params.batchId), companyId);
    if (!batch) {
      return prepareErrorResponse(req, res, "asset.batch_not_found", StatusCodes.NOT_FOUND);
    }
    if (batch.status !== AssetAssignmentBatchStatus.PENDING_HANDOVER) {
      return prepareErrorResponse(req, res, "asset.batch_not_pending", StatusCodes.BAD_REQUEST);
    }

    const lines = await AssetAssignmentLine.find({
      batchId: batch._id,
      status: AssetAssignmentLineStatus.PENDING_HANDOVER,
    });
    if (!lines.length) {
      return prepareErrorResponse(req, res, "asset.batch_not_pending", StatusCodes.BAD_REQUEST);
    }

    for (const line of lines) {
      const asset = await Asset.findOne({ _id: line.assetId, ...companyQuery(companyId) });
      if (!asset) continue;
      const from = holderSnapshot(asset);
      line.status = AssetAssignmentLineStatus.ACTIVE;
      line.handoverAt = new Date();
      await line.save();

      const nextHolders = {
        status:
          batch.level === AssetAssignmentLevel.COMPANY_TO_SUPERVISOR
            ? AssetStatus.WITH_SUPERVISOR
            : AssetStatus.WITH_GUARD,
        currentSupervisorId: asset.currentSupervisorId,
        currentGuardId:
          batch.level === AssetAssignmentLevel.SUPERVISOR_TO_GUARD ? batch.toUserId : null,
        currentSiteId: batch.toSiteId,
      };
      await applyAssetHolders(asset._id, nextHolders);
      await writeAssetHistory({
        assetId: asset._id,
        actorId: req.user._id,
        action: AssetAssignmentAction.HANDOVER,
        batchId: batch._id,
        lineId: line._id,
        from,
        to: nextHolders,
        notes: req.body.notes,
      });
    }

    await refreshBatchStatus(batch._id);
    return prepareSuccessResponse(StatusCodes.OK, req, res, "asset.handover_confirmed", {
      batchId: batch._id,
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

export const returnAssignment = async (req: Request, res: Response) => {
  try {
    const denied = assertAssignAccess(req, res);
    if (denied) return denied;

    const companyId = await getCompanyId(req);
    const batch = await loadCompanyBatch(routeParam(req.params.batchId), companyId);
    if (!batch) {
      return prepareErrorResponse(req, res, "asset.batch_not_found", StatusCodes.NOT_FOUND);
    }
    if (
      ![
        AssetAssignmentBatchStatus.ACTIVE,
        AssetAssignmentBatchStatus.PARTIALLY_RETURNED,
      ].includes(batch.status)
    ) {
      return prepareErrorResponse(req, res, "asset.batch_not_active", StatusCodes.BAD_REQUEST);
    }

    const lineFilter: any = {
      batchId: batch._id,
      status: AssetAssignmentLineStatus.ACTIVE,
    };
    if (Array.isArray(req.body.lineIds) && req.body.lineIds.length) {
      lineFilter._id = { $in: req.body.lineIds };
    }

    const lines = await AssetAssignmentLine.find(lineFilter);
    if (!lines.length) {
      return prepareErrorResponse(req, res, "asset.no_returnable_lines", StatusCodes.BAD_REQUEST);
    }

    for (const line of lines) {
      const asset = await Asset.findOne({ _id: line.assetId, ...companyQuery(companyId) });
      if (!asset) continue;

      if (
        batch.level === AssetAssignmentLevel.COMPANY_TO_SUPERVISOR &&
        asset.status !== AssetStatus.WITH_SUPERVISOR
      ) {
        continue;
      }
      if (
        batch.level === AssetAssignmentLevel.SUPERVISOR_TO_GUARD &&
        asset.status !== AssetStatus.WITH_GUARD
      ) {
        continue;
      }

      const from = holderSnapshot(asset);
      line.status = AssetAssignmentLineStatus.RETURNED;
      line.returnedAt = new Date();
      if (req.body.conditionAtReturn != null) line.conditionAtReturn = req.body.conditionAtReturn;
      if (req.body.damageNotes != null) line.damageNotes = req.body.damageNotes;
      if (req.body.lostNotes != null) line.lostNotes = req.body.lostNotes;
      await line.save();

      const nextHolders = {
        status: AssetStatus.AVAILABLE,
        currentSupervisorId: null as ObjectIdLike | null,
        currentGuardId: null as ObjectIdLike | null,
        currentSiteId: null as ObjectIdLike | null,
        condition: req.body.conditionAtReturn ?? asset.condition,
      };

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
    }

    await refreshBatchStatus(batch._id);
    return prepareSuccessResponse(StatusCodes.OK, req, res, "asset.returned", {
      batchId: batch._id,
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

export const cancelAssignment = async (req: Request, res: Response) => {
  try {
    const denied = assertAssignAccess(req, res);
    if (denied) return denied;

    const companyId = await getCompanyId(req);
    const batch = await loadCompanyBatch(routeParam(req.params.batchId), companyId);
    if (!batch) {
      return prepareErrorResponse(req, res, "asset.batch_not_found", StatusCodes.NOT_FOUND);
    }
    if (batch.status !== AssetAssignmentBatchStatus.PENDING_HANDOVER) {
      return prepareErrorResponse(req, res, "asset.batch_not_pending", StatusCodes.BAD_REQUEST);
    }

    const lines = await AssetAssignmentLine.find({
      batchId: batch._id,
      status: AssetAssignmentLineStatus.PENDING_HANDOVER,
    });

    for (const line of lines) {
      const asset = await Asset.findOne({ _id: line.assetId, ...companyQuery(companyId) });
      if (!asset) continue;
      const from = holderSnapshot(asset);
      line.status = AssetAssignmentLineStatus.CANCELLED;
      await line.save();

      const nextHolders = {
        status: (line.previousStatus as AssetStatus) || AssetStatus.AVAILABLE,
        currentSupervisorId: line.previousSupervisorId,
        currentGuardId: line.previousGuardId,
        currentSiteId: line.previousSiteId,
      };
      await applyAssetHolders(asset._id, nextHolders);
      await writeAssetHistory({
        assetId: asset._id,
        actorId: req.user._id,
        action: AssetAssignmentAction.CANCEL,
        batchId: batch._id,
        lineId: line._id,
        from,
        to: nextHolders,
        notes: req.body.notes,
      });
    }

    await refreshBatchStatus(batch._id);
    return prepareSuccessResponse(StatusCodes.OK, req, res, "asset.cancelled", {
      batchId: batch._id,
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
    if (!fromGuard.profile.siteId || !toGuard.profile.siteId) {
      return prepareErrorResponse(req, res, "asset.guard_no_site", StatusCodes.BAD_REQUEST);
    }
    if (String(fromGuard.profile.siteId) !== String(toGuard.profile.siteId)) {
      return prepareErrorResponse(req, res, "asset.guards_different_site", StatusCodes.BAD_REQUEST);
    }

    if (req.user.userType === UserType.SITES) {
      if (String(fromGuard.profile.siteId) !== String(req.user._id)) {
        return prepareErrorResponse(req, res, "asset.unauthorized", StatusCodes.FORBIDDEN);
      }
    }

    const from = holderSnapshot(asset);
    const nextHolders = {
      status: AssetStatus.WITH_GUARD,
      currentSupervisorId: asset.currentSupervisorId,
      currentGuardId: toGuardId,
      currentSiteId: toGuard.profile.siteId,
    };
    await applyAssetHolders(asset._id, nextHolders);
    await writeAssetHistory({
      assetId: asset._id,
      actorId: req.user._id,
      action: AssetAssignmentAction.REASSIGN,
      from,
      to: nextHolders,
      notes,
    });

    const populated = await Asset.findById(asset._id).populate(ASSET_POPULATE).lean();
    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "asset.reassigned",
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

export const lookupAssetHolders = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const kind = String(req.query.kind || "supervisor");
    const search = (req.query.search as string)?.trim();
    const siteId = req.query.siteId as string;
    const query: any = { companyId, isDeleted: 0, isActive: 1 };

    if (kind === "guard") {
      query.userType = UserType.GUARD;
      if (req.user.userType === UserType.SITES) {
        const guardIds = await getSiteGuardUserIds(companyId, req.user._id);
        query._id = { $in: guardIds };
      } else if (siteId && mongoose.Types.ObjectId.isValid(siteId)) {
        const guardIds = await getSiteGuardUserIds(companyId, siteId);
        query._id = { $in: guardIds };
      }
    } else {
      query.userType = UserType.SUPERVISOR;
    }

    if (search) {
      query.name = new RegExp(escapeRegex(search), "i");
    }

    const users = await User.find(query).select("name email").sort({ name: 1 }).limit(100).lean();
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
