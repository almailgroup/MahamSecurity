"use client";

import {
    manualEntryList,
    cancelManualEntryRequest,
    revokeManualEntryPenalty,
    ManualEntryRequestPayload,
} from "@/actions/manualEntryAction";
import { ManualEntryActionType, ManualEntryRequestStatus, UserType } from "@/actions/clientCommon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/common/tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import {
    EntityDetailLink,
    resolveCompanyIdForDetailLink,
    resolveEntityId,
} from "@/components/common/EntityDetailLink";
import Loading from "@/components/common/loader";
import DatePickerRange from "@/components/ui/DatePicker";
import { handleApiError } from "@/lib/validation";
import {
    ATTENDANCE_CHECK_IN_OUT_DATETIME_FORMAT,
    formatDateInTimezone,
    parseYmdToLocalDate,
} from "@/helpers/timezoneHelper";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { canReviewManualEntries } from "@/helpers/attendanceManualApprovalHelper";
import type { ColumnDef } from "@tanstack/react-table";
import { Check, X, Ban, Eye, Undo2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import ManualEntryRejectModal from "@/modals/ManualEntryRejectModal";
import ManualEntryApproveModal from "@/modals/ManualEntryApproveModal";
import RevokePenaltyModal from "@/modals/RevokePenaltyModal";
import {
    SIDEBAR_PENDING_COUNTS_QUERY_KEY,
    MANUAL_ENTRY_TAB_PENDING_COUNTS_QUERY_KEY,
    formatSidebarBadgeCount,
} from "@/hooks/useSidebarPendingCounts";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { sitesList } from "@/actions/siteAction";
import { siteSupervisorList } from "@/actions/siteSupervisorAction";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
    parseWorkforceTab,
    syncWorkforceToUrl,
    withWorkforceQuery,
} from "@/helpers/workforceUrlHelper";
import {
    formatManualEntryShiftTime,
    formatManualEntrySessionTime,
    formatManualEntryListActionLabel,
    formatManualEntryRequestStatusLabel,
    getManualEntryStatusBadgeVariant,
    resolveManualEntryRequestDisplayStatus,
} from "@/helpers/manualEntryShiftHelper";
import { getManualEntryStatusActionTooltip } from "@/helpers/manualEntryStatusHelper";
import ApprovalActorStatusBadge from "@/components/common/approval/ApprovalActorStatusBadge";
import { TooltipProvider } from "@/components/ui/tooltip";

type ManualEntryWorkforceTab = "employee" | "siteSupervisor";

/** Badge only when pending count > 0 */
const TabPendingBadge = ({ count }: { count?: number }) => {
    const label = formatSidebarBadgeCount(count);
    if (!label) return null;
    return (
        <span className="ms-1.5 inline-flex shrink-0 min-w-[1.25rem] items-center justify-center rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
            {label}
        </span>
    );
};

const getStatusLabel = (
    t: (key: string) => string,
    row: { status?: number | null; displayStatus?: number | null }
) => formatManualEntryRequestStatusLabel(t, resolveManualEntryRequestDisplayStatus(row));

const getStatusVariant = (row: { status?: number | null; displayStatus?: number | null }) =>
    getManualEntryStatusBadgeVariant(resolveManualEntryRequestDisplayStatus(row));

