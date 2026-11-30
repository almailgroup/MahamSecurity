"use client";
import { Button } from "@/components/ui/button";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { Badge } from "@/components/ui/badge";
import { useSearchParams } from "next/navigation";
import { handleApiError } from "@/lib/validation";
import Error404Container from "@/components/Other/Error/Error404";
import { approveRejectLeave, cancelLeave, getLeaveDetails, LeavePayload } from "@/actions/leaveAction";
import { ArrowLeft, Calendar, Clock, User, FileText, Activity, History } from "lucide-react";
import Image from "next/image";
import IconPdf from "@/components/icons/IconPdf";
import ImagePreviewModal from "../ImagePreviewModal";
import { buildS3ThumbnailKey, s3PublicUrl } from "@/helpers/s3ThumbnailHelper";
import Loading2 from "../loader2";
import Swal from "sweetalert2";
import LeaveRejectedModal from "@/modals/LeaveRejectModal";
import ApplyLeaveModal from "@/modals/ApplyLeaveModal";
import permissionProvider from "@/context/PermissionProvider";
import { UserType, LeaveStatus } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import {
    canCompanyActOnLeave,
    canSiteActOnLeave,
    canUserActOnLeave,
    getActorStatusLabel,
    getLeaveApprovalActorStatus,
    getLeaveDisplayLabel,
    getAppliedByTypeLabel,
    getLeaveSiteActionTooltip,
    getLeaveCompanyActionTooltip,
    getLeaveCancelledByTooltip,
    isLeaveCancelledRow,
    canCancelLeave,
    canEditLeave,
} from "@/helpers/leaveApprovalStatusHelper";
import {
    getLeaveDurationLabel,
    getLeaveDurationSummary,
    LeaveDurationType,
} from "@/helpers/leaveDurationHelper";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import LeaveEditHistoryTimeline from "@/components/common/leave/LeaveEditHistoryTimeline";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";
import { listPathWithWorkforce } from "@/helpers/workforceUrlHelper";
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

// Enums
export enum LeaveType {
    PAID = 1,
    UNPAID = 2,
    COMP_OFFS = 3,
    FLOATER = 4,
}

