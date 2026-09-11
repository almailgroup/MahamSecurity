import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import { Asset } from "../../models/assetModel";
import { AssetCategory } from "../../models/assetCategoryModel";
import { AssetAssignmentHistory } from "../../models/assetAssignmentHistoryModel";
import { AssetAssignmentBatch } from "../../models/assetAssignmentBatchModel";
import { AssetAssignmentLine } from "../../models/assetAssignmentLineModel";
import { Guard } from "../../models/guardModel";
import { User } from "../../models/userModel";
import { Permission } from "../../models/permissionModel";
import {
  AssetAssignmentAction,
  AssetAssignmentBatchStatus,
  AssetAssignmentLineStatus,
  AssetAssignmentLevel,
  AssetStatus,
  RolePermissionType,
  UserType,
} from "../enum";
import { throwError } from "../handler/errorHandler";

const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

export type ObjectIdLike = mongoose.Types.ObjectId | mongoose.Schema.Types.ObjectId | string;

export const ASSET_PERMISSIONS = [
  {
    permissionName: "asset_list",
    showName: { en: "List Assets", ar: "عرض الأصول", hi: "संपत्ति सूची", ur: "اثاثہ کی فہرست" },
  },
  {
    permissionName: "asset_view",
    showName: { en: "View Asset", ar: "عرض الأصل", hi: "संपत्ति देखें", ur: "اثاثہ دیکھیں" },
  },
  {
    permissionName: "asset_add",
    showName: { en: "Add Asset", ar: "إضافة أصل", hi: "संपत्ति जोड़ें", ur: "اثاثہ شامل کریں" },
  },
  {
    permissionName: "asset_update",
    showName: { en: "Update Asset", ar: "تحديث الأصل", hi: "संपत्ति अपडेट करें", ur: "اثاثہ اپ ڈیٹ کریں" },
  },
  {
    permissionName: "asset_delete",
    showName: { en: "Delete Asset", ar: "حذف الأصل", hi: "संपत्ति हटाएं", ur: "اثاثہ حذف کریں" },
  },
  {
    permissionName: "asset_assign",
    showName: { en: "Assign Asset", ar: "تعيين الأصل", hi: "संपत्ति असाइन करें", ur: "اثاثہ تفویض کریں" },
  },
];

export const ASSET_CATEGORY_PERMISSIONS = [
  {
    permissionName: "asset_category_list",
    showName: { en: "List Asset Categories", ar: "عرض فئات الأصول", hi: "संपत्ति श्रेणी सूची", ur: "اثاثہ کیٹیگری کی فہرست" },
  },
  {
    permissionName: "asset_category_add",
    showName: { en: "Add Asset Category", ar: "إضافة فئة أصل", hi: "संपत्ति श्रेणी जोड़ें", ur: "اثاثہ کیٹیگری شامل کریں" },
  },
  {
    permissionName: "asset_category_update",
    showName: { en: "Update Asset Category", ar: "تحديث فئة الأصل", hi: "संपत्ति श्रेणी अपडेट करें", ur: "اثاثہ کیٹیگری اپ ڈیٹ کریں" },
  },
];

const MODULE_NAME = {
  en: "Assets",
  ar: "الأصول",
  hi: "संपत्तियाँ",
  ur: "اثاثہ",
};

const CATEGORY_MODULE_NAME = {
  en: "Asset Categories",
  ar: "فئات الأصول",
  hi: "संपत्ति श्रेणियाँ",
  ur: "اثاثہ کیٹیگریز",
};

export async function ensureAssetPermissions() {
  await Permission.updateMany(
    {
      permissionName: "asset_category_delete",
      type: RolePermissionType.COMPANY,
      isDeleted: 0,
    },
    { $set: { isDeleted: 1, status: 0 } }
  );

  const groups = [
    { perms: ASSET_PERMISSIONS, moduleName: MODULE_NAME },
    { perms: ASSET_CATEGORY_PERMISSIONS, moduleName: CATEGORY_MODULE_NAME },
  ];

  for (const group of groups) {
    for (const perm of group.perms) {
      const existing = await Permission.findOne({
        permissionName: perm.permissionName,
        type: RolePermissionType.COMPANY,
        isDeleted: 0,
      });
      if (existing) continue;
      await Permission.create({
        permissionName: perm.permissionName,
        type: RolePermissionType.COMPANY,
        status: 1,
        isDeleted: 0,
        en: { showName: perm.showName.en, moduleName: group.moduleName.en },
        ar: { showName: perm.showName.ar, moduleName: group.moduleName.ar },
        hi: { showName: perm.showName.hi, moduleName: group.moduleName.hi },
        ur: { showName: perm.showName.ur, moduleName: group.moduleName.ur },
      });
    }
  }
}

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
  return [UserType.COMPANY, UserType.SUPERVISOR].includes(userType);
}

