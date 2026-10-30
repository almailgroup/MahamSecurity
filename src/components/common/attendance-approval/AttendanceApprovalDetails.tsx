"use client";
import { Button } from "@/components/ui/button";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "react-query";
import { Badge } from "@/components/ui/badge";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { handleApiError } from "@/lib/validation";
import Error404Container from "@/components/Other/Error/Error404";
import { getAttendanceApprovalDetail, AttendanceApprovalPayload } from "@/actions/attendanceApprovalAction";
import { ArrowLeft, Mail, User } from "lucide-react";
import Loading2 from "../loader2";
import Swal from "sweetalert2";
import AttendanceApprovalExistingActionsPanel from "@/components/common/attendance-approval/AttendanceApprovalExistingActionsPanel";
import AttendanceApprovalShiftDetailSections from "@/components/common/attendance-approval/AttendanceApprovalShiftDetailSections";
import AttendanceApprovalApproveModal from "@/modals/AttendanceApprovalApproveModal";
import AttendanceApprovalRejectModal from "@/modals/AttendanceApprovalRejectModal";
import SelfiePreviewModal from "@/components/common/attendance/SelfiePreviewModal";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import { AttendanceApprovalStatus } from "@/actions/clientCommon";
import {
    getAttendanceApprovalTypeLabel,
    getAttendanceApprovalActualTimeLabel,
    isCheckOutApprovalType,
} from "@/helpers/attendanceApprovalTypeHelper";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { canAddAttendanceApprovals } from "@/helpers/attendanceManualApprovalHelper";
import { UserType } from "@/actions/clientCommon";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import { formatAttendanceCheckInOutDateTime, formatDateInTimezone } from "@/helpers/timezoneHelper";
import { resolveApprovalRequestActionHistory, hasDisplayableActionHistory } from "@/helpers/attendanceApprovalActionUiHelper";
import {
    canUserActOnApproval,
    getActorStatusLabel,
    getActorStatusVariant,
    getApprovalActorStatus,
    getAttendanceSiteActionTooltip,
    getAttendanceCompanyActionTooltip,
} from "@/helpers/attendanceApprovalStatusHelper";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { listPathWithWorkforce } from "@/helpers/workforceUrlHelper";

const detailFieldClass = "rounded-lg border bg-muted/20 px-4 py-3 space-y-1";
const BASE_IMAGE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL || "";

const resolveImageUrl = (url?: string | null) => {
    if (!url) return "";
    const trimmed = String(url).trim();
    if (!trimmed) return "";
    if (/^(https?:\/\/|data:|blob:)/i.test(trimmed)) return trimmed;
    if (!BASE_IMAGE_URL) return trimmed;
    return `${BASE_IMAGE_URL.replace(/\/$/, "")}/${trimmed.replace(/^\//, "")}`;
};

