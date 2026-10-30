"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FC, useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import {
    formatRejectionActionLabel,
    translateLegacyApprovalActionLabel,
} from "@/helpers/attendanceApprovalActionUiHelper";

export type AttendanceRevokeChoice = "approve" | "keep_previous";

interface Props {
    open: boolean;
    close: () => void;
    onSubmit: (payload: {
        revokeReason?: string;
        attendanceAction?: AttendanceRevokeChoice;
    }) => Promise<void>;
    t: (key: string, options?: Record<string, unknown>) => string;
    isDayFinalAttendanceAction?: boolean;
    /** When true, show keep_previous; label comes from structured fields or English API label. */
    previousActionExists?: boolean;
    previousActionLabel?: string | null;
    previousRejectionActionType?: number | null;
    previousPenaltyAmount?: number | null;
}

const RevokePenaltyModal: FC<Props> = ({
    open,
    close,
    onSubmit,
    t,
    isDayFinalAttendanceAction = false,
    previousActionExists = false,
    previousActionLabel = null,
    previousRejectionActionType = null,
    previousPenaltyAmount = null,
}) => {
    const [btnLoading, setBtnLoading] = useState(false);
    const [revokeReason, setRevokeReason] = useState("");
    const [attendanceAction, setAttendanceAction] = useState<AttendanceRevokeChoice | "">("");
    const [attendanceError, setAttendanceError] = useState("");
    const [reasonError, setReasonError] = useState("");

    const showKeepPrevious = Boolean(
        isDayFinalAttendanceAction && previousActionExists
    );

    const resolvedPreviousLabel = (() => {
        if (previousRejectionActionType != null) {
            return formatRejectionActionLabel(
                t,
                previousRejectionActionType,
                previousPenaltyAmount
            );
        }
        if (previousActionLabel) {
            return translateLegacyApprovalActionLabel(t, previousActionLabel);
        }
        return "";
    })();

    const handleClose = () => {
        close();
        setRevokeReason("");
        setAttendanceAction("");
        setAttendanceError("");
        setReasonError("");
        setBtnLoading(false);
    };

    useEffect(() => {
        if (!open) {
            setRevokeReason("");
            setAttendanceAction("");
            setAttendanceError("");
            setReasonError("");
            return;
        }
        // Only one valid follow-up when there is no prior day-final to restore.
        if (isDayFinalAttendanceAction && !showKeepPrevious) {
            setAttendanceAction("approve");
        }
    }, [open, isDayFinalAttendanceAction, showKeepPrevious]);

    useHeadlessDialogEscapeClose(open, handleClose);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        let hasError = false;
        if (isDayFinalAttendanceAction && !attendanceAction) {
            setAttendanceError(
                t("penalty.attendance_action_required") ||
                    "Please choose whether to approve attendance or keep the previous action."
            );
            hasError = true;
        } else {
            setAttendanceError("");
        }
        const trimmedReason = revokeReason.trim();
        if (!trimmedReason) {
            setReasonError(
                t("penalty.revoke_reason_required") || "Revoke reason is required."
            );
            hasError = true;
        } else if (!/[A-Za-z]/.test(trimmedReason)) {
            setReasonError(
                t("penalty.revoke_reason_invalid") ||
                    "Only digits and special characters are not allowed."
            );
            hasError = true;
        } else {
            setReasonError("");
        }
        if (hasError) return;

        setBtnLoading(true);
        try {
            await onSubmit({
                revokeReason: trimmedReason,
                attendanceAction: isDayFinalAttendanceAction
                    ? (attendanceAction as AttendanceRevokeChoice)
                    : undefined,
            });
        } finally {
            setBtnLoading(false);
        }
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(v) => {
                if (!v) handleClose();
            }}
        >
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>{t("penalty.revoke_title") || "Revoke penalty"}</DialogTitle>
                </DialogHeader>
                <div className="dialog-body">
                    <form onSubmit={handleSubmit} className="flex flex-col">
                        <div className="px-6 pt-4 pb-4 space-y-4">
                            <p className="text-sm text-muted-foreground">
                                {t("penalty.revoke_confirm") ||
                                    "Are you sure you want to revoke this approved penalty? The amount will be removed from salary deductions."}
                            </p>

                            {isDayFinalAttendanceAction && (
                                <div className="space-y-2">
                                    <p className="text-sm font-medium text-foreground">
                                        {showKeepPrevious
                                            ? t("penalty.attendance_followup_question") ||
                                              "Do you want to approve this attendance, or should the previous action apply for this attendance record?"
                                            : t("penalty.attendance_approve_only_question") ||
                                              "Do you want to approve this attendance record?"}
                                        <span className="text-red-500 ms-1">*</span>
                                    </p>
                                    <div className="flex flex-col gap-2">
                                        <label className="flex items-start gap-2 text-sm cursor-pointer">
                                            <input
                                                type="radio"
                                                name="attendanceAction"
                                                value="approve"
                                                checked={attendanceAction === "approve"}
                                                onChange={() => {
                                                    setAttendanceAction("approve");
                                                    setAttendanceError("");
                                                }}
                                                className="mt-1"
                                            />
                                            <span>
                                                {t("penalty.approve_attendance") ||
                                                    "Approve this attendance"}
                                            </span>
                                        </label>
                                        {showKeepPrevious ? (
                                            <label className="flex items-start gap-2 text-sm cursor-pointer">
                                                <input
                                                    type="radio"
                                                    name="attendanceAction"
                                                    value="keep_previous"
                                                    checked={attendanceAction === "keep_previous"}
                                                    onChange={() => {
                                                        setAttendanceAction("keep_previous");
                                                        setAttendanceError("");
                                                    }}
                                                    className="mt-1"
                                                />
                                                <span>
                                                    {resolvedPreviousLabel
                                                        ? t(
                                                              "penalty.keep_previous_attendance_action_named",
                                                              { action: resolvedPreviousLabel }
                                                          ) ||
                                                          `Keep previous action (${resolvedPreviousLabel}) for this attendance record`
                                                        : t(
                                                              "penalty.keep_previous_attendance_action"
                                                          ) ||
                                                          "Keep previous action for this attendance record"}
                                                </span>
                                            </label>
                                        ) : null}
                                    </div>
                                    {attendanceError ? (
                                        <span className="pt-1 text-red-600 text-sm">{attendanceError}</span>
                                    ) : null}
                                </div>
                            )}

                            <div>
                                <label
                                    htmlFor="revokeReason"
                                    className="block text-sm font-medium text-foreground mb-1"
                                >
                                    {t("penalty.revoke_reason") || "Revoke Reason"}
                                    <span className="text-red-500 ms-1">*</span>
                                </label>
                                <Input
                                    id="revokeReason"
                                    type="text"
                                    placeholder={
                                        t("penalty.enter_revoke_reason") || "Enter revoke reason"
                                    }
                                    value={revokeReason}
                                    onChange={(e) => {
                                        setRevokeReason(e.target.value);
                                        if (reasonError) setReasonError("");
                                    }}
                                />
                                {reasonError ? (
                                    <span className="pt-1 text-red-600 text-sm">{reasonError}</span>
                                ) : null}
                            </div>
                        </div>
                        <DialogFooter className="px-6 pb-4 gap-2 sm:justify-end">
                            <Button type="button" variant="outline" onClick={handleClose} disabled={btnLoading}>
                                {t("penalty.cancel") || "Cancel"}
                            </Button>
                            <Button type="submit" disabled={btnLoading}>
                                {btnLoading
                                    ? t("common.loading") || "Loading..."
                                    : t("penalty.revoke") || "Revoke"}
                            </Button>
                        </DialogFooter>
                    </form>
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default RevokePenaltyModal;
