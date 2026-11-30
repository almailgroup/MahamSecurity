"use client";

import AttendanceApprovalExistingActionsSection from "@/components/common/attendance-approval/AttendanceApprovalExistingActionsSection";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import {
    approveAttendanceApproval,
    AttendanceApprovalPayload,
    getAttendanceApprovalDetail,
} from "@/actions/attendanceApprovalAction";
import { loadApprovalShiftContext } from "@/helpers/attendanceApprovalActionUiHelper";
import { handleApiError } from "@/lib/validation";
import { Loader, Image as ImageIcon } from "lucide-react";
import { FC, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import SelfiePreviewModal from "@/components/common/attendance/SelfiePreviewModal";
import { getAttendanceApprovalTypeLabel, getAttendanceApprovalActualTimeLabel, getAttendanceApprovalTypeBadgeVariant } from "@/helpers/attendanceApprovalTypeHelper";
import { formatAttendanceCheckInOutDateTime } from "@/helpers/timezoneHelper";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";

interface Props {
    open: boolean;
    close: () => void;
    onCompleted?: () => void;
    editData: AttendanceApprovalPayload | null;
    companyTimezone?: string;
    t: (key: string) => string;
}

const approvalDialogContentClass =
    "flex w-[calc(100vw-1.5rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0 max-h-[min(92dvh,100%)] sm:w-full top-[max(1rem,50%-46dvh)] translate-y-0 sm:top-[50%] sm:translate-y-[-50%]";

const AttendanceApprovalApproveModal: FC<Props> = ({
    open,
    close,
    onCompleted,
    editData,
    companyTimezone = "",
    t,
}) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const [selfieModalImage, setSelfieModalImage] = useState("");

    const { data: shiftContext, isLoading: isShiftContextLoading } = useQuery(
        ["approval-shift-context-approve", editData?._id],
        async () => {
            if (!editData?._id) return null;
            return loadApprovalShiftContext(editData._id);
        },
        { enabled: open && !!editData?._id, refetchOnWindowFocus: false, staleTime: 30_000 }
    );

    const { data: fullApprovalDetail, isLoading: isDetailLoading } = useQuery(
        ["attendance-approval-detail-modal-approve", editData?._id],
        async () => {
            if (!editData?._id) return null;
            const res = await getAttendanceApprovalDetail(editData._id);
            return res.data as AttendanceApprovalPayload;
        },
        { enabled: open && !!editData?._id, refetchOnWindowFocus: false, staleTime: 30_000 }
    );

    const resolvedEditData = fullApprovalDetail || editData;

    const handleClose = () => {
        close();
        setBtnLoading(false);
    };

    useHeadlessDialogEscapeClose(open, handleClose);

    const handleApprove = async () => {
        if (!editData?._id) return;

        setBtnLoading(true);
        try {
            const response = await approveAttendanceApproval({ approvalRequestId: editData._id });
            if (response?.status === 2) {
                handleApiError(response);
                return;
            }
            toast.success(response?.message || t("attendance.approval_success"));
            queryClient.invalidateQueries(["attendance-approval-list"]);
            queryClient.invalidateQueries(["attendance-approval-detail"]);
            queryClient.invalidateQueries(["attendance-list"]);
            queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
            queryClient.invalidateQueries(["todayAttendanceSummary"]);
            queryClient.invalidateQueries(["attendance-approval-tabs-pending-counts"]);
            onCompleted?.();
            handleClose();
        } finally {
            setBtnLoading(false);
        }
    };

    const getSelfieUrl = (data: AttendanceApprovalPayload | null) => {
        if (!data) return "";
        const selfie = data.type === 1
            ? data.attendance?.selfieVerifications?.imageUrl
            : data.attendance?.checkOutSelfieVerifications?.imageUrl;
        if (!selfie) return "";
        if (/^https?:\/\//i.test(selfie)) return selfie;
        const baseUrl = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL || "";
        if (!baseUrl) return selfie;
        return `${baseUrl.replace(/\/$/, "")}/${selfie.replace(/^\//, "")}`;
    };

    const dialogTitle = t("attendance.approval_confirm_title");
    const dialogText = t("attendance.approval_confirm_text");

    return (
        <>
        <Dialog
            open={open}
            onOpenChange={(value) => {
                if (!value) handleClose();
            }}
        >
            <DialogContent className={approvalDialogContentClass}>
                <DialogHeader className="shrink-0">
                    <DialogTitle className="pr-8 text-left break-words">{dialogTitle}</DialogTitle>
                </DialogHeader>

                <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                    <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain space-y-5 px-4 py-4 sm:px-6 sm:pt-2">
                        <AttendanceApprovalExistingActionsSection
                            key={editData?._id}
                            isLoading={isShiftContextLoading}
                            shiftContext={shiftContext}
                            companyTimezone={companyTimezone}
                            guardNameFallback={editData?.guard?.name}
                            actualTimeFallback={editData?.actualTime}
                            t={t}
                            variant="highlight"
                            collapsible
                            defaultOpen={false}
                        />

                        {isDetailLoading && !editData?.guard?.name ? (
                            <div className="rounded-xl border border-border bg-card p-8 flex flex-col items-center justify-center space-y-2">
                                <Loader className="animate-spin text-muted-foreground" size={24} />
                                <p className="text-xs text-muted-foreground">{t("common.loading") || "Loading details..."}</p>
                            </div>
                        ) : resolvedEditData ? (
                            <div className="rounded-xl border border-border bg-card p-4 space-y-4">
                                <div className="flex items-center justify-between border-b pb-2">
                                    <span className="text-sm font-semibold text-foreground">
                                        {t("attendance.approval_details_tab_request")}
                                    </span>
                                    <Badge variant={getAttendanceApprovalTypeBadgeVariant(resolvedEditData.type)} size="sm" className="shrink-0 text-xs font-medium">
                                        {getAttendanceApprovalTypeLabel(t, resolvedEditData.type)}
                                    </Badge>
                                </div>
                                <div className="flex flex-col sm:flex-row gap-4">
                                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                                        {resolvedEditData.guard?.name && (
                                            <div className="rounded-lg bg-muted/20 px-3 py-2 space-y-1">
                                                <p className="text-xs font-medium text-muted-foreground">{t("attendance.guard_name")}</p>
                                                <p className="font-semibold text-foreground">{resolvedEditData.guard.name}</p>
                                            </div>
                                        )}
                                        <div className="rounded-lg bg-muted/20 px-3 py-2 space-y-1">
                                            <p className="text-xs font-medium text-muted-foreground">{t("attendance.approval_shift_name")}</p>
                                            <p className="font-semibold text-foreground">
                                                {shiftContext?.shiftName || resolvedEditData.shiftContext?.shiftName || "-"}
                                            </p>
                                        </div>
                                        <div className="rounded-lg bg-muted/20 px-3 py-2 space-y-1">
                                            <p className="text-xs font-medium text-muted-foreground">{t("attendance.approval_scheduled_time")}</p>
                                            <p className="font-semibold text-foreground">
                                                {resolvedEditData.scheduledTime ? formatAttendanceCheckInOutDateTime(resolvedEditData.scheduledTime, companyTimezone) : "-"}
                                            </p>
                                        </div>
                                        <div className="rounded-lg bg-muted/20 px-3 py-2 space-y-1">
                                            <p className="text-xs font-medium text-muted-foreground">
                                                {getAttendanceApprovalActualTimeLabel(t, resolvedEditData.type)}
                                            </p>
                                            <div className="flex items-center justify-between gap-2">
                                                <p className="font-semibold text-foreground">
                                                    {resolvedEditData.actualTime ? formatAttendanceCheckInOutDateTime(resolvedEditData.actualTime, companyTimezone) : "-"}
                                                </p>
                                                {getSelfieUrl(resolvedEditData) && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="lightWarning"
                                                        className="size-7 px-1.5 flex items-center justify-center rounded border border-warning/30 shrink-0"
                                                        title={t("attendance.selfie_verification") || "Selfie Verification"}
                                                        onClick={() => setSelfieModalImage(getSelfieUrl(resolvedEditData))}
                                                    >
                                                        <ImageIcon size={14} />
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ) : null}

                        <p className="text-sm text-muted-foreground break-words">{dialogText}</p>
                    </div>

                    <div className="shrink-0 border-t border-border px-4 py-4 sm:px-6">
                        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={handleClose}
                                disabled={btnLoading}
                                className="h-11 w-full sm:w-auto"
                            >
                                {t("common.cancel")}
                            </Button>
                            <Button
                                type="button"
                                variant="default"
                                onClick={handleApprove}
                                disabled={btnLoading}
                                className="h-11 w-full sm:w-auto"
                            >
                                {btnLoading ? (
                                    <Loader className="w-4 h-4 animate-spin" />
                                ) : (
                                    t("general_module.approved")
                                )}
                            </Button>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>

        {selfieModalImage && (
            <SelfiePreviewModal
                imageUrl={selfieModalImage}
                imageAlt={editData?.guard?.name || "Selfie"}
                closeLabel={t("common.close")}
                onClose={() => setSelfieModalImage("")}
            />
        )}
        </>
    );
};

export default AttendanceApprovalApproveModal;
