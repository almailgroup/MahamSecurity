"use client";

import type { ReactNode } from "react";
import { Pencil, Repeat2, Trash2, Undo2, UserPlus } from "lucide-react";
import Swal from "sweetalert2";
import { toast } from "react-toastify";
import { fireSwal } from "@/lib/swal";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  AssetAssignmentBatchStatus,
  AssetAssignmentLevel,
  AssetStatus,
  UserType,
} from "@/actions/clientCommon";
import {
  deleteAssetApi,
  returnAssetAssignmentApi,
  updateAssetStatusApi,
} from "@/actions/assetAction";

interface Props {
  asset: any;
  t: (key: string) => string;
  userType?: number;
  canUpdate: boolean;
  canAssign: boolean;
  canToggleStatus: boolean;
  canDelete: boolean;
  canReassign: boolean;
  onEdit: () => void;
  onAssign: () => void;
  onReassign: () => void;
  onSuccess: () => void;
  onDeleted?: () => void;
  iconOnly?: boolean;
  showStatusToggle?: boolean;
}

const askConfirm = (
  title: string,
  text: string,
  confirmButtonText: string,
  cancelButtonText: string
) =>
  new Promise<boolean>((resolve) => {
    window.setTimeout(async () => {
      const result = await fireSwal({
        title,
        text,
        icon: "warning",
        showCancelButton: true,
        focusConfirm: false,
        confirmButtonColor: "#3085d6",
        cancelButtonColor: "#d33",
        confirmButtonText,
        cancelButtonText,
        allowOutsideClick: () => !Swal.isLoading(),
      });
      resolve(!!result.isConfirmed);
    }, 0);
  });

