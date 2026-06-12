"use client";

import AttendanceApprovalExistingActionsPanel from "@/components/common/attendance-approval/AttendanceApprovalExistingActionsPanel";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import {
    approveAttendanceApproval,
    AttendanceApprovalPayload,
} from "@/actions/attendanceApprovalAction";
import { loadApprovalShiftContext } from "@/helpers/attendanceApprovalActionUiHelper";
import { handleApiError } from "@/lib/validation";
import { Loader } from "lucide-react";
import { FC, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";

interface Props {
    open: boolean;
    close: () => void;
    editData: AttendanceApprovalPayload | null;
    companyTimezone?: string;
    t: (key: string) => string;
}

const AttendanceApprovalApproveModal: FC<Props> = ({
    open,
    close,
    editData,
    companyTimezone = "",
    t,
}) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);

    const { data: shiftContext } = useQuery(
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
            handleClose();
            queryClient.invalidateQueries(["attendance-approval-list"]);
            queryClient.invalidateQueries(["attendance-approval-detail"]);
        } finally {
            setBtnLoading(false);
        }
    };

    const hasExistingActions = (shiftContext?.displayableExistingActions?.length ?? 0) > 0;

    return (
        <Dialog
            open={open}
            onOpenChange={(value) => {
                if (!value) handleClose();
            }}
        >
            <DialogContent className={hasExistingActions ? "max-w-2xl" : "max-w-md"}>
                <DialogHeader>
                    <DialogTitle>{t("attendance.approval_confirm_title")}</DialogTitle>
                </DialogHeader>

                <div className="dialog-body space-y-5 px-6 pt-5 pb-4">
                    {hasExistingActions && shiftContext && (
                        <AttendanceApprovalExistingActionsPanel
                            shiftContext={shiftContext}
                            companyTimezone={companyTimezone}
                            guardNameFallback={editData?.guard?.name}
                            actualTimeFallback={editData?.actualTime}
                            t={t}
                        />
                    )}

                    <p className="text-sm text-muted-foreground">{t("attendance.approval_confirm_text")}</p>
                </div>

                <DialogFooter className="gap-2 px-6 sm:gap-2">
                    <Button type="button" variant="outline" onClick={handleClose} disabled={btnLoading}>
                        {t("common.cancel")}
                    </Button>
                    <Button
                        type="button"
                        variant="lightSuccess"
                        onClick={handleApprove}
                        disabled={btnLoading}
                    >
                        {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("general_module.approved")}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

export default AttendanceApprovalApproveModal;