export function canAssignBatch(userType: number) {
  return [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES].includes(userType);
}

export function canUpdateAssetStatus(userType: number) {
  return [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES].includes(userType);
}

export function canReassignGuard(userType: number) {
  return [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES].includes(userType);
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
  assetTag: string;
  serialNumber?: string | null;
  excludeId?: ObjectIdLike;
}) {
  const companyId = new mongoose.Types.ObjectId(String(params.companyId));
  const tagQuery: any = {
    companyId,
    isDeleted: 0,
    assetTag: params.assetTag.trim(),
  };
  if (params.excludeId) tagQuery._id = { $ne: new mongoose.Types.ObjectId(String(params.excludeId)) };
  const tagExists = await Asset.exists(tagQuery);
  if (tagExists) {
    throwError("asset.asset_tag_exists", StatusCodes.CONFLICT, { field: "assetTag" });
  }

  const serial = params.serialNumber?.trim();
  if (serial) {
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
}

export function holderSnapshot(asset: {
  status?: number | null;
  currentSupervisorId?: ObjectIdLike | null;
  currentGuardId?: ObjectIdLike | null;
  currentSiteId?: ObjectIdLike | null;
}) {
  return {
    status: asset.status ?? null,
    currentSupervisorId: asset.currentSupervisorId ?? null,
    currentGuardId: asset.currentGuardId ?? null,
    currentSiteId: asset.currentSiteId ?? null,
  };
}

export async function applyAssetHolders(
  assetId: ObjectIdLike,
  holders: {
    status: AssetStatus;
    currentSupervisorId?: ObjectIdLike | null;
    currentGuardId?: ObjectIdLike | null;
    currentSiteId?: ObjectIdLike | null;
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
  await Asset.updateOne({ _id: assetId }, { $set: update });
}

export async function writeAssetHistory(params: {
  assetId: ObjectIdLike;
  actorId: ObjectIdLike;
  action: AssetAssignmentAction;
  batchId?: ObjectIdLike | null;
  lineId?: ObjectIdLike | null;
  from?: {
    status?: number | null;
    currentSupervisorId?: ObjectIdLike | null;
    currentGuardId?: ObjectIdLike | null;
    currentSiteId?: ObjectIdLike | null;
  };
  to?: {
    status?: number | null;
    currentSupervisorId?: ObjectIdLike | null;
    currentGuardId?: ObjectIdLike | null;
    currentSiteId?: ObjectIdLike | null;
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

export async function getSupervisorUser(
  supervisorId: ObjectIdLike,
  companyId: ObjectIdLike
) {
  return User.findOne({
    _id: supervisorId,
    userType: UserType.SUPERVISOR,
    companyId,
    isDeleted: 0,
  });
}

export function resolveBatchHolders(level: AssetAssignmentLevel, toUserId: mongoose.Types.ObjectId, toSiteId?: mongoose.Types.ObjectId | null) {
  if (level === AssetAssignmentLevel.COMPANY_TO_SUPERVISOR) {
    return {
      pending: {
        status: AssetStatus.PENDING_HANDOVER,
        currentSupervisorId: toUserId,
        currentGuardId: null,
        currentSiteId: null,
      },
      active: {
        status: AssetStatus.WITH_SUPERVISOR,
        currentSupervisorId: toUserId,
        currentGuardId: null,
        currentSiteId: null,
      },
    };
  }
  return {
    pending: {
      status: AssetStatus.PENDING_HANDOVER,
      currentSupervisorId: null as mongoose.Types.ObjectId | null,
      currentGuardId: toUserId,
      currentSiteId: toSiteId || null,
    },
    active: {
      status: AssetStatus.WITH_GUARD,
      currentSupervisorId: null as mongoose.Types.ObjectId | null,
      currentGuardId: toUserId,
      currentSiteId: toSiteId || null,
    },
  };
}

export async function refreshBatchStatus(batchId: ObjectIdLike) {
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

export function userName(user: any) {
  if (!user) return null;
  if (typeof user === "object" && user.name) return user.name;
  return null;
}

export async function loadActiveAssignments(assetIds: ObjectIdLike[]) {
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

  const latestByAsset = new Map<string, any>();
  for (const line of lines) {
    const key = String(line.assetId);
    if (!latestByAsset.has(key)) latestByAsset.set(key, line);
  }

  const batchIds = [...new Set([...latestByAsset.values()].map((line) => String(line.batchId)))];
  const batches = await AssetAssignmentBatch.find({
    _id: { $in: batchIds },
    isDeleted: 0,
  }).lean();
  const batchById = new Map(batches.map((batch) => [String(batch._id), batch]));

  const result = new Map<string, any>();
  for (const [assetId, line] of latestByAsset) {
    const batch = batchById.get(String(line.batchId));
    if (!batch) continue;
    result.set(assetId, {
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
  }
  return result;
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