const AssetActionButtons = ({
  asset,
  t,
  userType,
  canUpdate,
  canAssign,
  canToggleStatus,
  canDelete,
  canReassign,
  onEdit,
  onAssign,
  onReassign,
  onSuccess,
  onDeleted,
  iconOnly = false,
  showStatusToggle = true,
}: Props) => {
  const assignment = asset?.activeAssignment;
  const yes = t("common.yes");
  const cancel = t("common.cancel");
  const isSiteActor = Number(userType) === UserType.SITES;
  const isGuardActor = Number(userType) === UserType.GUARD;

  const canReturn =
    assignment?.batchId &&
    [AssetAssignmentBatchStatus.ACTIVE, AssetAssignmentBatchStatus.PARTIALLY_RETURNED].includes(
      assignment.batchStatus
    ) &&
    (isGuardActor
      ? asset.status === AssetStatus.WITH_GUARD &&
        assignment.level === AssetAssignmentLevel.SITE_TO_GUARD &&
        asset.canReturn !== false
      : canAssign &&
        (isSiteActor
          ? asset.status === AssetStatus.WITH_GUARD &&
            assignment.level === AssetAssignmentLevel.SITE_TO_GUARD
          : (asset.status === AssetStatus.WITH_SITE &&
              assignment.level === AssetAssignmentLevel.COMPANY_TO_SITE) ||
            (asset.status === AssetStatus.WITH_GUARD &&
              assignment.level === AssetAssignmentLevel.SITE_TO_GUARD)));

  const canAssignNow =
    canAssign &&
    asset.isActive === 1 &&
    ((!isSiteActor && !isGuardActor && asset.status === AssetStatus.AVAILABLE) ||
      (isSiteActor && asset.status === AssetStatus.WITH_SITE));

  const canReassignNow =
    canReassign && isSiteActor && asset.status === AssetStatus.WITH_GUARD;

  const confirmThen = async (title: string, text: string, next: () => void) => {
    if (await askConfirm(title, text, yes, cancel)) next();
  };

  const confirmAndRun = (
    title: string,
    text: string,
    fn: () => Promise<any>,
    fallback: string,
    afterSuccess?: () => void,
    refetchOnError = false
  ) => {
    window.setTimeout(async () => {
      const result = await fireSwal({
        title,
        text,
        icon: "warning",
        showCancelButton: true,
        focusConfirm: false,
        confirmButtonColor: "#3085d6",
        cancelButtonColor: "#d33",
        confirmButtonText: yes,
        cancelButtonText: cancel,
        allowOutsideClick: () => !Swal.isLoading(),
        showLoaderOnConfirm: true,
        preConfirm: async () => {
          const response = await fn();
          if (response?.status === 2) {
            const message =
              response?.error?.error ||
              response?.message ||
              t("common.failed");
            Swal.showValidationMessage(message);
            if (refetchOnError) {
              (afterSuccess || onSuccess)();
            }
            return false;
          }
          return response;
        },
      });
      if (!result.isConfirmed) return;
      toast.success(result.value?.message || fallback);
      (afterSuccess || onSuccess)();
    }, 0);
  };

  const handleReturn = () => {
    if (!assignment?.batchId) return;

    if (!isGuardActor) {
      confirmAndRun(
        t("asset.return_confirm_title"),
        t("asset.return_confirm_text"),
        () => returnAssetAssignmentApi(assignment.batchId),
        t("asset.success_returned"),
        onSuccess,
        true
      );
      return;
    }

    window.setTimeout(async () => {
      const choice = await fireSwal({
        title: t("asset.return_target_title"),
        text: t("asset.return_target_text"),
        icon: "question",
        showDenyButton: true,
        showCancelButton: true,
        focusConfirm: false,
        confirmButtonText: t("asset.return_to_site"),
        denyButtonText: t("asset.return_to_company"),
        cancelButtonText: cancel,
        allowOutsideClick: true,
      });

      if (choice.isDismissed) return;
      const returnTo: "site" | "company" = choice.isConfirmed ? "site" : "company";

      const response = await returnAssetAssignmentApi(assignment.batchId, { returnTo });
      if (response?.status === 2) {
        toast.error(response?.error?.error || response?.message || t("common.failed"));
        onSuccess();
        return;
      }
      toast.success(response?.message || t("asset.success_returned"));
      onSuccess();
    }, 0);
  };

  const renderButton = (
    label: string,
    onClick: () => void,
    icon: ReactNode,
    extra?: {
      variant?: "outline" | "danger" | "default" | "ghost" | "lightPrimary" | "lightSuccess" | "lightDanger" | "lightWarning" | "lightSecondary";
      className?: string;
    }
  ) => {
    const button = (
      <Button
        size={iconOnly ? "icon-sm" : "sm"}
        type="button"
        variant={iconOnly ? extra?.variant || "lightPrimary" : extra?.variant || "outline"}
        className={extra?.className}
        onClick={onClick}
      >
        {icon}
        {!iconOnly && <span className="ms-1">{label}</span>}
      </Button>
    );
    if (!iconOnly) return button;
    return (
      <Tooltip>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    );
  };

  const buttons = (
    <div className={`flex items-center gap-1 ${iconOnly ? "flex-nowrap" : "flex-wrap"}`}>
      {canUpdate &&
        renderButton(t("common.edit"), onEdit, <Pencil className="size-4" />)}
      {canAssignNow &&
        renderButton(
          isSiteActor ? t("asset.assign_to_employee") : t("asset.assign_asset"),
          onAssign,
          <UserPlus className="size-4" />,
          { variant: iconOnly ? "lightPrimary" : "default" }
        )}
      {canReturn &&
        renderButton(
          t("asset.return_asset"),
          handleReturn,
          <Undo2 className="size-4" />,
          { variant: iconOnly ? "lightWarning" : "outline" }
        )}
      {canReassignNow &&
        renderButton(
          t("asset.reassign_guard"),
          () => confirmThen(t("asset.reassign_confirm_title"), t("asset.reassign_confirm_text"), onReassign),
          <Repeat2 className="size-4" />,
          { variant: iconOnly ? "lightSecondary" : "outline" }
        )}
      {showStatusToggle &&
        canToggleStatus &&
        asset.status === AssetStatus.AVAILABLE &&
        renderButton(
          asset.isActive === 1 ? t("common.inactive") : t("common.active"),
          () => {
            const nextLabel = asset.isActive === 1 ? t("common.inactive") : t("common.active");
            confirmAndRun(
              t("asset.status_confirm_title"),
              `${t("asset.status_confirm_text")} ${nextLabel}?`,
              () => updateAssetStatusApi(asset._id, asset.isActive === 1 ? 2 : 1),
              t("asset.success_status")
            );
          },
          null
        )}
      {canDelete &&
        asset.status === AssetStatus.AVAILABLE &&
        renderButton(
          t("common.delete"),
          () =>
            confirmAndRun(
              t("asset.delete_confirm_title"),
              asset.name || t("asset.delete_confirm_text"),
              () => deleteAssetApi(asset._id),
              t("asset.success_deleted"),
              onDeleted
            ),
          <Trash2 className="size-4" />,
          { variant: iconOnly ? "lightDanger" : "danger" }
        )}
    </div>
  );

  return iconOnly ? <TooltipProvider>{buttons}</TooltipProvider> : buttons;
};

export default AssetActionButtons;