export default function ManualEntryList({
    t,
    lng,
    hasPenalty,
    revocableOnly = false,
    lockedDateRange = null,
    hideWorkforceTabs = false,
    assigneeUserType: controlledAssigneeUserType,
    onReviewCountChange,
}: {
    t: (key: string) => string;
    lng: string;
    hasPenalty?: string;
    revocableOnly?: boolean;
    lockedDateRange?: { from: Date; to: Date } | null;
    /** When embedded (e.g. Penalties page), parent owns Employees | Site Supervisors */
    hideWorkforceTabs?: boolean;
    assigneeUserType?: number | string;
    /** Payroll Penalty Actions: report list total for the tab badge. */
    onReviewCountChange?: (count: number) => void;
}) {
    const searchParams = useSearchParams();
    const params = useParams() as { webUser?: string };
    const webUser = params?.webUser || "";
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [searchText, setSearchText] = useState("");
    /** Payroll review: pending + applied (revocable day-final) only. */
    const payrollReviewStatuses = `${ManualEntryRequestStatus.PENDING},${ManualEntryRequestStatus.APPLIED}`;
    const [statusFilter, setStatusFilter] = useState(() =>
        revocableOnly ? payrollReviewStatuses : searchParams?.get("status") ?? "all"
    );
    const [siteFilterId, setSiteFilterId] = useState("");
    const [siteSupervisorFilterId, setSiteSupervisorFilterId] = useState("");
    const [createdStartDate, setCreatedStartDate] = useState<Date | null>(() => {
        if (lockedDateRange?.from) return lockedDateRange.from;
        const fromDate = searchParams?.get("fromDate");
        return fromDate ? parseYmdToLocalDate(fromDate) : null;
    });
    const [createdEndDate, setCreatedEndDate] = useState<Date | null>(() => {
        if (lockedDateRange?.to) return lockedDateRange.to;
        const toDate = searchParams?.get("toDate");
        return toDate ? parseYmdToLocalDate(toDate) : null;
    });
    const effectiveCreatedStartDate = lockedDateRange?.from ?? createdStartDate;
    const effectiveCreatedEndDate = lockedDateRange?.to ?? createdEndDate;
    const [rejectModalOpen, setRejectModalOpen] = useState(false);
    const [rejectRow, setRejectRow] = useState<ManualEntryRequestPayload | null>(null);
    const [approveModalOpen, setApproveModalOpen] = useState(false);
    const [approveRow, setApproveRow] = useState<ManualEntryRequestPayload | null>(null);
    const [revokeRow, setRevokeRow] = useState<ManualEntryRequestPayload | null>(null);
    const { navigateTo } = useAppNavigation();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const queryClient = useQueryClient();
    const companyTimezone = adminData?.attendanceTimezone ?? "";
    const companyId = resolveCompanyIdForDetailLink(adminData);
    const canApprove = canReviewManualEntries(adminData?.userType, permissions);
    const canRevokePenalty =
        adminData?.userType === UserType.COMPANY ||
        (adminData?.userType === UserType.COMPANY_ROLE && permissions.includes("penalty_review"));
    const showWorkforceTabs =
        !hideWorkforceTabs &&
        [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT].includes(
            adminData?.userType
        );
    const router = useRouter();
    const workforceFromUrl = searchParams?.get("workforce")?.trim();
    const [workforceTab, setWorkforceTab] = useState<ManualEntryWorkforceTab>(
        () =>
            (parseWorkforceTab(workforceFromUrl) as ManualEntryWorkforceTab | null) ?? "employee"
    );
    const assigneeUserTypeFilter = useMemo(() => {
        if (controlledAssigneeUserType != null && String(controlledAssigneeUserType).trim() !== "") {
            return String(controlledAssigneeUserType);
        }
        return workforceTab === "siteSupervisor"
            ? String(UserType.SITE_SUPERVISOR)
            : String(UserType.GUARD);
    }, [controlledAssigneeUserType, workforceTab]);
    const isSiteSupervisorWorkforceTab =
        Number(assigneeUserTypeFilter) === UserType.SITE_SUPERVISOR;

    // Always land on page 1 when switching Employees ↔ Site Supervisors
    useEffect(() => {
        if (controlledAssigneeUserType != null) return;
        setCurrentPage(1);
    }, [workforceTab, controlledAssigneeUserType]);

    // Site Supervisors: no status filter in UI; always load all statuses.
    const effectiveStatusFilter = revocableOnly
        ? payrollReviewStatuses
        : isSiteSupervisorWorkforceTab
          ? "all"
          : statusFilter;

    // Site Supervisor assignees are never left PENDING (company applies immediately),
    // so only Employees need a tab pending badge.
    const pendingStatusValue = String(ManualEntryRequestStatus.PENDING);
    const { data: pendingEmployeeEntries = 0 } = useQuery(
        useMemo(
            () => [MANUAL_ENTRY_TAB_PENDING_COUNTS_QUERY_KEY, adminData?._id, hasPenalty],
            [adminData?._id, hasPenalty]
        ),
        async () => {
            const employeeRes = await manualEntryList({
                page: 1,
                limit: 1,
                status: pendingStatusValue,
                assigneeUserType: String(UserType.GUARD),
                ...(hasPenalty != null && String(hasPenalty).trim() !== ""
                    ? { hasPenalty }
                    : {}),
            });
            if (!employeeRes || employeeRes?.status === 2) return 0;
            return Number(employeeRes?.meta?.total ?? 0);
        },
        {
            enabled: showWorkforceTabs && !revocableOnly && Boolean(adminData?._id),
            refetchOnWindowFocus: false,
        }
    );

    const invalidateManualEntryCounts = () => {
        queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
        queryClient.invalidateQueries([MANUAL_ENTRY_TAB_PENDING_COUNTS_QUERY_KEY]);
    };

    const canRevokeRow = (row: ManualEntryRequestPayload) => {
        if (!canRevokePenalty) return false;
        if (Number(row.status) !== ManualEntryRequestStatus.APPLIED) return false;
        // Only the request stamped as the day's current final manual action
        if (!row.isDayFinalAttendanceAction) return false;
        const action = Number(row.appliedActionType ?? row.actionType);
        return (
            action === ManualEntryActionType.PENALTY_DEDUCTION ||
            action === ManualEntryActionType.HALF_DAY ||
            action === ManualEntryActionType.ABSENT
        );
    };

    const { mutateAsync: revokePenaltyMutation } = useMutation(
        async (payload: {
            requestId: string;
            revokeReason?: string;
            attendanceAction?: "approve" | "keep_previous";
        }) =>
            revokeManualEntryPenalty(payload.requestId, {
                revokeReason: payload.revokeReason,
                attendanceAction: payload.attendanceAction,
            }),
        {
            onSuccess: (data) => {
                if (data?.status === 2) {
                    toast.error((data as any)?.error?.error || t("common.failed"));
                    return;
                }
                toast.success(data?.message || t("penalty.revoke_success") || "Penalty revoked");
                setRevokeRow(null);
                queryClient.invalidateQueries(["manual-entry-list"]);
                queryClient.invalidateQueries(["attendance-list"]);
                invalidateManualEntryCounts();
            },
            onError: (error: any) => {
                toast.error(error?.message || t("common.failed"));
            },
        }
    );
    // Site management: list + detail only (no cancel)
    const canCancel = false;
    const isSiteLogin =
        adminData?.userType === UserType.SITE_MANAGEMENT ||
        adminData?.userType === UserType.SITE_SUPERVISOR;
    const showSiteFilters =
        !isSiteLogin &&
        (adminData?.userType !== UserType.COMPANY_ROLE ||
            permissions.includes("site_list") ||
            permissions.includes("site_supervisor_list"));

    const handleSetCreatedStartDate = (date: Date | null) => {
        setCreatedStartDate(date);
        setCurrentPage(1);
    };

    const handleSetCreatedEndDate = (date: Date | null) => {
        setCreatedEndDate(date);
        setCurrentPage(1);
    };

    const createdFromParam = effectiveCreatedStartDate
        ? formatDateInTimezone(effectiveCreatedStartDate, companyTimezone, "YYYY-MM-DD")
        : undefined;
    const createdToParam = effectiveCreatedEndDate
        ? formatDateInTimezone(effectiveCreatedEndDate, companyTimezone, "YYYY-MM-DD")
        : undefined;

    const { data: siteManagementData } = useQuery(
        useMemo(() => ["manual-entry-site-management-list"], []),
        async () => {
            const response = await sitesList({ isActive: "1", isPermission: true });
            if (response?.status === 2) {
                handleApiError(response);
                return [];
            }
            return Array.isArray(response?.data) ? response.data : [];
        },
        { enabled: showSiteFilters, refetchOnWindowFocus: false }
    );

    const { data: siteSupervisorData } = useQuery(
        useMemo(
            () => ["manual-entry-site-supervisor-list", siteFilterId],
            [siteFilterId]
        ),
        async () => {
            const response = await siteSupervisorList({
                isActive: "1",
                ...(siteFilterId ? { siteId: siteFilterId } : {}),
            });
            if (response?.status === 2) {
                handleApiError(response);
                return [];
            }
            return Array.isArray(response?.data) ? response.data : [];
        },
        { enabled: showSiteFilters, refetchOnWindowFocus: false }
    );

    const { data: listResult, isLoading: isListLoading } = useQuery(
        useMemo(
            () => [
                "manual-entry-list",
                currentPage,
                limit,
                searchText,
                effectiveStatusFilter,
                createdFromParam,
                createdToParam,
                hasPenalty,
                siteFilterId,
                siteSupervisorFilterId,
                revocableOnly,
                assigneeUserTypeFilter,
            ],
            [
                currentPage,
                limit,
                searchText,
                effectiveStatusFilter,
                createdFromParam,
                createdToParam,
                hasPenalty,
                siteFilterId,
                siteSupervisorFilterId,
                revocableOnly,
                assigneeUserTypeFilter,
            ]
        ),
        async () => {
            const response = await manualEntryList({
                page: currentPage,
                limit,
                search: searchText.trim() || undefined,
                status:
                    effectiveStatusFilter === "all"
                        ? undefined
                        : effectiveStatusFilter.includes(",")
                          ? effectiveStatusFilter
                          : Number(effectiveStatusFilter),
                fromDate: createdFromParam,
                toDate: createdToParam,
                hasPenalty,
                siteManagementId: siteFilterId || undefined,
                siteSupervisorId: siteSupervisorFilterId || undefined,
                assigneeUserType:
                    showWorkforceTabs || controlledAssigneeUserType != null
                        ? assigneeUserTypeFilter
                        : undefined,
            });
            if (response?.status === 2) {
                handleApiError(response);
                return { rows: [] as ManualEntryRequestPayload[], total: 0 };
            }
            const rows = (response?.data ?? []) as ManualEntryRequestPayload[];
            // Payroll: pending + only applied rows that still have Revoke (current day-final).
            if (revocableOnly) {
                const filtered = rows.filter((row) => {
                    if (Number(row.status) === ManualEntryRequestStatus.PENDING) return true;
                    return canRevokeRow(row);
                });
                const nextTotal = filtered.length;
                // Badge: pending actions only (applied/revocable stay in the list).
                const pendingOnly = filtered.filter(
                    (row) => Number(row.status) === ManualEntryRequestStatus.PENDING
                ).length;
                onReviewCountChange?.(pendingOnly);
                return { rows: filtered, total: nextTotal };
            }
            const nextTotal = Number(response?.meta?.total ?? 0) || 0;
            onReviewCountChange?.(nextTotal);
            // Keep total on the active query (avoid stale Employees total on Site Supervisors)
            return { rows, total: nextTotal };
        },
        { refetchOnWindowFocus: false }
    );

    const listData = listResult?.rows ?? [];
    const total = Number(listResult?.total ?? 0);
    const totalPages = Math.max(1, Math.ceil(total / limit) || 1);

    // If filters/tab shrink results, don't stay on an out-of-range page
    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(1);
        }
    }, [currentPage, totalPages]);

    const handleSearch = (value: string) => {
        setSearchText(value);
        setCurrentPage(1);
    };

    const handlePageChange = (page: number) => setCurrentPage(page);

    const handleLimitChange = (newLimit: number) => {
        setLimit(newLimit);
        setCurrentPage(1);
    };

    const checkGuardStatus = (row: ManualEntryRequestPayload) => {
        const guard = row.guard;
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

    const handleApprove = (row: ManualEntryRequestPayload) => {
        if (!checkGuardStatus(row)) return;
        setApproveRow(row);
        setApproveModalOpen(true);
    };

    const handleReject = (row: ManualEntryRequestPayload) => {
        if (!checkGuardStatus(row)) return;
        setRejectRow(row);
        setRejectModalOpen(true);
    };

    const handleView = (row: ManualEntryRequestPayload) => {
        navigateTo(
            withWorkforceQuery(
                `manual-entry/details?id=${row._id}`,
                showWorkforceTabs ? workforceTab : null
            )
        );
    };

    const handleCancel = async (row: ManualEntryRequestPayload) => {
        const confirmed = await Swal.fire({
            title: t("attendance.manual_entry_cancel_confirm_title"),
            text: t("attendance.manual_entry_cancel_confirm_text"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
        });

        if (!confirmed.isConfirmed || !row._id) return;

        const response = await cancelManualEntryRequest(row._id);
        if (response?.status === 2) {
            handleApiError(response);
            return;
        }

        toast.success(response?.message || t("attendance.manual_entry_request_cancelled"));
        queryClient.invalidateQueries(["manual-entry-list"]);
        queryClient.invalidateQueries(["attendance-list"]);
        invalidateManualEntryCounts();
    };

    const renderStatusFilterSelect = (
        value: string,
        onChange: (next: string) => void,
        placeholderKey: string
    ) => (
        <Select
            value={value === "all" ? "" : value}
            onValueChange={(next) => {
                onChange(next || "all");
                setCurrentPage(1);
            }}
        >
            <SelectTrigger className="input-class text-muted h-10 w-[160px] shrink-0">
                <SelectValue placeholder={t(placeholderKey)} />
            </SelectTrigger>
            <SelectContent>
                <SelectGroup>
                    <SelectItem value="all">{t("common.all")}</SelectItem>
                    <SelectItem value={String(ManualEntryRequestStatus.PENDING)}>
                        {t("attendance.manual_entry_status_pending")}
                    </SelectItem>
                    <SelectItem value={String(ManualEntryRequestStatus.APPLIED)}>
                        {t("attendance.manual_entry_status_applied")}
                    </SelectItem>
                    <SelectItem value={String(ManualEntryRequestStatus.REJECTED)}>
                        {t("attendance.manual_entry_status_rejected")}
                    </SelectItem>
                    <SelectItem value={String(ManualEntryRequestStatus.CANCELLED)}>
                        {t("attendance.manual_entry_status_cancelled")}
                    </SelectItem>
                </SelectGroup>
            </SelectContent>
        </Select>
    );

    const columns: ColumnDef<ManualEntryRequestPayload>[] = [
        {
            accessorKey: "index",
            header: t("general_module.id"),
            cell: ({ row }) => (currentPage - 1) * limit + row.index + 1,
        },
        {
            accessorKey: "guard.name",
            header:
                Number(assigneeUserTypeFilter) === UserType.SITE_SUPERVISOR
                    ? t("scheduling.supervisor_name") ||
                      t("penalty.supervisor_name") ||
                      "Supervisor Name"
                    : t("scheduling.employee_name") ||
                      t("penalty.employee_name") ||
                      t("penalty.guard_name") ||
                      "Employee Name",
            cell: ({ row }) => (
                <EntityDetailLink
                    kind="guard"
                    name={row.original.guard?.name}
                    entityId={resolveEntityId(row.original.guardId) || resolveEntityId(row.original.guard)}
                    lng={lng}
                    webUser={webUser}
                    companyId={companyId}
                />
            ),
        },
        ...(!isSiteLogin
            ? [
                  {
                      accessorKey: "site.name",
                      header: t("site.site_management") || "Site Management",
                      cell: ({ row }) => (
                          <EntityDetailLink
                              kind="site"
                              name={row.original.site?.name}
                              entityId={
                                  resolveEntityId(row.original.siteManagementId) ||
                                  resolveEntityId(row.original.site)
                              }
                              lng={lng}
                              webUser={webUser}
                              companyId={companyId}
                          />
                      ),
                  } as ColumnDef<ManualEntryRequestPayload>,
              ]
            : []),
        {
            accessorKey: "date",
            header: t("attendance.approval_shift_date"),
            cell: ({ row }) => formatDateInTimezone(row.original.date, companyTimezone),
        },
        {
            accessorKey: "createdAt",
            header: t("attendance.approval_created_at"),
            cell: ({ row }) =>
                row.original.createdAt
                    ? formatDateInTimezone(
                          row.original.createdAt,
                          companyTimezone,
                          ATTENDANCE_CHECK_IN_OUT_DATETIME_FORMAT
                      )
                    : "-",
        },
        {
            id: "createdBy",
            accessorKey: "requestedByUser.name",
            header: t("attendance.created_by") || "Created By",
            cell: ({ row }) => {
                const name = row.original.requestedByUser?.name;
                const userType = row.original.requestedByUser?.userType;
                const entityId =
                    resolveEntityId(row.original.requestedByUser) ||
                    resolveEntityId(row.original.requestedBy);

                if (!name) {
                    return <TableTruncatedCell value="-" />;
                }

                if (userType === UserType.SITE_MANAGEMENT) {
                    return (
                        <EntityDetailLink
                            kind="site"
                            name={name}
                            entityId={entityId}
                            lng={lng}
                            webUser={webUser}
                            companyId={companyId}
                        />
                    );
                }

                if (userType === UserType.SITE_SUPERVISOR) {
                    return (
                        <EntityDetailLink
                            kind="siteSupervisor"
                            name={name}
                            entityId={entityId}
                            lng={lng}
                            webUser={webUser}
                            companyId={companyId}
                        />
                    );
                }

                if (userType === UserType.GUARD) {
                    return (
                        <EntityDetailLink
                            kind="guard"
                            name={name}
                            entityId={entityId}
                            lng={lng}
                            webUser={webUser}
                            companyId={companyId}
                        />
                    );
                }

                return <TableTruncatedCell value={name} />;
            },
        },
        {
            accessorKey: "shift.startTime",
            header: t("attendance.manual_entry_shift_time"),
            cell: ({ row }) => formatManualEntryShiftTime(row.original.shift),
        },
        {
            id: "entryAction",
            header: t("attendance.manual_entry_action"),
            cell: ({ row }) => (
                <span className="break-words">{formatManualEntryListActionLabel(t, row.original)}</span>
            ),
        },
        {
            id: "sessionTime",
            header: t("attendance.manual_entry_session_time"),
            cell: ({ row }) =>
                formatManualEntrySessionTime(t, row.original, companyTimezone),
        },
        {
            accessorKey: "status",
            header: t("general_module.status"),
            cell: ({ row }) => {
                const status = Number(row.original.status);
                const action = Number(row.original.appliedActionType ?? row.original.actionType);
                const isRevocableAction =
                    action === ManualEntryActionType.PENALTY_DEDUCTION ||
                    action === ManualEntryActionType.HALF_DAY ||
                    action === ManualEntryActionType.ABSENT;
                const ownership = row.original.isDayFinalAttendanceAction
                    ? "current"
                    : status === ManualEntryRequestStatus.REVOKED && isRevocableAction
                      ? "revoked"
                      : status === ManualEntryRequestStatus.SUPERSEDED && isRevocableAction
                        ? "replaced"
                        : null;

                return (
                    <div className="space-y-1">
                        <ApprovalActorStatusBadge
                            status={
                                resolveManualEntryRequestDisplayStatus(row.original) ??
                                row.original.status
                            }
                            label={getStatusLabel(t, row.original)}
                            tooltip={getManualEntryStatusActionTooltip(row.original, t)}
                            t={t}
                        />
                        {ownership === "current" && (
                            <Badge
                                variant="lightSuccess"
                                size="sm"
                                className="whitespace-nowrap dark:text-green-400"
                            >
                                {t("attendance.approval_current_final_action")}
                            </Badge>
                        )}
                        {ownership === "replaced" && (
                            <Badge
                                variant="lightGray"
                                size="sm"
                                className="whitespace-nowrap"
                            >
                                {t("attendance.approval_replaced_by_newer")}
                            </Badge>
                        )}
                        {ownership === "revoked" && (
                            <Badge
                                variant="lightWarning"
                                size="sm"
                                className="whitespace-nowrap"
                            >
                                {t("attendance.approval_action_revoked")}
                            </Badge>
                        )}
                    </div>
                );
            },
        },
        {
            id: "actions",
            header: t("general_module.action"),
            cell: ({ row }) => (
                <div className="flex items-center gap-2">
                    <Button
                        size="sm"
                        variant="lightPrimary"
                        className="size-8 px-2"
                        onClick={() => handleView(row.original)}
                        title={t("general_module.view")}
                    >
                        <Eye className="size-4" />
                    </Button>
                    {canApprove && row.original.status === ManualEntryRequestStatus.PENDING && (
                        <>
                            <Button
                                size="sm"
                                variant="lightSuccess"
                                className="size-8 px-2"
                                onClick={() => handleApprove(row.original)}
                            >
                                <Check className="size-4" />
                            </Button>
                            <Button
                                size="sm"
                                variant="lightDanger"
                                className="size-8 px-2"
                                onClick={() => handleReject(row.original)}
                            >
                                <X className="size-4" />
                            </Button>
                        </>
                    )}
                    {canCancel && row.original.status === ManualEntryRequestStatus.PENDING && (
                        <Button
                            size="sm"
                            variant="lightDanger"
                            className="size-8 px-2"
                            onClick={() => handleCancel(row.original)}
                            title={t("attendance.manual_entry_cancel_request")}
                        >
                            <Ban className="size-4" />
                        </Button>
                    )}
                    {canRevokeRow(row.original) && (
                        <Button
                            size="sm"
                            variant="lightDanger"
                            className="size-8 px-2"
                            onClick={() => setRevokeRow(row.original)}
                            title={t("penalty.revoke") || "Revoke"}
                        >
                            <Undo2 className="size-4" />
                        </Button>
                    )}
                </div>
            ),
        },
    ];

    const tableContent = (
        <>
            <DataTable
                columns={columns}
                data={listData}
                tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
                searchKey="guard.name"
                searchPlaceholder={t("general_module.search")}
                onSearch={handleSearch}
                totalCount={total}
                currentPage={currentPage}
                limit={limit}
                totalPages={totalPages}
                onPageChange={handlePageChange}
                handleLimitChange={handleLimitChange}
                showCheckbox={false}
                showPagination
                isLoading={isListLoading}
                loadingComponent={<Loading />}
                inlineHeaderFilters
                headerDatePicker={
                    lockedDateRange ? undefined : (
                        <DatePickerRange
                            className="!px-0 w-full"
                            noMaxDate
                            startDate={createdStartDate}
                            endDate={createdEndDate}
                            setStartDate={handleSetCreatedStartDate}
                            setEndDate={handleSetCreatedEndDate}
                            timezone={companyTimezone}
                        />
                    )
                }
                headerFilters={
                    <>
                        {!revocableOnly &&
                            !isSiteSupervisorWorkforceTab &&
                            renderStatusFilterSelect(
                                statusFilter,
                                setStatusFilter,
                                "general_module.status"
                            )}
                        {showSiteFilters && (
                            <>
                                <Select
                                    value={siteFilterId}
                                    onValueChange={(value) => {
                                        const next =
                                            value === "all" || value === " " ? "" : value;
                                        setSiteFilterId(next);
                                        setSiteSupervisorFilterId("");
                                        setCurrentPage(1);
                                    }}
                                >
                                    <SelectTrigger
                                        className="input-class text-muted h-10 w-[240px] min-w-[240px] shrink-0 text-sm"
                                        title={t("site.select_site")}
                                    >
                                        <SelectValue placeholder={t("site.select_site")} />
                                    </SelectTrigger>
                                    <SelectContent
                                        showSearch={true}
                                        searchPlaceholder={t("site.search_site")}
                                    >
                                        <SelectGroup>
                                            <SelectItem value="all">
                                                {t("common.all")}
                                            </SelectItem>
                                            {(siteManagementData || []).map((site: any) => (
                                                <SelectItem key={site._id} value={site._id}>
                                                    {site.name}
                                                </SelectItem>
                                            ))}
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                                <Select
                                    value={siteSupervisorFilterId}
                                    onValueChange={(value) => {
                                        setSiteSupervisorFilterId(
                                            value === "all" || value === " " ? "" : value
                                        );
                                        setCurrentPage(1);
                                    }}
                                >
                                    <SelectTrigger
                                        className="input-class text-muted h-10 w-[220px] min-w-[220px] shrink-0 text-sm"
                                        title={t("site.select_site_supervisor_filter")}
                                    >
                                        <SelectValue
                                            placeholder={t("site.select_site_supervisor_filter")}
                                        />
                                    </SelectTrigger>
                                    <SelectContent
                                        showSearch={true}
                                        searchPlaceholder={t("site.search_site_supervisor")}
                                    >
                                        <SelectGroup>
                                            <SelectItem value="all">
                                                {t("common.all")}
                                            </SelectItem>
                                            {(siteSupervisorData || []).map((supervisor: any) => (
                                                <SelectItem
                                                    key={supervisor._id}
                                                    value={supervisor._id}
                                                >
                                                    {supervisor.name}
                                                </SelectItem>
                                            ))}
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            </>
                        )}
                    </>
                }
            />

            <RevokePenaltyModal
                open={Boolean(revokeRow)}
                close={() => setRevokeRow(null)}
                t={t}
                isDayFinalAttendanceAction={Boolean(revokeRow?.isDayFinalAttendanceAction)}
                previousActionExists={Boolean(revokeRow?.hasPreviousDayFinalAction)}
                previousActionLabel={revokeRow?.previousDayFinalActionLabel}
                previousRejectionActionType={revokeRow?.previousDayFinalRejectionActionType}
                previousPenaltyAmount={revokeRow?.previousDayFinalPenaltyAmount}
                onSubmit={async (payload) => {
                    if (!revokeRow?._id) return;
                    await revokePenaltyMutation({
                        requestId: revokeRow._id,
                        revokeReason: payload.revokeReason,
                        attendanceAction: payload.attendanceAction,
                    });
                }}
            />
            <ManualEntryApproveModal
                open={approveModalOpen}
                close={() => {
                    setApproveModalOpen(false);
                    setApproveRow(null);
                }}
                editData={approveRow}
                companyTimezone={companyTimezone}
                t={t}
                lng={lng}
            />

            <ManualEntryRejectModal
                open={rejectModalOpen}
                close={() => {
                    setRejectModalOpen(false);
                    setRejectRow(null);
                }}
                editData={rejectRow}
                companyTimezone={companyTimezone}
                t={t}
            />
        </>
    );

    return (
        <TooltipProvider>
            {showWorkforceTabs ? (
                <div className="space-y-6">
                    <Tabs
                        value={workforceTab}
                        onValueChange={(value) => {
                            const next = value as ManualEntryWorkforceTab;
                            setWorkforceTab(next);
                            setCurrentPage(1);
                            syncWorkforceToUrl(router, searchParams, next);
                        }}
                        className="space-y-6"
                    >
                        <TabsList className="grid w-full max-w-[480px] grid-cols-2">
                            <TabsTrigger value="employee" className="gap-1.5 overflow-visible">
                                {t("attendance.tab_employees") || "Employees"}
                                <TabPendingBadge count={pendingEmployeeEntries} />
                            </TabsTrigger>
                            <TabsTrigger value="siteSupervisor">
                                {t("attendance.tab_site_supervisors") || "Site Supervisors"}
                            </TabsTrigger>
                        </TabsList>
                        {tableContent}
                    </Tabs>
                </div>
            ) : (
                tableContent
            )}
        </TooltipProvider>
    );
}
