import {
  AssetAssignmentBatchStatus,
  AssetAssignmentLevel,
  AssetAssignmentLineStatus,
  AssetCategory,
  AssetCondition,
  AssetStatus,
} from "@/actions/clientCommon";

export const IMAGE_BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL || "";

export const assetImageUrl = (path?: string | null) => {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  return `${IMAGE_BASE_URL}/${path}`;
};

export const categoryLabel = (
  t: (key: string) => string,
  category?: number | string | { _id?: string; title?: string } | null,
  categoryName?: string | null
) => {
  if (categoryName) return categoryName;
  if (category && typeof category === "object" && category.title) return category.title;
  if (typeof category === "number") {
    switch (category) {
      case AssetCategory.UNIFORM:
        return t("asset.category_uniform");
      case AssetCategory.EQUIPMENT:
        return t("asset.category_equipment");
      case AssetCategory.DEVICE:
        return t("asset.category_device");
      case AssetCategory.VEHICLE:
        return t("asset.category_vehicle");
      case AssetCategory.OTHER:
        return t("asset.category_other");
      default:
        return "-";
    }
  }
  return "-";
};

export const conditionLabel = (t: (key: string) => string, condition?: number) => {
  switch (condition) {
    case AssetCondition.GOOD:
      return t("asset.condition_good");
    case AssetCondition.FAIR:
      return t("asset.condition_fair");
    case AssetCondition.DAMAGED:
      return t("asset.condition_damaged");
    case AssetCondition.LOST:
      return t("asset.condition_lost");
    default:
      return "-";
  }
};

export const statusLabel = (t: (key: string) => string, status?: number) => {
  switch (status) {
    case AssetStatus.AVAILABLE:
      return t("asset.status_available");
    case AssetStatus.PENDING_HANDOVER:
      return t("asset.status_pending_handover");
    case AssetStatus.WITH_SUPERVISOR:
      return t("asset.status_with_supervisor");
    case AssetStatus.WITH_GUARD:
      return t("asset.status_with_guard");
    default:
      return "-";
  }
};

export const statusBadgeVariant = (status?: number) => {
  switch (status) {
    case AssetStatus.AVAILABLE:
      return "lightSuccess" as const;
    case AssetStatus.PENDING_HANDOVER:
      return "lightWarning" as const;
    case AssetStatus.WITH_SUPERVISOR:
      return "lightPrimary" as const;
    case AssetStatus.WITH_GUARD:
      return "lightOrange" as const;
    default:
      return "secondary" as const;
  }
};

export const actionLabel = (t: (key: string) => string, action?: string) => {
  const key = `asset.action_${String(action || "").toLowerCase()}`;
  const translated = t(key);
  return translated === key ? action || "-" : translated;
};

export const assignmentLevelLabel = (t: (key: string) => string, level?: number) => {
  if (level === AssetAssignmentLevel.COMPANY_TO_SUPERVISOR) return t("asset.level_company_to_supervisor");
  if (level === AssetAssignmentLevel.SUPERVISOR_TO_GUARD) return t("asset.level_supervisor_to_guard");
  return "-";
};

export const batchStatusLabel = (t: (key: string) => string, status?: number) => {
  switch (status) {
    case AssetAssignmentBatchStatus.PENDING_HANDOVER:
      return t("asset.status_pending_handover");
    case AssetAssignmentBatchStatus.ACTIVE:
      return t("asset.batch_active");
    case AssetAssignmentBatchStatus.PARTIALLY_RETURNED:
      return t("asset.batch_partially_returned");
    case AssetAssignmentBatchStatus.RETURNED:
      return t("asset.batch_returned");
    case AssetAssignmentBatchStatus.CANCELLED:
      return t("asset.batch_cancelled");
    default:
      return "-";
  }
};

export const lineStatusLabel = (t: (key: string) => string, status?: number) => {
  switch (status) {
    case AssetAssignmentLineStatus.PENDING_HANDOVER:
      return t("asset.status_pending_handover");
    case AssetAssignmentLineStatus.ACTIVE:
      return t("asset.batch_active");
    case AssetAssignmentLineStatus.RETURNED:
      return t("asset.batch_returned");
    case AssetAssignmentLineStatus.CANCELLED:
      return t("asset.batch_cancelled");
    default:
      return "-";
  }
};
