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
import { ArrowLeft, Clock, Mail, User } from "lucide-react";
import Loading2 from "../loader2";
import AttendanceApprovalExistingActionsPanel from "@/components/common/attendance-approval/AttendanceApprovalExistingActionsPanel";
import AttendanceApprovalShiftHistoryAccordion, {
    AttendanceApprovalHistoryTimeline,
} from "@/components/common/attendance-approval/AttendanceApprovalShiftHistoryAccordion";
import AttendanceApprovalApproveModal from "@/modals/AttendanceApprovalApproveModal";
import AttendanceApprovalRejectModal from "@/modals/AttendanceApprovalRejectModal";
import { AttendanceApprovalStatus } from "@/actions/clientCommon";
import { getAttendanceApprovalTypeLabel } from "@/helpers/attendanceApprovalTypeHelper";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import {
    formatApprovalRequestLabel,
    formatHistoryActionTakenLabel,
} from "@/helpers/attendanceApprovalActionUiHelper";
import { formatAttendanceCheckInOutDateTime, formatDateInTimezone } from "@/helpers/timezoneHelper";
import {
    canUserActOnApproval,
    getActorStatusLabel,
    getActorStatusVariant,
    getApprovalActorStatus,
    getEffectiveApprovalStatus,
} from "@/helpers/attendanceApprovalStatusHelper";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const detailFieldClass = "rounded-lg border bg-muted/20 px-4 py-3 space-y-1";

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
    const hasShiftActions = (approvalData.shiftContext?.displayableExistingActions?.length ?? 0) > 0;
    const hasHistory = requestActionHistory.length > 0 || shiftActionHistoryByRequest.length > 0;

    const shiftDateLabel = approvalData.shiftContext?.shiftDate
        ? formatDateInTimezone(approvalData.shiftContext.shiftDate, companyTimezone)
        : approvalData.actualTime
          ? formatDateInTimezone(approvalData.actualTime, companyTimezone)
          : "-";

    const getRejectionActionLabel = () => {
        if (!approvalData.rejectionActionType) return null;
        if (approvalData.rejectionActionType === 1) return t("attendance.approval_reject_full_day_absent");
        if (approvalData.rejectionActionType === 2) return t("attendance.approval_reject_half_day_leave");
        if (approvalData.rejectionActionType === 3) return t("attendance.approval_reject_penalty_deduction");
        return t("attendance.approval_reject_plain");
    };

    return (
        <>
            <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap gap-2">
                        {canApprove && (
                            <>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        setEditData(approvalData);
                                        setOpenModal(true);
                                    }}
                                >
                                    {t("general_module.rejected")}
                                </Button>
                                <Button size="sm" variant="default" onClick={handleApprove}>
                                    {t("general_module.approved")}
                                </Button>
                            </>
                        )}
                    </div>
                    <Button
                        className="ps-2 ms-auto"
                        size="sm"
                        variant="outline"
                        onClick={() => navigateTo("attendance-approval")}
                    >
                        <ArrowLeft className="me-1 size-4" />
                        {t("general_module.back")}
                    </Button>
                </div>

                <div className="rounded-xl border bg-card p-4 sm:p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex items-start gap-3 min-w-0">
                            <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                                <User className="size-5" />
                            </div>
                            <div className="min-w-0 space-y-1">
                                <h2 className="text-lg font-semibold truncate">
                                    {approvalData.guard?.name || "-"}
                                </h2>
                                {approvalData.guard?.email && (
                                    <p className="flex items-center gap-1.5 text-sm text-muted-foreground truncate">
                                        <Mail className="size-3.5 shrink-0" />
                                        {approvalData.guard.email}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-6 lg:border-s lg:ps-6">
                            <div className="space-y-1">
                                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                    {t("attendance.approval_type")}
                                </p>
                                <p className="text-sm font-medium">{getTypeLabel(approvalData.type)}</p>
                            </div>
                            <div className="space-y-1">
                                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                    {t("attendance.approval_shift_date")}
                                </p>
                                <p className="text-sm font-medium">{shiftDateLabel}</p>
                            </div>
                            <div className="space-y-1">
                                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                    {t("attendance.approval_shift_name")}
                                </p>
                                <p className="text-sm font-medium">
                                    {approvalData.shiftContext?.shiftName || "-"}
                                </p>
                            </div>
                            <div className="space-y-1">
                                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                    {t("attendance.approval_final_status")}
                                </p>
                                <Badge variant={getActorStatusVariant(effectiveStatus) as any}>
                                    {getActorStatusLabel(effectiveStatus, t)}
                                </Badge>
                            </div>
                        </div>
                    </div>
                </div>

                <Tabs defaultValue="request" className="space-y-4">
                    <TabsList className="h-auto w-full justify-start gap-2 p-2">
                        <TabsTrigger value="request">
                            {t("attendance.approval_details_tab_request")}
                        </TabsTrigger>
                        <TabsTrigger value="shift-actions">
                            {t("attendance.approval_details_tab_shift_actions")}
                        </TabsTrigger>
                        <TabsTrigger value="history">
                            {t("attendance.approval_details_tab_history")}
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="request" className="mt-0 space-y-4">
                        <div className="rounded-xl border bg-card p-4 sm:p-6 space-y-5">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <h3 className="text-base font-semibold">
                                    {t("attendance.approval_details_tab_request")}
                                </h3>
                                <div className="flex flex-wrap gap-2">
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

                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                                <div className={detailFieldClass}>
                                    <p className="text-xs text-muted-foreground">{t("attendance.approval_scheduled_time")}</p>
                                    <p className="font-medium">{formatDateTime(approvalData.scheduledTime)}</p>
                                </div>
                                <div className={detailFieldClass}>
                                    <p className="text-xs text-muted-foreground">{t("attendance.approval_actual_time")}</p>
                                    <p className="font-medium">{formatDateTime(approvalData.actualTime)}</p>
                                </div>
                                <div className={detailFieldClass}>
                                    <p className="text-xs text-muted-foreground">{t("attendance.approval_grace_minutes")}</p>
                                    <p className="font-medium">{approvalData.graceMinutes ?? "-"}</p>
                                </div>
                                <div className={detailFieldClass}>
                                    <p className="text-xs text-muted-foreground">{t("attendance.approval_site_status")}</p>
                                    <Badge variant={getActorStatusVariant(actorStatuses?.siteStatus ?? AttendanceApprovalStatus.PENDING) as any}>
                                        {getActorStatusLabel(actorStatuses?.siteStatus ?? AttendanceApprovalStatus.PENDING, t)}
                                    </Badge>
                                </div>
                                <div className={detailFieldClass}>
                                    <p className="text-xs text-muted-foreground">{t("attendance.approval_company_status")}</p>
                                    <Badge variant={getActorStatusVariant(actorStatuses?.companyStatus ?? AttendanceApprovalStatus.PENDING) as any}>
                                        {getActorStatusLabel(actorStatuses?.companyStatus ?? AttendanceApprovalStatus.PENDING, t)}
                                    </Badge>
                                </div>
                                <div className={detailFieldClass}>
                                    <p className="text-xs text-muted-foreground">{t("attendance.approval_final_status")}</p>
                                    <Badge variant={getActorStatusVariant(effectiveStatus) as any}>
                                        {getActorStatusLabel(effectiveStatus, t)}
                                    </Badge>
                                </div>
                                {getRejectionActionLabel() && (
                                    <div className={detailFieldClass}>
                                        <p className="text-xs text-muted-foreground">{t("attendance.approval_rejection_action")}</p>
                                        <p className="font-medium">{getRejectionActionLabel()}</p>
                                    </div>
                                )}
                                {approvalData.penaltyAmount != null && approvalData.penaltyAmount > 0 && (
                                    <div className={detailFieldClass}>
                                        <p className="text-xs text-muted-foreground">{t("attendance.approval_penalty_amount")}</p>
                                        <p className="font-medium">₹{approvalData.penaltyAmount}</p>
                                    </div>
                                )}
                                {approvalData.rejectionReason && (
                                    <div className={`${detailFieldClass} md:col-span-2 xl:col-span-3`}>
                                        <p className="text-xs text-muted-foreground">{t("attendance.approval_reject_reason")}</p>
                                        <p className="font-medium break-words">{approvalData.rejectionReason}</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </TabsContent>

                    <TabsContent value="shift-actions" className="mt-0">
                        {hasShiftActions && approvalData.shiftContext ? (
                            <AttendanceApprovalExistingActionsPanel
                                shiftContext={approvalData.shiftContext}
                                companyTimezone={companyTimezone}
                                guardNameFallback={approvalData.guard?.name}
                                actualTimeFallback={approvalData.actualTime}
                                t={t}
                            />
                        ) : (
                            <div className="rounded-xl border border-dashed bg-muted/10 px-6 py-12 text-center">
                                <Clock className="mx-auto mb-3 size-8 text-muted-foreground/60" />
                                <p className="text-sm text-muted-foreground">
                                    {t("attendance.approval_details_no_shift_actions")}
                                </p>
                            </div>
                        )}
                    </TabsContent>

                    <TabsContent value="history" className="mt-0 space-y-4">
                        {hasHistory ? (
                            <>
                                {requestActionHistory.length > 0 && (
                                    <div className="rounded-xl border bg-card p-4 sm:p-6 space-y-3">
                                        <h3 className="text-base font-semibold">
                                            {t("attendance.approval_shift_action_history_request")}
                                        </h3>
                                        <div className="rounded-lg border bg-muted/10 px-4 py-4">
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
                                    <div className="rounded-xl border bg-card p-4 sm:p-6 space-y-3">
                                        <h3 className="text-base font-semibold">
                                            {t("attendance.approval_shift_action_history_shift")}
                                        </h3>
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
                            </>
                        ) : (
                            <div className="rounded-xl border border-dashed bg-muted/10 px-6 py-12 text-center">
                                <Clock className="mx-auto mb-3 size-8 text-muted-foreground/60" />
                                <p className="text-sm text-muted-foreground">
                                    {t("attendance.approval_details_no_history")}
                                </p>
                            </div>
                        )}
                    </TabsContent>
                </Tabs>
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
