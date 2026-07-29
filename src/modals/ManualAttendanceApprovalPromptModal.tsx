"use client";

import { AttendanceApprovalPayload } from "@/actions/attendanceApprovalAction";
import { AttendanceApprovalStatus, AttendanceRejectionActionType } from "@/actions/clientCommon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
    canUserActOnApproval,
    getActorStatusLabel,
    getActorStatusVariant,
    getApprovalActorStatus,
} from "@/helpers/attendanceApprovalStatusHelper";
import {
    getManualApprovalEntryMessage,
    normalizeManualApprovalRequests,
} from "@/helpers/attendanceManualApprovalHelper";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import AttendanceApprovalApproveModal from "@/modals/AttendanceApprovalApproveModal";
import AttendanceApprovalRejectModal from "@/modals/AttendanceApprovalRejectModal";
import { FC, useMemo, useState } from "react";
import { formatAttendanceCheckInOutDateTime } from "@/helpers/timezoneHelper";
import { getAttendanceApprovalActualTimeLabel, getAttendanceApprovalTypeBadgeVariant, getAttendanceApprovalTypeLabel } from "@/helpers/attendanceApprovalTypeHelper";

export interface ManualAttendanceApprovalRequestSummary {
    _id: string;
    type: number;
    siteStatus: number;
    companyStatus: number;
    rejectionActionType?: number | null;
    penaltyAmount?: number | null;
    rejectionReason?: string | null;
    minutesDeviation?: number;
    graceMinutes?: number;
    isManualEntry?: boolean;
    scheduledTime?: string;
    actualTime?: string;
}

interface Props {
    open: boolean;
    close: () => void;
    approvalRequests: ManualAttendanceApprovalRequestSummary[];
    promptSource?: "after_save" | "pending_review";
    userType?: number;
    companyTimezone?: string;
    t: (key: string) => string;
}

const dialogContentClass =
    "flex w-[calc(100vw-1.5rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0 max-h-[min(92dvh,100%)] sm:w-full top-[max(1rem,50%-46dvh)] translate-y-0 sm:top-[50%] sm:translate-y-[-50%]";

