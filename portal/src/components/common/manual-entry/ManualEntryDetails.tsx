"use client";

import { manualEntryDetail, type ManualEntryRequestPayload } from "@/actions/manualEntryAction";
import { ManualEntryRequestStatus, UserType } from "@/actions/clientCommon";
import ManualEntryShiftHistoryAccordion, {
    ManualEntryHistoryTimeline,
} from "@/components/common/manual-entry/ManualEntryShiftHistoryAccordion";
import ManualEntryShiftRequestsPanel from "@/components/common/manual-entry/ManualEntryShiftRequestsPanel";
import Error404Container from "@/components/Other/Error/Error404";
import Loading2 from "@/components/common/loader2";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { canReviewManualEntries } from "@/helpers/attendanceManualApprovalHelper";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import {
    SIDEBAR_PENDING_COUNTS_QUERY_KEY,
    MANUAL_ENTRY_TAB_PENDING_COUNTS_QUERY_KEY,
} from "@/hooks/useSidebarPendingCounts";
import {
    formatAttendanceCheckInOutDateTime,
    formatDateInTimezone,
} from "@/helpers/timezoneHelper";
import {
    formatManualEntryActionSummary,
    formatManualEntrySessionTime,
    formatManualEntryShiftTime,
    formatManualEntryRequestStatusLabel,
    getManualEntryStatusBadgeClassName,
    getManualEntryStatusBadgeVariant,
    getCompanyAppliedActionType,
    hasManualEntryActionMismatch,
    resolveManualEntryRequestDisplayStatus,
} from "@/helpers/manualEntryShiftHelper";
import { getManualEntryStatusActionTooltip } from "@/helpers/manualEntryStatusHelper";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import {
    formatManualEntryHistoryActionTaken,
    formatManualEntryHistoryActionTypeLabel,
    formatManualEntryRequestLabel,
} from "@/helpers/manualEntryActionUiHelper";
import { handleApiError } from "@/lib/validation";
import Swal from "sweetalert2";
import ManualEntryApproveModal from "@/modals/ManualEntryApproveModal";
import ManualEntryRejectModal from "@/modals/ManualEntryRejectModal";
import { ArrowLeft, Clock, Mail, User } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { listPathWithWorkforce } from "@/helpers/workforceUrlHelper";

const detailFieldClass = "rounded-lg border bg-muted/20 px-4 py-3 space-y-1";

const getStatusLabel = (
    t: (key: string) => string,
    row: { status?: number | null; displayStatus?: number | null }
) => formatManualEntryRequestStatusLabel(t, resolveManualEntryRequestDisplayStatus(row));

const getStatusVariant = (row: { status?: number | null; displayStatus?: number | null }) =>
    getManualEntryStatusBadgeVariant(resolveManualEntryRequestDisplayStatus(row));

