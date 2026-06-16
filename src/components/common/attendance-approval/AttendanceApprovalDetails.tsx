"use client";
import { Button } from "@/components/ui/button";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "react-query";
import { Badge } from "@/components/ui/badge";
import { useRouter, useSearchParams } from "next/navigation";
import { handleApiError } from "@/lib/validation";
import Error404Container from "@/components/Other/Error/Error404";
import {
    getAttendanceApprovalDetail,
    AttendanceApprovalPayload,
    ShiftActionHistoryItem,
} from "@/actions/attendanceApprovalAction";
import { ArrowLeft, Clock, User } from "lucide-react";
import Loading2 from "../loader2";
import AttendanceApprovalExistingActionsPanel from "@/components/common/attendance-approval/AttendanceApprovalExistingActionsPanel";
import AttendanceApprovalShiftHistoryAccordion, {
    AttendanceApprovalHistoryTimeline,
} from "@/components/common/attendance-approval/AttendanceApprovalShiftHistoryAccordion";
import AttendanceApprovalApproveModal from "@/modals/AttendanceApprovalApproveModal";
import AttendanceApprovalRejectModal from "@/modals/AttendanceApprovalRejectModal";
import { AttendanceApprovalStatus, UserType } from "@/actions/clientCommon";
import { getAttendanceApprovalTypeLabel } from "@/helpers/attendanceApprovalTypeHelper";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import {
    formatApprovalRequestLabel,
    formatHistoryActionTakenLabel,
} from "@/helpers/attendanceApprovalActionUiHelper";
import { formatAttendanceCheckInOutDateTime } from "@/helpers/timezoneHelper";
import {
    canUserActOnApproval,
    getActorStatusLabel,
    getActorStatusVariant,
    getApprovalActorStatus,
    getEffectiveApprovalStatus,
} from "@/helpers/attendanceApprovalStatusHelper";
const AttendanceApprovalDetails = ({ t }: { t: TranslationFunction }) => {
    const { navigateTo } = useAppNavigation();
    const router = useRouter();
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const approvalId = searchParams.get("id");
    const [showError404, setShowError404] = useState(false);
    const [openModal, setOpenModal] = useState(false);
    const [openApproveModal, setOpenApproveModal] = useState(false);
    const [editData, setEditData] = useState<AttendanceApprovalPayload | null>(null);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone ?? "";

    useEffect(() => {
        if (!approvalId) {
            router.push("/attendance-approval");
        }
    }, [approvalId, router]);

    const { data: approvalData, isFetching } = useQuery(
        useMemo(() => ["attendance-approval-detail", approvalId], [approvalId]),
        async () => {
            const response = await getAttendanceApprovalDetail(approvalId!);
            if (response?.status == 2) {
                handleApiError(response);
            }
            if (response?.errorCode == 400 || response?.errorCode == 404 || response?.errorCode == 500) {
                setShowError404(true);
            }
            return response?.data as AttendanceApprovalPayload;
        },
        {
            enabled: !!approvalId,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    const formatDateTime = (value?: string) => formatAttendanceCheckInOutDateTime(value, companyTimezone);

    const formatHistoryActionTaken = (entry: ShiftActionHistoryItem) =>
        formatHistoryActionTakenLabel(t, entry);

    const getTypeLabel = (type?: number) => getAttendanceApprovalTypeLabel(t, type);

    const getStatusLabel = (status?: number) => {
        const labels: Record<number, string> = {
            [AttendanceApprovalStatus.PENDING]: t("leave.pending"),
            [AttendanceApprovalStatus.APPROVED]: t("leave.approved"),
            [AttendanceApprovalStatus.REJECTED]: t("leave.rejected"),
        };
        return status ? labels[status] || "-" : "-";
    };

    const effectiveStatus = approvalData ? getEffectiveApprovalStatus(approvalData) : AttendanceApprovalStatus.PENDING;
    const actorStatuses = approvalData ? getApprovalActorStatus(approvalData) : null;

    const canApprove = !!approvalData && canUserActOnApproval(approvalData, adminData?.userType);

    const handleApprove = () => {
        setOpenApproveModal(true);
    };

    if (showError404) return <Error404Container />;

    if (isFetching || !approvalData) {
        return <Loading2 />;
    }

    const requestActionHistory = approvalData.requestActionHistory ?? [];
    const shiftActionHistoryByRequest = approvalData.shiftActionHistoryByRequest ?? [];

    return (
        <>
            <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex gap-2">
                        {canApprove && (
                            <>
                                <Button size="sm" variant="lightSuccess" onClick={handleApprove}>
                                    {t("general_module.approved")}
                                </Button>
                                <Button
                                    size="sm"
                                    variant="lightDanger"
                                    onClick={() => {
                                        setEditData(approvalData);
                                        setOpenModal(true);
                                    }}
                                >
                                    {t("general_module.rejected")}
                                </Button>
                            </>
                        )}
                    </div>
                    <Button className="ps-2" size="sm" onClick={() => navigateTo("attendance-approval")}>
                        <ArrowLeft className="me-1" />
                        {t("general_module.back")}
                    </Button>
                </div>

                {approvalData.shiftContext && (
                    <AttendanceApprovalExistingActionsPanel
                        shiftContext={approvalData.shiftContext}
                        companyTimezone={companyTimezone}
                        guardNameFallback={approvalData.guard?.name}
                        actualTimeFallback={approvalData.actualTime}
                        t={t}
                    />
                )}

                <div className="rounded-xl border bg-card p-6 space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 className="text-xl font-semibold">{t("attendance.approval_details")}</h2>
                        <Badge variant={getActorStatusVariant(effectiveStatus) as any}>
                            {getActorStatusLabel(effectiveStatus, t)}
                        </Badge>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex gap-3">
                            <User className="size-5 text-muted-foreground mt-0.5" />
                            <div>
                                <p className="text-sm text-muted-foreground">{t("attendance.guard_name")}</p>
                                <p className="font-medium">{approvalData.guard?.name || "-"}</p>
                            </div>
                        </div>

                        <div className="flex gap-3">
                            <Clock className="size-5 text-muted-foreground mt-0.5" />
                            <div>
                                <p className="text-sm text-muted-foreground">{t("attendance.approval_type")}</p>
                                <div className="flex flex-wrap items-center gap-2">
                                    <p className="font-medium">{getTypeLabel(approvalData.type)}</p>
                                    {approvalData.isManualEntry && (
                                        <Badge variant="lightPrimary">
                                            {t("attendance.approval_manual_entry")}
                                        </Badge>
                                    )}
                                    {approvalData.isRepeatCheckIn && (
                                        <Badge variant="lightWarning">
                                            {t("attendance.approval_again_checkin")}
                                        </Badge>
                                    )}
                                    {approvalData.isRepeatCheckOut && (
                                        <Badge variant="lightWarning">
                                            {t("attendance.approval_again_checkout")}
                                        </Badge>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div>
                            <p className="text-sm text-muted-foreground">{t("attendance.approval_scheduled_time")}</p>
                            <p className="font-medium">{formatDateTime(approvalData.scheduledTime)}</p>
                        </div>

                        <div>
                            <p className="text-sm text-muted-foreground">{t("attendance.approval_actual_time")}</p>
                            <p className="font-medium">{formatDateTime(approvalData.actualTime)}</p>
                        </div>

                        <div>
                            <p className="text-sm text-muted-foreground">{t("attendance.approval_grace_minutes")}</p>
                            <p className="font-medium">{approvalData.graceMinutes ?? "-"}</p>
                        </div>

                        {/* <div>
                            <p className="text-sm text-muted-foreground">{t("attendance.approval_deviation")}</p>
                            <div className="flex flex-wrap items-center gap-2">
                                <p className="font-medium">
                                    {approvalData.minutesDeviation ?? 0} {t("attendance.approval_minutes")}
                                </p>
                                {approvalData.isRepeatCheckIn && (
                                    <Badge variant="lightWarning">
                                        {t("attendance.approval_again_checkin")}
                                    </Badge>
                                )}
                                {approvalData.isRepeatCheckOut && (
                                    <Badge variant="lightWarning">
                                        {t("attendance.approval_again_checkout")}
                                    </Badge>
                                )}
                            </div>
                        </div> */}

                        <div>
                            <p className="text-sm text-muted-foreground">{t("attendance.approval_site_status")}</p>
                            <Badge variant={getActorStatusVariant(actorStatuses?.siteStatus ?? AttendanceApprovalStatus.PENDING) as any}>
                                {getActorStatusLabel(actorStatuses?.siteStatus ?? AttendanceApprovalStatus.PENDING, t)}
                            </Badge>
                        </div>

                        <div>
                            <p className="text-sm text-muted-foreground">{t("attendance.approval_company_status")}</p>
                            <Badge variant={getActorStatusVariant(actorStatuses?.companyStatus ?? AttendanceApprovalStatus.PENDING) as any}>
                                {getActorStatusLabel(actorStatuses?.companyStatus ?? AttendanceApprovalStatus.PENDING, t)}
                            </Badge>
                        </div>

                        <div>
                            <p className="text-sm text-muted-foreground">{t("attendance.approval_final_status")}</p>
                            <Badge variant={getActorStatusVariant(effectiveStatus) as any}>
                                {getActorStatusLabel(effectiveStatus, t)}
                            </Badge>
                        </div>

                        {approvalData.rejectionActionType && (
                            <div>
                                <p className="text-sm text-muted-foreground">{t("attendance.approval_rejection_action")}</p>
                                <p className="font-medium">
                                    {approvalData.rejectionActionType === 1
                                        ? t("attendance.approval_reject_full_day_absent")
                                        : approvalData.rejectionActionType === 2
                                          ? t("attendance.approval_reject_half_day_leave")
                                          : approvalData.rejectionActionType === 3
                                            ? t("attendance.approval_reject_penalty_deduction")
                                            : t("attendance.approval_reject_plain")}
                                </p>
                            </div>
                        )}

                        {approvalData.penaltyAmount != null && approvalData.penaltyAmount > 0 && (
                            <div>
                                <p className="text-sm text-muted-foreground">{t("attendance.approval_penalty_amount")}</p>
                                <p className="font-medium">{approvalData.penaltyAmount}</p>
                            </div>
                        )}

                        {approvalData.rejectionReason && (
                            <div className="md:col-span-2">
                                <p className="text-sm text-muted-foreground">{t("attendance.approval_reject_reason")}</p>
                                <p className="font-medium">{approvalData.rejectionReason}</p>
                            </div>
                        )}
                    </div>
                </div>

                {(requestActionHistory.length > 0 || shiftActionHistoryByRequest.length > 0) && (
                    <div className="rounded-xl border bg-card p-6 space-y-4">
                        <h3 className="text-lg font-semibold">
                            {t("attendance.approval_shift_action_history_title")}
                        </h3>

                        {requestActionHistory.length > 0 && (
                            <div className="space-y-2">
                                <p className="text-sm font-medium text-muted-foreground">
                                    {t("attendance.approval_shift_action_history_request")}
                                </p>
                                <div className="rounded-md border px-4 py-4 bg-muted/10">
                                    <AttendanceApprovalHistoryTimeline
                                        entries={requestActionHistory}
                                        formatDateTime={formatDateTime}
                                        formatActionTaken={formatHistoryActionTaken}
                                        t={t}
                                    />
                                </div>
                            </div>
                        )}

                        {shiftActionHistoryByRequest.length > 0 && (
                            <div className="space-y-2">
                                <p className="text-sm font-medium text-muted-foreground">
                                    {t("attendance.approval_shift_action_history_shift")}
                                </p>
                                <AttendanceApprovalShiftHistoryAccordion
                                    groups={shiftActionHistoryByRequest}
                                    formatDateTime={formatDateTime}
                                    formatActionTaken={formatHistoryActionTaken}
                                    formatRequestLabel={(requestNumber) =>
                                        formatApprovalRequestLabel(t, requestNumber)
                                    }
                                    getTypeLabel={getTypeLabel}
                                    currentRequestId={approvalData._id}
                                    t={t}
                                />
                            </div>
                        )}
                    </div>
                )}
            </div>

            {openApproveModal && approvalData && (
                <AttendanceApprovalApproveModal
                    open={openApproveModal}
                    close={() => {
                        setOpenApproveModal(false);
                    }}
                    editData={approvalData}
                    companyTimezone={companyTimezone}
                    t={t}
                />
            )}
            {openModal && (
                <AttendanceApprovalRejectModal
                    open={openModal}
                    close={() => {
                        setOpenModal(false);
                        setEditData(null);
                    }}
                    editData={editData}
                    companyTimezone={companyTimezone}
                    t={t}
                />
            )}
        </>
    );
};

export default AttendanceApprovalDetails;