const AttendanceApprovalDetails = ({ t }: { t: TranslationFunction }) => {
    const { navigateTo } = useAppNavigation();
    const router = useRouter();
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const approvalId = searchParams.get("id");
    const workforceFromUrl = searchParams.get("workforce");
    const [showError404, setShowError404] = useState(false);
    const [openModal, setOpenModal] = useState(false);
    const [openApproveModal, setOpenApproveModal] = useState(false);
    const [selfiePreview, setSelfiePreview] = useState<{ imageUrl: string; title: string } | null>(null);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const companyTimezone = adminData?.attendanceTimezone ?? "";

    /** Prefer history so Back returns to payroll/penalties (or wherever the user opened details from). */
    const handleBack = () => {
        if (typeof window !== "undefined" && window.history.length > 1) {
            router.back();
            return;
        }
        navigateTo(listPathWithWorkforce("attendance-approval", workforceFromUrl));
    };

    useEffect(() => {
        if (!approvalId) {
            navigateTo(listPathWithWorkforce("attendance-approval", workforceFromUrl));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only redirect when id missing
    }, [approvalId]);

    const { data: approvalData, isLoading } = useQuery(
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

    const getTypeLabel = (type?: number) => getAttendanceApprovalTypeLabel(t, type);

    const actorStatuses = approvalData ? getApprovalActorStatus(approvalData) : null;

    const canApprove =
        !!approvalData &&
        canUserActOnApproval(approvalData, adminData?.userType) &&
        canAddAttendanceApprovals(adminData?.userType, permissions);

    const checkGuardStatus = () => {
        const guard = approvalData?.guard;
        if (guard && (guard.isDeleted === 1 || guard.isActive === 2)) {
            Swal.fire({
                title: t("common.warning") || "Warning",
                text: t("attendance.Employee_inactive_or_deleted") || "Cannot process request. The employee is currently inactive or deleted.",
                icon: "warning",
                confirmButtonText: t("common.ok") || "OK",
            });
            return false;
        }
        return true;
    };

    const handleReject = () => {
        if (!checkGuardStatus()) return;
        setOpenModal(true);
    };

    const handleApprove = () => {
        if (!checkGuardStatus()) return;
        setOpenApproveModal(true);
    };

    if (showError404) return <Error404Container />;

    if (isLoading || !approvalData) {
        return <Loading2 />;
    }

    const hasShiftActions = (approvalData.shiftContext?.displayableExistingActions?.length ?? 0) > 0;

    const shiftActionHistoryByRequest = approvalData.shiftActionHistoryByRequest ?? [];
    const requestActionHistory = resolveApprovalRequestActionHistory(
        approvalData._id,
        shiftActionHistoryByRequest,
        approvalData.requestActionHistory
    );
    const hasHistory = hasDisplayableActionHistory(
        requestActionHistory,
        shiftActionHistoryByRequest
    );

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

    const profileImageUrl = resolveImageUrl(approvalData.guard?.profileImage);
    const isCheckOutRequest = isCheckOutApprovalType(approvalData.type);
    const selfieImageUrl = resolveImageUrl(
        isCheckOutRequest
            ? approvalData.attendance?.checkOutSelfieVerifications?.imageUrl
            : approvalData.attendance?.selfieVerifications?.imageUrl
    );
    const selfieTitle = isCheckOutRequest
        ? t("attendance.check_out")
        : t("attendance.check_in");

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
                                    type="button"
                                    onClick={handleReject}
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
                        onClick={handleBack}
                    >
                        <ArrowLeft className="me-1 size-4" />
                        {t("general_module.back")}
                    </Button>
                </div>

                <div className="rounded-xl border bg-card p-4 sm:p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex items-start gap-3 min-w-0">
                            <div className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-primary">
                                {profileImageUrl ? (
                                    <Image
                                        src={profileImageUrl}
                                        alt={approvalData.guard?.name || "profile"}
                                        fill
                                        className="object-cover"
                                        unoptimized
                                    />
                                ) : (
                                    <User className="size-5" />
                                )}
                            </div>
                            <div className="min-w-0 flex-1 space-y-1">
                                <TableTruncatedCell
                                    value={approvalData.guard?.name}
                                    className="text-lg font-semibold"
                                />
                                {approvalData.guard?.email && (
                                    <div className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
                                        <Mail className="size-3.5 shrink-0" />
                                        <TableTruncatedCell
                                            value={approvalData.guard.email}
                                            className="text-sm text-muted-foreground normal-case"
                                        />
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:gap-6 lg:border-s lg:ps-6">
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
                        </div>
                    </div>
                </div>

                <Tabs defaultValue="request" className="space-y-4">
                    <TabsList className="h-auto w-full justify-start gap-2 p-2">
                        <TabsTrigger value="request">
                            {t("attendance.approval_details_tab_request")}
                        </TabsTrigger>
                        {hasShiftActions && (
                            <TabsTrigger value="shift-actions">
                                {t("attendance.approval_details_tab_shift_actions")}
                            </TabsTrigger>
                        )}
                        {hasHistory && (
                            <TabsTrigger value="history">
                                {t("attendance.approval_details_tab_history")}
                            </TabsTrigger>
                        )}
                    </TabsList>

                    <TabsContent value="request" className="mt-0 space-y-4">
                        <div className="rounded-xl border bg-card p-4 sm:p-6 space-y-5">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <h3 className="text-base font-semibold">
                                    {t("attendance.approval_details_tab_request")}
                                </h3>
                                <div className="flex flex-wrap gap-2">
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
                                    <p className="text-xs text-muted-foreground">
                                        {getAttendanceApprovalActualTimeLabel(t, approvalData.type)}
                                    </p>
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
                                    {(() => {
                                        const siteActorLabel = getAttendanceSiteActionTooltip(approvalData, t);
                                        return siteActorLabel ? (
                                            <p className="text-xs text-muted-foreground mt-1">{siteActorLabel}</p>
                                        ) : null;
                                    })()}
                                </div>
                                <div className={detailFieldClass}>
                                    <p className="text-xs text-muted-foreground">{t("attendance.approval_company_status")}</p>
                                    <Badge variant={getActorStatusVariant(actorStatuses?.companyStatus ?? AttendanceApprovalStatus.PENDING) as any}>
                                        {getActorStatusLabel(actorStatuses?.companyStatus ?? AttendanceApprovalStatus.PENDING, t)}
                                    </Badge>
                                    {(() => {
                                        const companyActorLabel = getAttendanceCompanyActionTooltip(approvalData, t);
                                        return companyActorLabel ? (
                                            <p className="text-xs text-muted-foreground mt-1">{companyActorLabel}</p>
                                        ) : null;
                                    })()}
                                </div>
                                {getRejectionActionLabel() && (
                                    <div className={detailFieldClass}>
                                        <p className="text-xs text-muted-foreground">
                                            {actorStatuses?.siteStatus === AttendanceApprovalStatus.REJECTED &&
                                                actorStatuses?.companyStatus === AttendanceApprovalStatus.PENDING
                                                ? t("attendance.approval_site_rejection_action")
                                                : t("attendance.approval_rejection_action")}
                                        </p>
                                        <p className="font-medium">{getRejectionActionLabel()}</p>
                                    </div>
                                )}
                                {approvalData.penaltyAmount != null && approvalData.penaltyAmount > 0 && (
                                    <div className={detailFieldClass}>
                                        <p className="text-xs text-muted-foreground">{t("attendance.approval_penalty_amount")}</p>
                                        <p className="font-medium">KWD {approvalData.penaltyAmount}</p>
                                    </div>
                                )}
                                {approvalData.rejectionReason && (
                                    <div className={`${detailFieldClass} md:col-span-2 xl:col-span-3`}>
                                        <p className="text-xs text-muted-foreground">{t("attendance.approval_reject_reason")}</p>
                                        <p className="font-medium break-words">{approvalData.rejectionReason}</p>
                                    </div>
                                )}
                                {selfieImageUrl && (
                                    <div className={`${detailFieldClass} md:col-span-2 xl:col-span-3`}>
                                        <p className="text-xs text-muted-foreground">
                                            {t("attendance.selfie_verification")} ({selfieTitle})
                                        </p>
                                        <button
                                            type="button"
                                            className="relative mt-2 h-40 w-40 overflow-hidden rounded-lg border bg-muted/30"
                                            onClick={() =>
                                                setSelfiePreview({
                                                    imageUrl: selfieImageUrl,
                                                    title: selfieTitle,
                                                })
                                            }
                                        >
                                            <Image
                                                src={selfieImageUrl}
                                                alt={selfieTitle}
                                                fill
                                                className="object-cover"
                                                unoptimized
                                            />
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </TabsContent>

                    {hasShiftActions && approvalData.shiftContext && (
                        <TabsContent value="shift-actions" className="mt-0">
                            <div className="rounded-xl border bg-card p-4 sm:p-6">
                                <AttendanceApprovalExistingActionsPanel
                                    shiftContext={approvalData.shiftContext}
                                    companyTimezone={companyTimezone}
                                    guardNameFallback={approvalData.guard?.name}
                                    actualTimeFallback={approvalData.actualTime}
                                    t={t}
                                />
                            </div>
                        </TabsContent>
                    )}

                    {hasHistory && (
                        <TabsContent value="history" className="mt-0 space-y-4">
                            <div className="rounded-xl border bg-card p-4 sm:p-6">
                                <AttendanceApprovalShiftDetailSections
                                    shiftContext={approvalData.shiftContext}
                                    requestActionHistory={requestActionHistory}
                                    shiftActionHistoryByRequest={shiftActionHistoryByRequest}
                                    currentRequestId={approvalData._id}
                                    companyTimezone={companyTimezone}
                                    guardNameFallback={approvalData.guard?.name}
                                    actualTimeFallback={approvalData.actualTime}
                                    showExistingActions={false}
                                    scrollableHistory={false}
                                    t={t}
                                />
                            </div>
                        </TabsContent>
                    )}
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
            {openModal && approvalData && (
                <AttendanceApprovalRejectModal
                    open={openModal}
                    close={() => {
                        setOpenModal(false);
                    }}
                    editData={approvalData}
                    companyTimezone={companyTimezone}
                    t={t}
                />
            )}
            {selfiePreview && (
                <SelfiePreviewModal
                    imageUrl={selfiePreview.imageUrl}
                    title={selfiePreview.title}
                    closeLabel={t("common.close") || "Close"}
                    onClose={() => setSelfiePreview(null)}
                />
            )}
        </>
    );
};

export default AttendanceApprovalDetails;