const LeaveDetails = ({ t }: { t: TranslationFunction }) => {
    const { navigateTo } = useAppNavigation();
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const leaveId: any = searchParams.get("id");
    const workforceFromUrl = searchParams.get("workforce");
    const [showError404, setShowError404] = useState(false);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string | undefined>("");
    const [openModal, setOpenModal] = useState(false);
    const [editData, setEditData] = useState<LeavePayload | null>(null);
    const [editLeaveData, setEditLeaveData] = useState<LeavePayload | null>(null);
    const [openLeaveModal, setOpenLeaveModal] = useState(false);
    const { permissions } = permissionProvider();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone;
    const queryClient = useQueryClient();

    const invalidateLeaveSidebarCounts = () => {
        queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
        queryClient.invalidateQueries(["todayAttendanceSummary"]);
    };

    const goToLeaveList = () => {
        navigateTo(listPathWithWorkforce("leave", workforceFromUrl));
    };

    useEffect(() => {
        if (!leaveId) {
            goToLeaveList();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only redirect when id missing
    }, [leaveId]);

    const getLeaveStatusLabel = (status: number) => {
        const keyMap: Record<number, string> = {
            [LeaveStatus.PENDING]: "pending",
            [LeaveStatus.APPROVED]: "approved",
            [LeaveStatus.REJECTED]: "rejected",
            [LeaveStatus.CANCELLED]: "cancelled",
        };
        const key = keyMap[status];
        return t(`leave.${key}`, { defaultValue: "Unknown" });
    };

    const getBadgeClass = (status: number) => {
        switch (status) {
            case LeaveStatus.PENDING:
                return "bg-yellow-100 text-yellow-800 border-yellow-200";
            case LeaveStatus.APPROVED:
                return "bg-green-100 text-green-800 border-green-200";
            case LeaveStatus.REJECTED:
                return "bg-red-100 text-red-800 border-red-200";
            case LeaveStatus.CANCELLED:
                return "bg-gray-100 text-gray-800 border-gray-200 dark:bg-white/10 dark:text-white dark:border-white/20";
            default:
                return "bg-gray-100 text-gray-800 border-gray-200";
        }
    };

    // Get leave details
    const {
        data: leaveData,
        isFetching: leaveFetching,
        refetch,
    } = useQuery(
        useMemo(() => ["get-leave-details", leaveId], [leaveId]),
        async () => {
            const response = await getLeaveDetails(leaveId);
            if (response?.status == 2) {
                handleApiError(response);
            }
            if (response?.errorCode == 400 || response?.errorCode == 404 || response?.errorCode == 500) {
                setShowError404(true);
            }
            return response?.data;
        },
        {
            enabled: !!leaveId,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    const checkGuardStatus = (data: LeavePayload) => {
        const guard = data.userId;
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

    const handleLeaveApprovedData = async (data: LeavePayload) => {
        if (!checkGuardStatus(data)) return;
        let approvalAttempted = false;
        const confirmed = await Swal.fire({
            title: t("leave.approveConfirmTitle"),
            text: t("leave.approveConfirmText"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                approvalAttempted = true;
                try {
                    const response = await approveRejectLeave({ leaveId: data?._id, status: 2 });
                    if (response.status == 2) {
                        Swal.fire(
                            t("common.error"),
                            response.error?.error || response.error?.message || t("leave.failedToApprove"),
                            "error"
                        );
                        return false;
                    } else {
                        Swal.fire(
                            t("common.success"),
                            response.message || t("leave.approveSuccess"),
                            "success"
                        );
                        return true;
                    }
                } catch (error: any) {
                    Swal.fire(t("common.error"), error.message || t("leave.failedToApprove"), "error");
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });
        if (confirmed.isConfirmed || approvalAttempted) {
            invalidateLeaveSidebarCounts();
            refetch();
        }
    };

    const handleCancelLeave = async (data: LeavePayload) => {
        const confirmed = await Swal.fire({
            title: t("leave.cancelConfirmTitle"),
            text: t("leave.cancelConfirmText"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#d33",
            cancelButtonColor: "#3085d6",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.no"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await cancelLeave(data._id);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), response.error?.error || t("leave.failedToCancel"), "error");
                        return false;
                    }
                    Swal.fire(t("common.success"), response.message || t("leave.cancelSuccess"), "success");
                    return true;
                } catch (error: any) {
                    Swal.fire(t("common.error"), error.message || t("leave.failedToCancel"), "error");
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });
        if (confirmed.isConfirmed) {
            invalidateLeaveSidebarCounts();
            refetch();
        }
    };

    const handleRejectData = (data: LeavePayload) => {
        if (!checkGuardStatus(data)) return;
        setEditData(data);
        setOpenModal(true);
    };

    const handleModalClose = () => {
        setOpenModal(false);
        setEditData(null);
    };

    const handleClickImage = (imageUrl: string) => {
        setImagePreviewLink(imageUrl);
        setImagePreviewModal(true);
    };

    const handleImageModalClose = () => {
        setImagePreviewLink("");
        setImagePreviewModal(false);
    };

    const handleLeaveApplyData = (data: LeavePayload) => {
        setEditLeaveData(data);
        setOpenLeaveModal(true);
    };

    const handleLeaveApplyModalClose = () => {
        setOpenLeaveModal(false);
        setEditLeaveData(null);
    };

    if (showError404 || (!leaveId && !leaveFetching)) {
        return <Error404Container />;
    }

    const handleIconClick = (pdf: any) => {
        const pdfUrl = BASE_URL + `/${pdf}`;
        window.open(pdfUrl, "_blank");
    };

    return leaveFetching ? (
        <Loading2 />
    ) : (
        <>
            <div className="space-y-6">
                {/* Top action bar */}
                <div className="flex flex-wrap items-center justify-between gap-4">
                    {leaveData && !leaveData.isCancelled && leaveData.status !== LeaveStatus.CANCELLED ? (
                        <div className="flex gap-3 flex-wrap">
                            {canEditLeave(leaveData, adminData.userType, companyTimezone, permissions) && (
                                    <Button size="sm" variant="lightPrimary" onClick={() => handleLeaveApplyData(leaveData)}>
                                        {t("leave.edit_leave")}
                                    </Button>
                                )}
                            {canUserActOnLeave(leaveData, adminData.userType) &&
                                (([UserType.COMPANY, UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                    canCompanyActOnLeave(leaveData)) ||
                                    ([UserType.SITE_SUPERVISOR].includes(adminData.userType) &&
                                        canSiteActOnLeave(leaveData))) &&
                                ([UserType.COMPANY].includes(adminData.userType) ||
                                    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                        permissions.includes("leave_status_update")) ||
                                    [UserType.SITE_SUPERVISOR].includes(adminData.userType)) && (
                                    <>
                                        <Button size="sm" variant="lightSuccess" onClick={() => handleLeaveApprovedData(leaveData)}>
                                            {t("leave.approve")}
                                        </Button>
                                        <Button size="sm" variant="lightDanger" onClick={() => handleRejectData(leaveData)}>
                                            {t("leave.reject")}
                                        </Button>
                                    </>
                                )}
                            {canCancelLeave(
                                leaveData,
                                adminData.userType,
                                permissions,
                                companyTimezone,
                                adminData?._id
                            ) && (
                                <Button size="sm" variant="lightDanger" onClick={() => handleCancelLeave(leaveData)}>
                                    {t("leave.cancel_leave")}
                                </Button>
                            )}
                        </div>
                    ) : (
                        <div />
                    )}

                    <Button
                        className="ps-2 ms-auto"
                        size="sm"
                        variant="outline"
                        onClick={goToLeaveList}
                    >
                        <ArrowLeft className="me-1 size-4" />
                        {t("general_module.back")}
                    </Button>
                </div>

                <div className="grid gap-6">
                    {/* ── User Information ── */}
                    <div className="bg-card rounded-2xl shadow-lg border border-border overflow-hidden">
                        <div className="bg-muted/30 border-b border-border px-6 py-4">
                            <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
                                <User className="w-5 h-5" />
                                {t("leave.user_info")}
                            </h2>
                        </div>
                        <div className="p-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="bg-card rounded-xl p-6 shadow-sm border border-border hover:shadow-md transition-all duration-200 min-w-0">
                                    <div className="flex items-center gap-3 mb-3">
                                        <User className="w-5 h-5 text-blue-600 shrink-0" />
                                        <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                                            {t("leave.user_name")}
                                        </label>
                                    </div>
                                    <TableTruncatedCell
                                        value={leaveData?.userId?.name}
                                        className="font-medium text-lg"
                                    />
                                </div>
                                <div className="bg-card rounded-xl p-6 shadow-sm border border-border hover:shadow-md transition-all duration-200 min-w-0">
                                    <div className="flex items-center gap-3 mb-3">
                                        <FileText className="w-5 h-5 text-blue-600 shrink-0" />
                                        <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                                            {t("leave.user_email")}
                                        </label>
                                    </div>
                                    <TableTruncatedCell
                                        value={leaveData?.userId?.email}
                                        className="font-medium text-lg normal-case"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ── Leave Information ── */}
                    <div className="bg-card rounded-2xl shadow-lg border border-border overflow-hidden">
                        <div className="bg-muted/30 border-b border-border px-6 py-4">
                            <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
                                <Calendar className="w-5 h-5" />
                                {t("leave.leave_detail")}
                            </h2>
                        </div>
                        <div className="p-6 grid gap-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                <div className="bg-card rounded-xl p-6 shadow-sm border border-border hover:shadow-md transition-all duration-200">
                                    <div className="flex items-center gap-3 mb-3">
                                        <Activity className="w-5 h-5 text-blue-600" />
                                        <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                                            {t("leave.status")}
                                        </label>
                                    </div>
                                    <div className="font-medium text-lg leading-relaxed">
                                        {(() => {
                                            const cancelled = isLeaveCancelledRow(leaveData);
                                            const { siteStatus, companyStatus } = getLeaveApprovalActorStatus(leaveData);
                                            const cancelledByTooltip = getLeaveCancelledByTooltip(leaveData, t);
                                            return (
                                                <div className="flex flex-col gap-2">
                                                    <Badge className={`${getBadgeClass(leaveData?.status)} w-fit self-start text-sm`}>
                                                        {cancelled
                                                            ? t("leave.cancelled")
                                                            : getLeaveStatusLabel(companyStatus)}
                                                    </Badge>
                                                    <div className="text-sm text-muted-foreground space-y-1">
                                                        <p>
                                                            {t("leave.site_supervisor_approval") || t("attendance.approval_site_status")}:{" "}
                                                            {cancelled
                                                                ? t("leave.cancelled")
                                                                : getActorStatusLabel(siteStatus, t)}
                                                        </p>
                                                        {!cancelled && getLeaveSiteActionTooltip(leaveData, t) ? (
                                                            <p className="text-xs">
                                                                {getLeaveSiteActionTooltip(leaveData, t)}
                                                            </p>
                                                        ) : null}
                                                        <p>
                                                            {t("attendance.approval_company_status")}:{" "}
                                                            {cancelled
                                                                ? t("leave.cancelled")
                                                                : getActorStatusLabel(companyStatus, t)}
                                                        </p>
                                                        {!cancelled && getLeaveCompanyActionTooltip(leaveData, t) ? (
                                                            <p className="text-xs">
                                                                {getLeaveCompanyActionTooltip(leaveData, t)}
                                                            </p>
                                                        ) : null}
                                                        {cancelledByTooltip ? (
                                                            <p className="text-xs">{cancelledByTooltip}</p>
                                                        ) : null}
                                                    </div>
                                                </div>
                                            );
                                        })()}
                                    </div>
                                </div>

                                <div className="bg-card rounded-xl p-6 shadow-sm border border-border hover:shadow-md transition-all duration-200">
                                    <div className="flex items-center gap-3 mb-3">
                                        <FileText className="w-5 h-5 text-blue-600" />
                                        <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                                            {t("leave.leave_type")}
                                        </label>
                                    </div>
                                    <div className="font-medium text-lg leading-relaxed">
                                        {leaveData?.leaveName ? (
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span>{leaveData.leaveName}</span>
                                                {leaveData.leaveCode ? (
                                                    <Badge className="w-fit bg-blue-100 text-blue-800 border-blue-200 text-sm">
                                                        {leaveData.leaveCode}
                                                    </Badge>
                                                ) : null}
                                            </div>
                                        ) : (
                                            <Badge className="w-fit self-start bg-blue-100 text-blue-800 border-blue-200 text-sm">
                                                {getLeaveDisplayLabel(leaveData, t)}
                                            </Badge>
                                        )}
                                    </div>
                                </div>

                                <div className="bg-card rounded-xl p-6 shadow-sm border border-border hover:shadow-md transition-all duration-200 min-w-0">
                                    <div className="flex items-center gap-3 mb-3">
                                        <User className="w-5 h-5 text-blue-600 shrink-0" />
                                        <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                                            {t("leave.applied_by")}
                                        </label>
                                    </div>
                                    <TableTruncatedCell
                                        value={leaveData?.appliedBy?.name}
                                        className="font-medium text-lg"
                                    />
                                </div>

                                <div className="bg-card rounded-xl p-6 shadow-sm border border-border hover:shadow-md transition-all duration-200">
                                    <div className="flex items-center gap-3 mb-3">
                                        <Activity className="w-5 h-5 text-blue-600" />
                                        <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                                            {t("leave.applied_by_type")}
                                        </label>
                                    </div>
                                    <div className="font-medium text-lg leading-relaxed">
                                        {getAppliedByTypeLabel(leaveData?.appliedByType, t)}
                                    </div>
                                </div>

                                <div className="bg-card rounded-xl p-6 shadow-sm border border-border hover:shadow-md transition-all duration-200">
                                    <div className="flex items-center gap-3 mb-3">
                                        <Clock className="w-5 h-5 text-blue-600" />
                                        <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                                            {t("leave.duration")}
                                        </label>
                                    </div>
                                    <div className="font-medium text-lg leading-relaxed">
                                        {getLeaveDurationSummary(leaveData?.leaveDate, t)}
                                    </div>
                                </div>

                                <div className="bg-card rounded-xl p-6 shadow-sm border border-border hover:shadow-md transition-all duration-200">
                                    <div className="flex items-center gap-3 mb-3">
                                        <Calendar className="w-5 h-5 text-blue-600" />
                                        <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                                            {t("leave.total_days")}
                                        </label>
                                    </div>
                                    <div className="font-medium text-lg leading-relaxed text-green-600 dark:text-green-400">
                                        {leaveData?.totalDays || 0} {t("leave.days")}
                                    </div>
                                </div>

                                <div className="bg-card rounded-xl p-6 shadow-sm border border-border hover:shadow-md transition-all duration-200">
                                    <div className="flex items-center gap-3 mb-3">
                                        <Clock className="w-5 h-5 text-blue-600" />
                                        <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                                            {t("leave.applied_on")}
                                        </label>
                                    </div>
                                    <div className="font-medium text-lg leading-relaxed">
                                        {formatDateInTimezone(leaveData?.createdAt, companyTimezone, "DD MMM YYYY") || <span className="text-gray-400 italic">-</span>}
                                    </div>
                                </div>

                                <div className="bg-card rounded-xl p-6 shadow-sm border border-border hover:shadow-md transition-all duration-200">
                                    <div className="flex items-center gap-3 mb-3">
                                        <Calendar className="w-5 h-5 text-blue-600" />
                                        <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                                            {t("leave.leave_date")}
                                        </label>
                                    </div>
                                    <div className="font-medium text-lg leading-relaxed">
                                        {leaveData?.leaveDate && leaveData.leaveDate.length > 0 ? (
                                            <div className="flex flex-col gap-2">
                                                {leaveData.leaveDate.map((item: any, index: number) => (
                                                    <div
                                                        key={index}
                                                        className="flex flex-wrap items-center gap-2"
                                                    >
                                                        <Badge className="w-fit bg-blue-100 text-blue-800 border border-blue-200 dark:bg-primary dark:text-primary-foreground dark:border-transparent">
                                                            {formatDateInTimezone(item.date, companyTimezone, "DD MMM YYYY")}
                                                        </Badge>
                                                        <Badge
                                                            className={`w-fit text-xs ${
                                                                item.durationType === LeaveDurationType.FULL_DAY
                                                                    ? "bg-purple-100 text-purple-800 border-purple-200"
                                                                    : item.durationType === LeaveDurationType.FIRST_HALF
                                                                        ? "bg-blue-100 text-blue-800 border-blue-200"
                                                                        : "bg-amber-100 text-amber-800 border-amber-200"
                                                            }`}
                                                        >
                                                            {getLeaveDurationLabel(item.durationType, t)}
                                                        </Badge>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <span className="text-gray-400 italic">{t("leave.no_available_leaves")}</span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ── Leave Reason ── */}
                    <div className="bg-card rounded-2xl shadow-lg border border-border overflow-hidden">
                        <div className="bg-muted/30 border-b border-border px-6 py-4">
                            <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
                                <FileText className="w-5 h-5" />
                                {t("leave.leave_reason")}
                            </h2>
                        </div>
                        <div className="p-6">
                            <div className="bg-card rounded-xl p-6 shadow-sm border border-border">
                                <p className="text-base leading-relaxed">
                                    {leaveData?.reason || <span className="text-gray-400 italic">-</span>}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* ── Edit History ── */}
                    {(leaveData?.editHistory?.length ?? 0) > 0 && (
                        <div className="bg-card rounded-2xl shadow-lg border border-border overflow-hidden">
                            <div className="bg-muted/30 border-b border-border px-6 py-4">
                                <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
                                    <History className="w-5 h-5" />
                                    {t("leave.edit_history.title")}
                                </h2>
                            </div>
                            <div className="p-6">
                                <LeaveEditHistoryTimeline entries={leaveData.editHistory ?? []} t={t} />
                            </div>
                        </div>
                    )}

                    {/* ── Approval / Rejection Information ── */}
                    {(leaveData?.status === LeaveStatus.APPROVED || leaveData?.status === LeaveStatus.REJECTED) && (
                        <div className="bg-card rounded-2xl shadow-lg border border-border overflow-hidden">
                            <div className="bg-muted/30 border-b border-border px-6 py-4">
                                <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
                                    <Clock className="w-5 h-5" />
                                    {leaveData.status === LeaveStatus.APPROVED ? t("leave.approval") : t("leave.rejection")}{" "}
                                    {t("leave.info")}
                                </h2>
                            </div>
                            <div className="p-6 grid gap-6">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="bg-card rounded-xl p-6 shadow-sm border border-border hover:shadow-md transition-all duration-200 min-w-0">
                                        <div className="flex items-center gap-3 mb-3">
                                            <User className="w-5 h-5 text-blue-600 shrink-0" />
                                            <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                                                {leaveData.status === LeaveStatus.APPROVED ? t("leave.approved_by") : t("leave.rejected_by")}
                                            </label>
                                        </div>
                                        <TableTruncatedCell
                                            value={leaveData?.approvedBy?.name}
                                            className="font-medium text-lg"
                                        />
                                    </div>
                                    <div className="bg-card rounded-xl p-6 shadow-sm border border-border hover:shadow-md transition-all duration-200">
                                        <div className="flex items-center gap-3 mb-3">
                                            <Clock className="w-5 h-5 text-blue-600" />
                                            <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                                                {leaveData.status === LeaveStatus.APPROVED ? t("leave.approve_on") : t("leave.reject_on")}
                                            </label>
                                        </div>
                                        <div className="font-medium text-lg leading-relaxed">
                                            {formatDateInTimezone(leaveData?.approvedAt, companyTimezone, "DD MMM YYYY, hh:mm A") || <span className="text-gray-400 italic">-</span>}
                                        </div>
                                    </div>
                                </div>

                                {leaveData?.rejectionReason && (
                                    <div className="bg-card rounded-xl p-6 shadow-sm border border-border">
                                        <div className="flex items-center gap-3 mb-3">
                                            <FileText className="w-5 h-5 text-blue-600" />
                                            <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                                                {t("leave.rejection_reason")}
                                            </label>
                                        </div>
                                        <p className="text-base leading-relaxed">{leaveData.rejectionReason}</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* ── Attachments ── */}
                    {leaveData?.document && leaveData.document.length > 0 && (
                        <div className="bg-card rounded-2xl shadow-lg border border-border overflow-hidden">
                            <div className="bg-muted/30 border-b border-border px-6 py-4">
                                <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
                                    <FileText className="w-5 h-5" />
                                    {t("leave.attachment")}
                                </h2>
                            </div>
                            <div className="p-6">
                                <div className="flex flex-wrap gap-4">
                                    {leaveData.document.map((attachment: any, idx: number) => {
                                        const imageTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
                                        const isImageFile =
                                            imageTypes.includes(attachment.fileType) ||
                                            /\.(jpe?g|png|webp)$/i.test(attachment.fileUrl || "");
                                        const originalUrl = `${BASE_URL}/${attachment.fileUrl}`;
                                        const thumbUrl =
                                            (attachment.thumbnail
                                                ? `${BASE_URL}/${attachment.thumbnail}`
                                                : null) ||
                                            s3PublicUrl(buildS3ThumbnailKey(attachment.fileUrl)) ||
                                            originalUrl;
                                        return (
                                            <div
                                                key={idx}
                                                className="w-[180px] shrink-0 bg-card rounded-xl border border-border p-2 flex flex-col items-center justify-center hover:shadow-md transition-all duration-200"
                                            >
                                                {isImageFile ? (
                                                    <Image
                                                        onClick={() => handleClickImage(originalUrl)}
                                                        src={thumbUrl}
                                                        alt="media"
                                                        height={180}
                                                        width={180}
                                                        className="h-[180px] w-full object-cover cursor-pointer rounded-lg"
                                                        unoptimized
                                                        onError={(e) => {
                                                            if (e.currentTarget.src !== originalUrl) {
                                                                e.currentTarget.src = originalUrl;
                                                            }
                                                        }}
                                                    />
                                                ) : (
                                                    <div
                                                        className="h-[140px] w-full flex flex-col items-center justify-center cursor-pointer"
                                                        onClick={() => handleIconClick(attachment.fileUrl)}
                                                    >
                                                        <IconPdf className="h-16 w-16" />
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {imagePreviewModal && (
                    <ImagePreviewModal
                        modalOpen={imagePreviewModal}
                        modelClose={handleImageModalClose}
                        imagePreview={imagePreviewLink}
                    />
                )}
                {openModal && <LeaveRejectedModal open={openModal} close={handleModalClose} editData={editData} t={t} />}
                {openLeaveModal && (
                    <ApplyLeaveModal
                        open={openLeaveModal}
                        close={handleLeaveApplyModalClose}
                        editData={editLeaveData}
                        t={t}
                    />
                )}
            </div>
        </>
    );
};

export default LeaveDetails;
