"use client";

import type { ReactNode } from "react";
import { Check, Pencil, Repeat2, Trash2, Undo2, UserPlus, X } from "lucide-react";
import Swal from "sweetalert2";
import { toast } from "react-toastify";
import { fireSwal } from "@/lib/swal";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  AssetAssignmentBatchStatus,
  AssetAssignmentLevel,
  AssetAssignmentLineStatus,
  AssetStatus,
} from "@/actions/clientCommon";
import {
  cancelAssetAssignmentApi,
  deleteAssetApi,
  handoverAssetAssignmentApi,
  returnAssetAssignmentApi,
  updateAssetStatusApi,
} from "@/actions/assetAction";

interface Props {
  asset: any;
  t: (key: string) => string;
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

  const isPendingHandover =
    canAssign &&
    asset.status === AssetStatus.PENDING_HANDOVER &&
    assignment?.lineStatus === AssetAssignmentLineStatus.PENDING_HANDOVER &&
    assignment?.batchId;
  const canReturn =
    canAssign &&
    assignment?.batchId &&
    [AssetAssignmentBatchStatus.ACTIVE, AssetAssignmentBatchStatus.PARTIALLY_RETURNED].includes(
      assignment.batchStatus
    ) &&
    ((assignment.level === AssetAssignmentLevel.SUPERVISOR_TO_GUARD &&
      asset.status === AssetStatus.WITH_GUARD) ||
      (assignment.level === AssetAssignmentLevel.COMPANY_TO_SUPERVISOR &&
        asset.status === AssetStatus.WITH_SUPERVISOR));

  const confirmThen = async (title: string, text: string, next: () => void) => {
    if (await askConfirm(title, text, yes, cancel)) next();
  };

  const confirmAndRun = (
    title: string,
    text: string,
    fn: () => Promise<any>,
    fallback: string,
    afterSuccess?: () => void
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
            Swal.showValidationMessage(response?.error?.error || t("common.failed"));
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
      {canAssign &&
        asset.status === AssetStatus.AVAILABLE &&
        asset.isActive === 1 &&
        renderButton(
          t("asset.assign"),
          onAssign,
          <UserPlus className="size-4" />,
          { variant: iconOnly ? "lightPrimary" : "default" }
        )}
      {isPendingHandover &&
        renderButton(
          t("asset.confirm_handover"),
          () =>
            confirmAndRun(
              t("asset.handover_confirm_title"),
              t("asset.handover_confirm_text"),
              () => handoverAssetAssignmentApi(assignment.batchId),
              t("asset.success_handover")
            ),
          <Check className="size-4" />,
          { variant: iconOnly ? "lightSuccess" : "default" }
        )}
      {isPendingHandover &&
        renderButton(
          t("asset.cancel_assignment"),
          () =>
            confirmAndRun(
              t("asset.cancel_confirm_title"),
              t("asset.cancel_confirm_text"),
              () => cancelAssetAssignmentApi(assignment.batchId),
              t("asset.success_cancelled")
            ),
          <X className="size-4" />,
          { variant: iconOnly ? "lightDanger" : "outline" }
        )}
      {canReturn &&
        renderButton(
          t("asset.return_asset"),
          () =>
            confirmAndRun(
              t("asset.return_confirm_title"),
              t("asset.return_confirm_text"),
              () => returnAssetAssignmentApi(assignment.batchId),
              t("asset.success_returned")
            ),
          <Undo2 className="size-4" />,
          { variant: iconOnly ? "lightWarning" : "outline" }
        )}
      {canReassign &&
        asset.status === AssetStatus.WITH_GUARD &&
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
