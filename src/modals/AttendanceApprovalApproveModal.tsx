"use client";

import AttendanceApprovalExistingActionsSection from "@/components/common/attendance-approval/AttendanceApprovalExistingActionsSection";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import {
    approveAttendanceApproval,
    AttendanceApprovalPayload,
} from "@/actions/attendanceApprovalAction";
import { loadApprovalShiftContext } from "@/helpers/attendanceApprovalActionUiHelper";
import { getManualApprovalEntryMessage } from "@/helpers/attendanceManualApprovalHelper";
import { handleApiError } from "@/lib/validation";
import { Loader } from "lucide-react";
import { FC, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";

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

    const { data: shiftContext, isLoading: isShiftContextLoading } = useQuery(
        ["approval-shift-context-approve", editData?._id],
        async () => {
            if (!editData?._id) return null;
            return loadApprovalShiftContext(editData._id);
        },
        { enabled: open && !!editData?._id, refetchOnWindowFocus: false }
    );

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
            onCompleted?.();
            handleClose();
        } finally {
            setBtnLoading(false);
        }
    };

    const isManualEntry = editData?.isManualEntry === true;
    const dialogTitle = isManualEntry
        ? t("attendance.manual_approval_prompt_title")
        : t("attendance.approval_confirm_title");
    const dialogText =
        isManualEntry && editData?.type != null
            ? getManualApprovalEntryMessage(t, editData.type)
            : t("attendance.approval_confirm_text");

    return (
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

                <div className="flex min-h-0 flex-1 flex-col">
                    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:pt-5 space-y-5">
                        <AttendanceApprovalExistingActionsSection
                            isLoading={isShiftContextLoading}
                            shiftContext={shiftContext}
                            companyTimezone={companyTimezone}
                            guardNameFallback={editData?.guard?.name}
                            actualTimeFallback={editData?.actualTime}
                            t={t}
                            variant="highlight"
                        />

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
    );
};

export default AttendanceApprovalApproveModal;