export default function ManualEntryDetails({ t, lng = "" }: { t: (key: string) => string; lng?: string }) {
    const { navigateTo } = useAppNavigation();
    const router = useRouter();
    const queryClient = useQueryClient();
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const requestId = searchParams.get("id");
    const workforceFromUrl = searchParams.get("workforce");
    const [showError404, setShowError404] = useState(false);
    const [openRejectModal, setOpenRejectModal] = useState(false);
    const [openApproveModal, setOpenApproveModal] = useState(false);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const companyTimezone = adminData?.attendanceTimezone ?? "";
    const canApprove = canReviewManualEntries(adminData?.userType, permissions);

    /** Prefer history so Back returns to payroll/penalties when opened from there. */
    const handleBack = () => {
        if (typeof window !== "undefined" && window.history.length > 1) {
            router.back();
            return;
        }
        navigateTo(listPathWithWorkforce("manual-entry", workforceFromUrl));
    };

    useEffect(() => {
        if (!requestId) {
            navigateTo(listPathWithWorkforce("manual-entry", workforceFromUrl));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only redirect when id missing
    }, [requestId]);

    const { data: entryData, isFetching } = useQuery(
        useMemo(() => ["manual-entry-detail", requestId], [requestId]),
        async () => {
            const response = await manualEntryDetail(requestId!);
            if (response?.status === 2) {
                handleApiError(response);
            }
            if (response?.errorCode === 400 || response?.errorCode === 404 || response?.errorCode === 500) {
                setShowError404(true);
            }
            return response?.data as ManualEntryRequestPayload;
        },
        {
            enabled: !!requestId,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    const invalidateDetail = () => {
        queryClient.invalidateQueries(["manual-entry-detail", requestId]);
        queryClient.invalidateQueries(["manual-entry-list"]);
        queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
        queryClient.invalidateQueries([MANUAL_ENTRY_TAB_PENDING_COUNTS_QUERY_KEY]);
    };

    const formatDateTime = (value?: string) =>
        formatAttendanceCheckInOutDateTime(value, companyTimezone);

    const formatHistoryActionTaken = (entry: Parameters<typeof formatManualEntryHistoryActionTaken>[0]) =>
        formatManualEntryHistoryActionTaken(entry, t);

    const checkGuardStatus = () => {
        const guard = entryData?.guard;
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

    const handleApprove = () => {
        if (!checkGuardStatus()) return;
        setOpenApproveModal(true);
    };

    const handleReject = () => {
        if (!checkGuardStatus()) return;
        setOpenRejectModal(true);
    };

    if (showError404) return <Error404Container />;

    if (isFetching || !entryData) {
        return <Loading2 />;
    }

    const displayStatus = resolveManualEntryRequestDisplayStatus(entryData);
    const isPending = displayStatus === ManualEntryRequestStatus.PENDING;
    const showApproveActions = canApprove && isPending;

    const appliedActionType = getCompanyAppliedActionType(entryData);
    const showActionCompare = hasManualEntryActionMismatch(entryData);

    const siteActionSummary = formatManualEntryActionSummary(t, entryData.actionType, {
        checkInTime: entryData.checkInTime,
        checkOutTime: entryData.checkOutTime,
        penaltyAmount: entryData.penaltyAmount,
    });

    const companyActionSummary =
        appliedActionType != null
            ? formatManualEntryActionSummary(t, appliedActionType, {
                  checkInTime: entryData.appliedCheckInTime ?? entryData.checkInTime,
                  checkOutTime: entryData.appliedCheckOutTime ?? entryData.checkOutTime,
                  penaltyAmount: entryData.appliedPenaltyAmount ?? entryData.penaltyAmount,
              })
            : "-";

    const shiftContext = entryData.shiftContext;
    const shiftActionHistoryByRequest =
        entryData.shiftActionHistoryByRequest ?? shiftContext?.shiftActionHistoryByRequest ?? [];
    const requestActionHistory =
        entryData.requestActionHistory ?? shiftContext?.requestActionHistory ?? [];
    const hasShiftActions = (shiftContext?.dayRequests?.length ?? 0) > 0;
    const hasHistory = requestActionHistory.length > 0 || shiftActionHistoryByRequest.length > 0;

    const shiftDateLabel = entryData.date
        ? formatDateInTimezone(entryData.date, companyTimezone)
        : shiftContext?.shiftDate
          ? formatDateInTimezone(shiftContext.shiftDate, companyTimezone)
          : "-";

    const requestSubmittedAt = entryData.createdAt
        ? formatDateTime(entryData.createdAt)
        : "-";

    return (
        <>
            <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap gap-2">
                        {showApproveActions && (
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
                            <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                                <User className="size-5" />
                            </div>
                            <div className="min-w-0 flex-1 space-y-1">
                                <TableTruncatedCell
                                    value={entryData.guard?.name}
                                    className="text-lg font-semibold"
                                />
                                {entryData.guard?.email && (
                                    <div className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
                                        <Mail className="size-3.5 shrink-0" />
                                        <TableTruncatedCell
                                            value={entryData.guard.email}
                                            className="text-sm text-muted-foreground normal-case"
                                        />
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-6 lg:border-s lg:ps-6">
                            <div className="space-y-1">
                                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                    {t("attendance.manual_entry_action")}
                                </p>
                                <p className="text-sm font-medium break-words">{siteActionSummary}</p>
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
                                    {shiftContext?.shiftName || entryData.shift?.shiftName || "-"}
                                </p>
                            </div>
                            <div className="space-y-1">
                                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                    {t("attendance.manual_entry_request_status")}
                                </p>
                                <Badge
                                    variant={getStatusVariant(entryData)}
                                    className={getManualEntryStatusBadgeClassName(
                                        resolveManualEntryRequestDisplayStatus(entryData)
                                    )}
                                >
                                    {getStatusLabel(t, entryData)}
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
                            <h3 className="text-base font-semibold">
                                {t("attendance.approval_details_tab_request")}
                            </h3>

                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                                <div className={`${detailFieldClass} min-w-0`}>
                                    <p className="text-xs text-muted-foreground">{t("attendance.guard_name")}</p>
                                    <TableTruncatedCell value={entryData.guard?.name} className="font-medium" />
                                </div>
                                {adminData?.userType !== UserType.SITE_MANAGEMENT && (
                                    <div className={`${detailFieldClass} min-w-0`}>
                                        <p className="text-xs text-muted-foreground">{t("site.site_supervisor") || t("site.site_name")}</p>
                                        <TableTruncatedCell value={entryData.site?.name} className="font-medium" />
                                    </div>
                                )}
                                <div className={detailFieldClass}>
                                    <p className="text-xs text-muted-foreground">
                                        {t("attendance.approval_shift_date")}
                                    </p>
                                    <p className="font-medium">{shiftDateLabel}</p>
                                </div>
                                <div className={detailFieldClass}>
                                    <p className="text-xs text-muted-foreground">
                                        {t("attendance.manual_entry_req_time")}
                                    </p>
                                    <p className="font-medium">{requestSubmittedAt}</p>
                                </div>
                                <div className={detailFieldClass}>
                                    <p className="text-xs text-muted-foreground">
                                        {t("attendance.manual_entry_shift_time")}
                                    </p>
                                    <p className="font-medium break-words">
                                        {formatManualEntryShiftTime(entryData.shift)}
                                    </p>
                                </div>
                                <div className={detailFieldClass}>
                                    <p className="text-xs text-muted-foreground">
                                        {t("attendance.manual_entry_session_time")}
                                    </p>
                                    <p className="font-medium break-words">
                                        {formatManualEntrySessionTime(t, entryData, companyTimezone)}
                                    </p>
                                </div>
                                {!showActionCompare && (
                                    <div className={detailFieldClass}>
                                        <p className="text-xs text-muted-foreground">
                                            {t("attendance.manual_entry_site_action")}
                                        </p>
                                        <p className="font-medium break-words">{siteActionSummary}</p>
                                    </div>
                                )}
                                {!showActionCompare && appliedActionType != null && (
                                    <div className={detailFieldClass}>
                                        <p className="text-xs text-muted-foreground">
                                            {t("attendance.manual_entry_company_action")}
                                        </p>
                                        <p className="font-medium break-words">{companyActionSummary}</p>
                                    </div>
                                )}
                                <div className={detailFieldClass}>
                                    <p className="text-xs text-muted-foreground">
                                        {t("attendance.manual_entry_request_status")}
                                    </p>
                                    <Badge
                                        variant={getStatusVariant(entryData)}
                                        className={getManualEntryStatusBadgeClassName(
                                            resolveManualEntryRequestDisplayStatus(entryData)
                                        )}
                                    >
                                        {getStatusLabel(t, entryData)}
                                    </Badge>
                                    {getManualEntryStatusActionTooltip(entryData, t) ? (
                                        <p className="text-xs text-muted-foreground mt-1">
                                            {getManualEntryStatusActionTooltip(entryData, t)}
                                        </p>
                                    ) : null}
                                </div>
                            </div>

                            {showActionCompare && (
                                <>
                                    <p className="text-sm text-muted-foreground break-words">
                                        {t("attendance.manual_entry_action_compare_text")}
                                    </p>
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <div className="rounded-lg border border-amber-200/60 bg-amber-50/50 p-4 dark:border-amber-500/30 dark:bg-amber-950/20">
                                            <p className="text-xs font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-200">
                                                {t("attendance.manual_entry_site_action")}
                                            </p>
                                            <p className="mt-2 text-sm font-medium break-words">{siteActionSummary}</p>
                                        </div>
                                        <div className="rounded-lg border border-green-200/60 bg-green-50/50 p-4 dark:border-green-500/30 dark:bg-green-950/20">
                                            <p className="text-xs font-semibold uppercase tracking-wide text-green-800 dark:text-green-200">
                                                {t("attendance.manual_entry_company_action")}
                                            </p>
                                            <p className="mt-2 text-sm font-medium break-words">
                                                {companyActionSummary}
                                            </p>
                                        </div>
                                    </div>
                                </>
                            )}

                            {entryData.reason?.trim() && (
                                <div className={detailFieldClass}>
                                    <p className="text-xs text-muted-foreground">{t("leave.reason")}</p>
                                    <p className="font-medium break-words">{entryData.reason}</p>
                                </div>
                            )}

                            {entryData.rejectionReason?.trim() && (
                                <div className={detailFieldClass}>
                                    <p className="text-xs text-muted-foreground">
                                        {t("attendance.approval_reject_reason")}
                                    </p>
                                    <p className="font-medium break-words">{entryData.rejectionReason}</p>
                                </div>
                            )}
                        </div>
                    </TabsContent>

                    <TabsContent value="shift-actions" className="mt-0">
                        {hasShiftActions && shiftContext ? (
                            <ManualEntryShiftRequestsPanel
                                shiftContext={shiftContext}
                                companyTimezone={companyTimezone}
                                guardNameFallback={entryData.guard?.name}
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
                                            <ManualEntryHistoryTimeline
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
                                        <ManualEntryShiftHistoryAccordion
                                            groups={shiftActionHistoryByRequest}
                                            formatDateTime={formatDateTime}
                                            formatActionTaken={formatHistoryActionTaken}
                                            formatRequestLabel={(requestNumber) =>
                                                formatManualEntryRequestLabel(t, requestNumber)
                                            }
                                            getActionTypeLabel={(actionType) =>
                                                formatManualEntryHistoryActionTypeLabel(t, actionType)
                                            }
                                            currentRequestId={entryData._id}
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

            {openApproveModal && (
                <ManualEntryApproveModal
                    open={openApproveModal}
                    close={() => {
                        setOpenApproveModal(false);
                        invalidateDetail();
                    }}
                    editData={entryData}
                    companyTimezone={companyTimezone}
                    t={t}
                    lng={lng}
                />
            )}

            {openRejectModal && (
                <ManualEntryRejectModal
                    open={openRejectModal}
                    close={() => {
                        setOpenRejectModal(false);
                        invalidateDetail();
                    }}
                    editData={entryData}
                    companyTimezone={companyTimezone}
                    t={t}
                />
            )}
        </>
    );
}
