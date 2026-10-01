import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import { Asset } from "../../models/assetModel";
import { AssetCategory } from "../../models/assetCategoryModel";
import { AssetAssignmentHistory } from "../../models/assetAssignmentHistoryModel";
import { AssetAssignmentBatch } from "../../models/assetAssignmentBatchModel";
import { AssetAssignmentLine } from "../../models/assetAssignmentLineModel";
import { Guard } from "../../models/guardModel";
import { User } from "../../models/userModel";
import {
  AssetAssignmentAction,
  AssetAssignmentBatchStatus,
  AssetAssignmentLineStatus,
  AssetAssignmentLevel,
  AssetStatus,
  UserType,
} from "../enum";
import { throwError } from "../handler/errorHandler";

const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

export type ObjectIdLike = mongoose.Types.ObjectId | mongoose.Schema.Types.ObjectId | string;

export async function assertValidAssetCategory(
  categoryId: string,
  companyId: ObjectIdLike,
  requireActive = true
) {
  if (!mongoose.Types.ObjectId.isValid(categoryId)) {
    throwError("asset.category_invalid", StatusCodes.BAD_REQUEST);
  }
  const query: any = {
    _id: categoryId,
    companyId,
    isDeleted: 0,
  };
  if (requireActive) query.isActive = 1;
  const category = await AssetCategory.findOne(query);
  if (!category) {
    throwError("asset.category_invalid", StatusCodes.BAD_REQUEST);
  }
  return category;
}

export function canMutateCatalog(userType: number) {
  return [UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType);
}

export function canAssignBatch(userType: number) {
  return [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_SUPERVISOR].includes(userType);
}

export function canUpdateAssetStatus(userType: number) {
  return [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_SUPERVISOR].includes(userType);
}

export function canReassignGuard(userType: number) {
  return userType === UserType.SITE_SUPERVISOR;
}

export function normalizeAssetPhotos(photos: any[] | null | undefined) {
  if (!Array.isArray(photos)) return [];
  return photos
    .map((item) => {
      const fileUrl = String(item?.fileUrl || item?.path || "").trim();
      const name = String(item?.name || "").trim();
      if (!fileUrl || !name) return null;
      const fileType = item?.fileType || item?.type || null;
      if (fileType && !ALLOWED_PHOTO_TYPES.includes(String(fileType))) {
        throwError("asset.photos_invalid_type", StatusCodes.BAD_REQUEST);
      }
      return {
        name,
        fileUrl,
        fileType: fileType ? String(fileType) : null,
        fileSize: item?.fileSize != null ? Number(item.fileSize) : item?.size != null ? Number(item.size) : null,
        thumbnail: item?.thumbnail ? String(item.thumbnail) : null,
      };
    })
    .filter(Boolean)
    .slice(0, 5);
}