const ManualAttendanceApprovalPromptModal: FC<Props> = ({
    open,
    close,
    approvalRequests,
    promptSource = "after_save",
    userType,
    companyTimezone = "",
    t,
}) => {
    const [approveOpen, setApproveOpen] = useState(false);
    const [rejectOpen, setRejectOpen] = useState(false);
    const [selectedRequest, setSelectedRequest] = useState<AttendanceApprovalPayload | null>(null);

    const normalizedRequests = useMemo(
        () => normalizeManualApprovalRequests(approvalRequests),
        [approvalRequests]
    );

    const actionableRequests = useMemo(
        () =>
            normalizedRequests.filter((request) =>
                canUserActOnApproval(request as AttendanceApprovalPayload, userType)
            ),
        [normalizedRequests, userType]
    );

    const handleClose = () => {
        setApproveOpen(false);
        setRejectOpen(false);
        setSelectedRequest(null);
        close();
    };

    const handleApprovalActionDismiss = () => {
        setApproveOpen(false);
        setRejectOpen(false);
        setSelectedRequest(null);
    };

    const handleApprovalActionCompleted = () => {
        handleApprovalActionDismiss();
        close();
    };

    useHeadlessDialogEscapeClose(open, handleClose);

    const openApprove = (request: ManualAttendanceApprovalRequestSummary) => {
        setSelectedRequest(request as AttendanceApprovalPayload);
        setApproveOpen(true);
    };

    const openReject = (request: ManualAttendanceApprovalRequestSummary) => {
        setSelectedRequest(request as AttendanceApprovalPayload);
        setRejectOpen(true);
    };

    const renderStatusBadge = (status: number) => (
        <Badge variant={getActorStatusVariant(status) as any}>{getActorStatusLabel(status, t)}</Badge>
    );

    const getSiteRejectionActionLabel = (request: ManualAttendanceApprovalRequestSummary) => {
        if (!request.rejectionActionType) return null;
        if (request.rejectionActionType === AttendanceRejectionActionType.FULL_DAY_ABSENT) {
            return t("attendance.approval_reject_full_day_absent");
        }
        if (request.rejectionActionType === AttendanceRejectionActionType.HALF_DAY_LEAVE) {
            return t("attendance.approval_reject_half_day_leave");
        }
        if (request.rejectionActionType === AttendanceRejectionActionType.PENALTY_DEDUCTION) {
            return request.penaltyAmount
                ? `${t("attendance.approval_reject_penalty_deduction")} (KWD ${request.penaltyAmount})`
                : t("attendance.approval_reject_penalty_deduction");
        }
        return null;
    };

    const introMessage =
        promptSource === "pending_review"
            ? t("attendance.manual_approval_prompt_intro_pending_review")
            : t("attendance.manual_approval_prompt_intro_after_save");

    return (
        <>
            <Dialog
                open={open}
                onOpenChange={(value) => {
                    if (!value) handleClose();
                }}
            >
                <DialogContent className={dialogContentClass}>
                    <DialogHeader className="shrink-0">
                        <DialogTitle className="pr-8 text-left break-words">
                            {t("attendance.manual_approval_prompt_title")}
                        </DialogTitle>
                    </DialogHeader>

                    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 space-y-4">
                        <p className="text-sm text-muted-foreground break-words">{introMessage}</p>

                        <ul className="space-y-4">
                            {normalizedRequests.map((request) => {
                                const actorStatuses = getApprovalActorStatus(
                                    request as AttendanceApprovalPayload
                                );
                                const canAct = canUserActOnApproval(
                                    request as AttendanceApprovalPayload,
                                    userType
                                );

                                return (
                                    <li
                                        key={request._id}
                                        className="overflow-hidden rounded-xl border border-border bg-card"
                                    >
                                        <div className="space-y-2 border-b border-border px-4 py-3 sm:px-5">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <p className="min-w-0 flex-1 text-sm font-medium leading-snug text-foreground break-words">
                                                    {getManualApprovalEntryMessage(t, request.type)}
                                                </p>
                                                {request.isManualEntry === true && (
                                                    <Badge
                                                        variant="lightPrimary"
                                                        className="shrink-0 text-xs"
                                                    >
                                                        {t("attendance.approval_manual_entry")}
                                                    </Badge>
                                                )}
                                            </div>
                                            {(request.scheduledTime || request.actualTime) && (
                                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                                    {request.scheduledTime && (
                                                        <div>
                                                            <span className="font-semibold text-foreground">{t("attendance.approval_scheduled_time")}:</span>{" "}
                                                            {formatAttendanceCheckInOutDateTime(request.scheduledTime, companyTimezone)}
                                                        </div>
                                                    )}
                                                    {request.actualTime && (
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <div>
                                                                <span className="font-semibold text-foreground">
                                                                    {getAttendanceApprovalActualTimeLabel(t, request.type)}:
                                                                </span>{" "}
                                                                {formatAttendanceCheckInOutDateTime(request.actualTime, companyTimezone)}
                                                            </div>
                                                            <Badge
                                                                variant={getAttendanceApprovalTypeBadgeVariant(request.type)}
                                                                size="sm"
                                                                className="shrink-0 text-xs font-medium"
                                                            >
                                                                {getAttendanceApprovalTypeLabel(t, request.type)}
                                                            </Badge>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                            {actionableRequests.length === 0 && (
                                                <p className="text-sm text-muted-foreground">
                                                    {t("attendance.manual_approval_prompt_waiting")}
                                                </p>
                                            )}
                                            {/* {request.minutesDeviation != null &&
                                                request.minutesDeviation > 0 && (
                                                    <p className="text-xs text-muted-foreground">
                                                        {t("attendance.approval_deviation")}:{" "}
                                                        {request.minutesDeviation}{" "}
                                                        {t("attendance.approval_minutes")}
                                                    </p>
                                                )} */}
                                        </div>

                                        <div className="grid grid-cols-1 gap-3 px-4 py-4 sm:grid-cols-2 sm:gap-4 sm:px-5">
                                            <div className="flex items-center justify-between gap-3 sm:block sm:space-y-1.5">
                                                <p className="text-xs font-medium text-muted-foreground">
                                                    {t("attendance.approval_site_status")}
                                                </p>
                                                {renderStatusBadge(
                                                    actorStatuses.siteStatus ??
                                                        AttendanceApprovalStatus.PENDING
                                                )}
                                            </div>
                                            <div className="flex items-center justify-between gap-3 sm:block sm:space-y-1.5">
                                                <p className="text-xs font-medium text-muted-foreground">
                                                    {t("attendance.approval_company_status")}
                                                </p>
                                                {renderStatusBadge(
                                                    actorStatuses.companyStatus ??
                                                        AttendanceApprovalStatus.PENDING
                                                )}
                                            </div>
                                        </div>

                                        {actorStatuses.siteStatus === AttendanceApprovalStatus.REJECTED &&
                                            actorStatuses.companyStatus ===
                                                AttendanceApprovalStatus.PENDING &&
                                            request.rejectionActionType != null && (
                                                <div className="border-t border-border bg-muted/20 px-4 py-3 sm:px-5 space-y-1.5">
                                                    <p className="text-xs font-medium text-muted-foreground">
                                                        {t("attendance.approval_site_rejection_action")}
                                                    </p>
                                                    <p className="text-sm font-medium text-foreground">
                                                        {getSiteRejectionActionLabel(request)}
                                                    </p>
                                                    {request.rejectionReason && (
                                                        <p className="text-xs text-muted-foreground break-words">
                                                            <span className="font-medium text-foreground">
                                                                {t("attendance.approval_reject_reason")}:{" "}
                                                            </span>
                                                            {request.rejectionReason}
                                                        </p>
                                                    )}
                                                </div>
                                            )}

                                        {canAct && (
                                            <div className="flex flex-col-reverse gap-2 border-t border-border bg-muted/20 px-4 py-3 sm:flex-row sm:justify-end sm:px-5">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="lightDanger"
                                                    onClick={() => openReject(request)}
                                                    className="w-full sm:w-auto"
                                                >
                                                    {t("general_module.rejected")}
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="lightSuccess"
                                                    onClick={() => openApprove(request)}
                                                    className="w-full sm:w-auto"
                                                >
                                                    {t("general_module.approved")}
                                                </Button>
                                            </div>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    </div>

                    <DialogFooter className="shrink-0 bg-background">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleClose}
                            className="w-full sm:w-auto"
                        >
                            {t("common.close")}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <AttendanceApprovalApproveModal
                open={approveOpen}
                close={handleApprovalActionDismiss}
                onCompleted={handleApprovalActionCompleted}
                editData={selectedRequest}
                companyTimezone={companyTimezone}
                t={t}
            />

            <AttendanceApprovalRejectModal
                open={rejectOpen}
                close={handleApprovalActionDismiss}
                onCompleted={handleApprovalActionCompleted}
                editData={selectedRequest}
                companyTimezone={companyTimezone}
                t={t}
            />
        </>
    );
};

export default ManualAttendanceApprovalPromptModal;