export async function assertUniqueAssetFields(params: {
  companyId: ObjectIdLike;
  serialNumber: string;
  excludeId?: unknown;
}) {
  const companyId = new mongoose.Types.ObjectId(String(params.companyId));
  const serial = params.serialNumber.trim();
  if (!serial) {
    throwError("asset.serial_required", StatusCodes.BAD_REQUEST, { field: "serialNumber" });
  }

  const serialQuery: any = {
    companyId,
    isDeleted: 0,
    serialNumber: { $regex: `^${serial.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
  };
  if (params.excludeId) serialQuery._id = { $ne: new mongoose.Types.ObjectId(String(params.excludeId)) };
  const serialExists = await Asset.exists(serialQuery);
  if (serialExists) {
    throwError("asset.serial_exists", StatusCodes.CONFLICT, { field: "serialNumber" });
  }
}

export function holderSnapshot(asset: {
  status?: number | null;
  currentSupervisorId?: unknown;
  currentGuardId?: unknown;
  currentSiteId?: unknown;
}) {
  return {
    status: asset.status ?? null,
    currentSupervisorId: (asset.currentSupervisorId ?? null) as ObjectIdLike | null,
    currentGuardId: (asset.currentGuardId ?? null) as ObjectIdLike | null,
    currentSiteId: (asset.currentSiteId ?? null) as ObjectIdLike | null,
  };
}

export async function applyAssetHolders(
  assetId: unknown,
  holders: {
    status: AssetStatus;
    currentSupervisorId?: unknown;
    currentGuardId?: unknown;
    currentSiteId?: unknown;
    condition?: number | null;
  }
) {
  const update: any = {
    status: holders.status,
    currentSupervisorId: holders.currentSupervisorId || null,
    currentGuardId: holders.currentGuardId || null,
    currentSiteId: holders.currentSiteId || null,
  };
  if (holders.condition != null) {
    update.condition = holders.condition;
  }
  // Company pool must clear site/guard holders even if callers pass leftovers.
  if (holders.status === AssetStatus.AVAILABLE) {
    update.currentSupervisorId = null;
    update.currentGuardId = null;
    update.currentSiteId = null;
  }
  await Asset.updateOne({ _id: assetId }, { $set: update });
}

/**
 * Resolve asset holders after a return.
 * - Site returning an employee asset → WITH_SITE (site pool)
 * - Site / company / supervisor returning a site-pool asset → AVAILABLE
 * - Guard with returnTo="site" → WITH_SITE
 * - Guard with returnTo="company" → AVAILABLE
 */
export function resolveReturnHolders(params: {
  actorUserType: number;
  batchLevel: number;
  returnTo?: string | null;
  siteId?: ObjectIdLike | null;
  condition?: number | null;
}) {
  const actorType = Number(params.actorUserType);
  const batchLevel = Number(params.batchLevel);
  const returnTo = String(params.returnTo || "")
    .toLowerCase()
    .trim();

  const returnToSitePool =
    batchLevel === AssetAssignmentLevel.SITE_TO_GUARD &&
    (actorType === UserType.SITE_SUPERVISOR ||
      (actorType === UserType.GUARD && returnTo === "site"));

  if (returnToSitePool) {
    return {
      status: AssetStatus.WITH_SITE,
      currentSupervisorId: null as ObjectIdLike | null,
      currentGuardId: null as ObjectIdLike | null,
      currentSiteId: (params.siteId || null) as ObjectIdLike | null,
      condition: params.condition ?? null,
    };
  }

  return {
    status: AssetStatus.AVAILABLE,
    currentSupervisorId: null as ObjectIdLike | null,
    currentGuardId: null as ObjectIdLike | null,
    currentSiteId: null as ObjectIdLike | null,
    condition: params.condition ?? null,
  };
}

export async function writeAssetHistory(params: {
  assetId: unknown;
  actorId: unknown;
  action: AssetAssignmentAction;
  batchId?: unknown;
  lineId?: unknown;
  from?: {
    status?: number | null;
    currentSupervisorId?: unknown;
    currentGuardId?: unknown;
    currentSiteId?: unknown;
  };
  to?: {
    status?: number | null;
    currentSupervisorId?: unknown;
    currentGuardId?: unknown;
    currentSiteId?: unknown;
  };
  notes?: string | null;
}) {
  await AssetAssignmentHistory.create({
    assetId: params.assetId,
    batchId: params.batchId || null,
    lineId: params.lineId || null,
    action: params.action,
    fromSupervisorId: params.from?.currentSupervisorId || null,
    fromGuardId: params.from?.currentGuardId || null,
    fromSiteId: params.from?.currentSiteId || null,
    toSupervisorId: params.to?.currentSupervisorId || null,
    toGuardId: params.to?.currentGuardId || null,
    toSiteId: params.to?.currentSiteId || null,
    fromStatus: params.from?.status ?? null,
    toStatus: params.to?.status ?? null,
    actorId: params.actorId,
    notes: params.notes?.trim() || null,
  });
}

export async function getSiteGuardUserIds(
  companyId: ObjectIdLike,
  siteId: ObjectIdLike
) {
  const guards = await Guard.find({
    companyId,
    siteId,
  }).select("user");
  return guards.map((g) => g.user);
}

export async function getGuardProfile(
  guardUserId: ObjectIdLike,
  companyId: ObjectIdLike
) {
  const guardUser = await User.findOne({
    _id: guardUserId,
    userType: UserType.GUARD,
    companyId,
    isDeleted: 0,
  });
  if (!guardUser) return null;
  const profile = await Guard.findOne({ user: guardUserId });
  return { guardUser, profile };
}

export async function getSiteUser(siteUserId: ObjectIdLike, companyId: ObjectIdLike) {
  return User.findOne({
    _id: siteUserId,
    userType: UserType.SITE_SUPERVISOR,
    companyId,
    isDeleted: 0,
  });
}

export async function refreshBatchStatus(batchId: unknown) {
  const lines = await AssetAssignmentLine.find({ batchId });
  if (!lines.length) return;
  const allCancelled = lines.every((l) => l.status === AssetAssignmentLineStatus.CANCELLED);
  const allReturned = lines.every(
    (l) => l.status === AssetAssignmentLineStatus.RETURNED || l.status === AssetAssignmentLineStatus.CANCELLED
  );
  const anyReturned = lines.some((l) => l.status === AssetAssignmentLineStatus.RETURNED);
  const anyActive = lines.some((l) => l.status === AssetAssignmentLineStatus.ACTIVE);
  const anyPending = lines.some((l) => l.status === AssetAssignmentLineStatus.PENDING_HANDOVER);

  let status = AssetAssignmentBatchStatus.PENDING_HANDOVER;
  if (allCancelled) status = AssetAssignmentBatchStatus.CANCELLED;
  else if (allReturned) status = AssetAssignmentBatchStatus.RETURNED;
  else if (anyReturned && anyActive) status = AssetAssignmentBatchStatus.PARTIALLY_RETURNED;
  else if (anyActive && !anyPending) status = AssetAssignmentBatchStatus.ACTIVE;
  else if (anyPending) status = AssetAssignmentBatchStatus.PENDING_HANDOVER;

  await AssetAssignmentBatch.updateOne({ _id: batchId }, { $set: { status } });
}

/** Close leftover company→site active lines when an asset returns to the company pool. */
export async function closeActiveCompanyToSiteHoldings(assetId: ObjectIdLike) {
  const activeLines = await AssetAssignmentLine.find({
    assetId,
    status: AssetAssignmentLineStatus.ACTIVE,
  });
  if (!activeLines.length) return;

  const batches = await AssetAssignmentBatch.find({
    _id: { $in: activeLines.map((l) => l.batchId) },
    level: AssetAssignmentLevel.COMPANY_TO_SITE,
    isDeleted: 0,
  })
    .select("_id")
    .lean();
  const companyToSiteBatchIds = new Set(batches.map((b) => String(b._id)));
  if (!companyToSiteBatchIds.size) return;

  const now = new Date();
  for (const line of activeLines) {
    if (!companyToSiteBatchIds.has(String(line.batchId))) continue;
    line.status = AssetAssignmentLineStatus.RETURNED;
    line.returnedAt = now;
    await line.save();
  }
  for (const batchId of companyToSiteBatchIds) {
    await refreshBatchStatus(batchId);
  }
}

/** Ensure a company→site holding exists so company can later return a site-pooled asset. */
export async function ensureCompanyToSiteHolding(params: {
  companyId: ObjectIdLike;
  assetId: ObjectIdLike;
  siteId: ObjectIdLike;
  actorId: ObjectIdLike;
  condition?: number | null;
  notes?: string | null;
}) {
  const existingLines = await AssetAssignmentLine.find({
    assetId: params.assetId,
    status: AssetAssignmentLineStatus.ACTIVE,
  }).lean();
  if (existingLines.length) {
    const batches = await AssetAssignmentBatch.find({
      _id: { $in: existingLines.map((l) => l.batchId) },
      level: AssetAssignmentLevel.COMPANY_TO_SITE,
      isDeleted: 0,
    })
      .select("_id")
      .lean();
    if (batches.length) return;
  }

  const batch = await AssetAssignmentBatch.create({
    companyId: params.companyId,
    level: AssetAssignmentLevel.COMPANY_TO_SITE,
    fromUserId: params.actorId,
    toUserId: params.siteId,
    toSiteId: params.siteId,
    status: AssetAssignmentBatchStatus.ACTIVE,
    notes: params.notes?.trim() || null,
    createdBy: params.actorId,
    isDeleted: 0,
  });

  await AssetAssignmentLine.create({
    batchId: batch._id,
    assetId: params.assetId,
    status: AssetAssignmentLineStatus.ACTIVE,
    conditionAtAssign: params.condition ?? null,
    previousStatus: AssetStatus.WITH_GUARD,
    previousSupervisorId: null,
    previousGuardId: null,
    previousSiteId: params.siteId,
    handoverAt: new Date(),
  });
}

export function userName(user: any) {
  if (!user) return null;
  if (typeof user === "object" && user.name) return user.name;
  return null;
}

export async function loadActiveAssignments(assetIds: unknown[]) {
  const ids = assetIds
    .filter(Boolean)
    .map((id) => new mongoose.Types.ObjectId(String(id)));
  if (!ids.length) return new Map<string, any>();

  const lines = await AssetAssignmentLine.find({
    assetId: { $in: ids },
    status: {
      $in: [AssetAssignmentLineStatus.PENDING_HANDOVER, AssetAssignmentLineStatus.ACTIVE],
    },
  })
    .sort({ createdAt: -1 })
    .lean();

  const linesByAsset = new Map<string, any[]>();
  for (const line of lines) {
    const key = String(line.assetId);
    const list = linesByAsset.get(key) || [];
    list.push(line);
    linesByAsset.set(key, list);
  }

  const batchIds = [
    ...new Set(lines.map((line) => String(line.batchId))),
  ];
  const batches = await AssetAssignmentBatch.find({
    _id: { $in: batchIds },
    isDeleted: 0,
  }).lean();
  const batchById = new Map(batches.map((batch) => [String(batch._id), batch]));

  const toAssignment = (line: any, batch: any) => ({
    batchId: batch._id,
    lineId: line._id,
    level: batch.level,
    batchStatus: batch.status,
    lineStatus: line.status,
    fromUserId: batch.fromUserId,
    toUserId: batch.toUserId,
    toSiteId: batch.toSiteId,
    notes: batch.notes,
  });

  const result = new Map<string, any>();
  for (const [assetId, assetLines] of linesByAsset) {
    const assignments = assetLines
      .map((line) => {
        const batch = batchById.get(String(line.batchId));
        return batch ? toAssignment(line, batch) : null;
      })
      .filter(Boolean);
    if (assignments.length) {
      // Keep all candidates; matchActiveAssignment picks by asset status/level.
      result.set(assetId, assignments);
    }
  }
  return result;
}

export function matchActiveAssignment(
  assetStatus: number | null | undefined,
  assignmentOrList: any | any[] | null
) {
  if (!assignmentOrList) return null;
  const assignments = Array.isArray(assignmentOrList)
    ? assignmentOrList
    : [assignmentOrList];
  if (!assignments.length) return null;

  const status = Number(assetStatus);
  if (status === AssetStatus.AVAILABLE) return null;

  if (status === AssetStatus.WITH_SITE) {
    return (
      assignments.find(
        (a) => Number(a.level) === AssetAssignmentLevel.COMPANY_TO_SITE
      ) || null
    );
  }
  if (status === AssetStatus.WITH_GUARD) {
    return (
      assignments.find(
        (a) => Number(a.level) === AssetAssignmentLevel.SITE_TO_GUARD
      ) || null
    );
  }
  return assignments[0] || null;
}

export function formatAssetDoc(asset: any) {
  const supervisor = asset.currentSupervisorId;
  const guard = asset.currentGuardId;
  const site = asset.currentSiteId;
  const addedBy = asset.addedBy;
  const category = asset.category;
  const categoryIsDoc = category && typeof category === "object" && (category.title || category._id);
  return {
    ...asset,
    category: categoryIsDoc ? category._id || category : category,
    categoryName: categoryIsDoc ? category.title || null : null,
    currentSupervisorId: supervisor?._id || supervisor || null,
    currentSupervisorName: userName(supervisor),
    currentGuardId: guard?._id || guard || null,
    currentGuardName: userName(guard),
    currentSiteId: site?._id || site || null,
    currentSiteName: userName(site),
    addedBy: addedBy?._id || addedBy || null,
    addedByName: userName(addedBy),
  };
}

export const ASSET_POPULATE = [
  { path: "category", select: "title isActive" },
  { path: "currentSupervisorId", select: "name" },
  { path: "currentGuardId", select: "name" },
  { path: "currentSiteId", select: "name" },
  { path: "addedBy", select: "name" },
];
