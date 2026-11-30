"use client";
import { Button } from "@/components/ui/button";
import DatePickerRange from "@/components/ui/DatePicker";
import { Check, EyeIcon, Undo2, X } from "lucide-react";
import { useMemo, useState, useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import Loading from "../loader";
import Swal from "sweetalert2";
import { toast } from "react-toastify";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import { DATA_TABLE_TRUNCATABLE_CLASS } from "../tables/TableTruncatedCell";
import {
    EntityDetailLink,
    resolveCompanyIdForDetailLink,
    resolveEntityId,
} from "@/components/common/EntityDetailLink";
import { Badge } from "@/components/ui/badge";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { handleApiError } from "@/lib/validation";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    attendanceApprovalList,
    AttendanceApprovalPayload,
    revokeAttendanceApprovalPenalty,
} from "@/actions/attendanceApprovalAction";
import AttendanceApprovalApproveModal from "@/modals/AttendanceApprovalApproveModal";
import AttendanceApprovalRejectModal from "@/modals/AttendanceApprovalRejectModal";
import RevokePenaltyModal from "@/modals/RevokePenaltyModal";
import {
    AttendanceApprovalStatus,
    AttendanceApprovalType,
    AttendanceRejectionActionType,
    UserType,
} from "@/actions/clientCommon";
import { getAttendanceApprovalTypeLabel } from "@/helpers/attendanceApprovalTypeHelper";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { canAddAttendanceApprovals } from "@/helpers/attendanceManualApprovalHelper";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { ATTENDANCE_CHECK_IN_OUT_DATETIME_FORMAT, formatAttendanceCheckInOutDateTime, formatDateInTimezone } from "@/helpers/timezoneHelper";
import {
    canUserActOnApproval,
    getApprovalActorStatus,
    getAttendanceSiteActionTooltip,
    getAttendanceCompanyActionTooltip,
    isCompanyApprovalPending,
    isPayrollAttendanceReviewRow,
} from "@/helpers/attendanceApprovalStatusHelper";
import ApprovalActorStatusBadge from "@/components/common/approval/ApprovalActorStatusBadge";
import {
    parseWorkforceTab,
    syncWorkforceToUrl,
    withWorkforceQuery,
} from "@/helpers/workforceUrlHelper";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import {
    SIDEBAR_PENDING_COUNTS_QUERY_KEY,
    formatSidebarBadgeCount,
} from "@/hooks/useSidebarPendingCounts";

type ApprovalWorkforceTab = "employee" | "siteSupervisor";

const ATTENDANCE_APPROVAL_TAB_PENDING_COUNTS_QUERY_KEY =
    "attendance-approval-tabs-pending-counts";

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
const AttendanceApprovalList = ({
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
    /** Payroll Penalty Actions: report filtered review-row total for the tab badge. */
    onReviewCountChange?: (count: number) => void;
}) => {
    const searchParams = useSearchParams();
    const params = useParams() as { webUser?: string };
    const webUser = params?.webUser || "";
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [openModal, setOpenModal] = useState(false);
    const [openApproveModal, setOpenApproveModal] = useState(false);
    const [editData, setEditData] = useState<AttendanceApprovalPayload | null>(null);
    const [approveData, setApproveData] = useState<AttendanceApprovalPayload | null>(null);
    const [revokeData, setRevokeData] = useState<AttendanceApprovalPayload | null>(null);
    const queryClient = useQueryClient();
    const statusFromUrl = searchParams?.get("status")?.trim();
    const siteStatusFromUrl = searchParams?.get("siteStatus")?.trim();
    const companyStatusFromUrl = searchParams?.get("companyStatus")?.trim();
    const typeFromUrl = searchParams?.get("type")?.trim();
    const workforceFromUrl = searchParams?.get("workforce")?.trim();
    /** Payroll review: company pending + rejected day-final (revocable). */
    const revocableStatus = `${AttendanceApprovalStatus.PENDING},${AttendanceApprovalStatus.REJECTED}`;
    const [filterOption, setFilterOption] = useState(revocableOnly ? revocableStatus : "all");
    const [siteFilterOption, setSiteFilterOption] = useState("all");
    const [companyFilterOption, setCompanyFilterOption] = useState(
        revocableOnly ? revocableStatus : "all"
    );
    const [typeFilterOption, setTypeFilterOption] = useState("all");
    const urlFiltersApplied = useRef(false);
    const effectiveFilterOption = revocableOnly ? revocableStatus : filterOption;
    const effectiveCompanyFilterOption = revocableOnly ? revocableStatus : companyFilterOption;
    const [startDate, setStartDate] = useState<Date | null>(lockedDateRange?.from ?? null);
    const [endDate, setEndDate] = useState<Date | null>(lockedDateRange?.to ?? null);
    const effectiveStartDate = lockedDateRange?.from ?? startDate;
    const effectiveEndDate = lockedDateRange?.to ?? endDate;
    const router = useRouter();
    const { navigateTo } = useAppNavigation();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const companyTimezone = adminData?.attendanceTimezone ?? "";
    const companyId = resolveCompanyIdForDetailLink(adminData);
    const isCompanyView = [UserType.COMPANY, UserType.COMPANY_ROLE].includes(adminData?.userType);
    const showWorkforceTabs =
        !hideWorkforceTabs &&
        [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT].includes(
            adminData?.userType
        );
    const [workforceTab, setWorkforceTab] = useState<ApprovalWorkforceTab>(
        () => (parseWorkforceTab(workforceFromUrl) as ApprovalWorkforceTab | null) ?? "employee"
    );
    const assigneeUserTypeFilter = useMemo(() => {
        if (controlledAssigneeUserType != null && String(controlledAssigneeUserType).trim() !== "") {
            return String(controlledAssigneeUserType);
        }
        return workforceTab === "siteSupervisor"
            ? String(UserType.SITE_SUPERVISOR)
            : String(UserType.GUARD);
    }, [controlledAssigneeUserType, workforceTab]);
    const isSiteSupervisorTab =
        Number(assigneeUserTypeFilter) === UserType.SITE_SUPERVISOR;

    // Always land on page 1 when switching Employees ↔ Site Supervisors
    useEffect(() => {
        if (controlledAssigneeUserType != null) return;
        setCurrentPage(1);
    }, [workforceTab, controlledAssigneeUserType]);

    const pendingStatusValue = String(AttendanceApprovalStatus.PENDING);
    const { data: tabPendingCounts } = useQuery(
        useMemo(
            () => [
                ATTENDANCE_APPROVAL_TAB_PENDING_COUNTS_QUERY_KEY,
                adminData?._id,
                isCompanyView,
                revocableOnly,
            ],
            [adminData?._id, isCompanyView, revocableOnly]
        ),
        async () => {
            const pendingListParams = (assigneeUserType: string) =>
                isCompanyView
                    ? {
                          page: 1,
                          limit: 1,
                          status: pendingStatusValue,
                          assigneeUserType,
                      }
                    : {
                          page: 1,
                          limit: 1,
                          siteStatus: pendingStatusValue,
                          companyStatus: pendingStatusValue,
                          assigneeUserType,
                      };

            const [employeeRes, siteSupervisorRes] = await Promise.all([
                attendanceApprovalList(pendingListParams(String(UserType.GUARD))),
                attendanceApprovalList(pendingListParams(String(UserType.SITE_SUPERVISOR))),
            ]);

            return {
                employee:
                    !employeeRes || employeeRes?.status === 2
                        ? 0
                        : Number(employeeRes?.meta?.total ?? 0),
                siteSupervisor:
                    !siteSupervisorRes || siteSupervisorRes?.status === 2
                        ? 0
                        : Number(siteSupervisorRes?.meta?.total ?? 0),
            };
        },
        {
            enabled: showWorkforceTabs && !revocableOnly && Boolean(adminData?._id),
            refetchOnWindowFocus: false,
        }
    );

    const pendingEmployeeApprovals = Number(tabPendingCounts?.employee ?? 0);
    const pendingSiteSupervisorApprovals = Number(tabPendingCounts?.siteSupervisor ?? 0);

    const resolveSiteStatusFilter = () => {
        if (revocableOnly) return undefined;
        if (isCompanyView && siteFilterOption !== "all") return siteFilterOption;
        if (!isCompanyView && effectiveFilterOption !== "all") return effectiveFilterOption;
        return undefined;
    };

    const resolveCompanyStatusFilter = () => {
        if (revocableOnly) return revocableStatus;
        if (isCompanyView && effectiveFilterOption !== "all") return effectiveFilterOption;
        if (!isCompanyView && effectiveCompanyFilterOption !== "all") return effectiveCompanyFilterOption;
        return undefined;
    };

    useEffect(() => {
        if (revocableOnly || !adminData?.userType || urlFiltersApplied.current) return;
        if (
            !statusFromUrl &&
            !siteStatusFromUrl &&
            !companyStatusFromUrl &&
            !typeFromUrl &&
            !workforceFromUrl
        )
            return;

        urlFiltersApplied.current = true;

        const parsedWorkforce = parseWorkforceTab(workforceFromUrl) as ApprovalWorkforceTab | null;
        if (parsedWorkforce) {
            setWorkforceTab(parsedWorkforce);
        }
        if (typeFromUrl) setTypeFilterOption(typeFromUrl);

        if (isCompanyView) {
            if (siteStatusFromUrl) setSiteFilterOption(siteStatusFromUrl);
            if (companyStatusFromUrl || statusFromUrl) {
                setFilterOption(companyStatusFromUrl || statusFromUrl || "all");
            }
            return;
        }

        if (siteStatusFromUrl || statusFromUrl) {
            setFilterOption(siteStatusFromUrl || statusFromUrl || "all");
        }
        if (companyStatusFromUrl) {
            setCompanyFilterOption(companyStatusFromUrl);
        } else if (statusFromUrl && adminData.userType === UserType.SITE_MANAGEMENT) {
            setCompanyFilterOption(statusFromUrl);
        }
    }, [
        adminData?.userType,
        isCompanyView,
        statusFromUrl,
        siteStatusFromUrl,
        companyStatusFromUrl,
        typeFromUrl,
        workforceFromUrl,
        revocableOnly,
    ]);

    const handleSetStartDate = (date: Date | null) => {
        setStartDate(date);
        setCurrentPage(1);
    };

    const handleSetEndDate = (date: Date | null) => {
        setEndDate(date);
        setCurrentPage(1);
    };

    const { data: listData, isLoading: isListLoading, refetch } = useQuery(
        useMemo(
            () => [
                "attendance-approval-list",
                currentPage,
                limit,
                searchText,
                effectiveFilterOption,
                siteFilterOption,
                effectiveCompanyFilterOption,
                typeFilterOption,
                effectiveStartDate,
                effectiveEndDate,
                hasPenalty,
                revocableOnly,
                assigneeUserTypeFilter,
            ],
            [
                currentPage,
                limit,
                searchText,
                effectiveFilterOption,
                siteFilterOption,
                effectiveCompanyFilterOption,
                typeFilterOption,
                effectiveStartDate,
                effectiveEndDate,
                hasPenalty,
                revocableOnly,
                assigneeUserTypeFilter,
            ]
        ),
        async () => {
            const siteStatus = isSiteSupervisorTab ? undefined : resolveSiteStatusFilter();
            const companyStatus = resolveCompanyStatusFilter();
            const response = await attendanceApprovalList({
                // Payroll filters client-side; load a full month page then slice locally.
                page: revocableOnly ? 1 : currentPage,
                limit: revocableOnly ? 500 : limit,
                status: isCompanyView
                    ? companyStatus
                    : isSiteSupervisorTab
                      ? undefined
                      : siteStatus,
                siteStatus: isCompanyView && !isSiteSupervisorTab ? siteStatus : undefined,
                companyStatus: !isCompanyView ? companyStatus : undefined,
                type: typeFilterOption !== "all" ? typeFilterOption : undefined,
                assigneeUserType:
                    showWorkforceTabs || controlledAssigneeUserType != null
                        ? assigneeUserTypeFilter
                        : undefined,
                search: searchText.trim() || undefined,
                fromDate: effectiveStartDate
                    ? formatDateInTimezone(effectiveStartDate, companyTimezone, "YYYY-MM-DD")
                    : undefined,
                toDate: effectiveEndDate
                    ? formatDateInTimezone(effectiveEndDate, companyTimezone, "YYYY-MM-DD")
                    : undefined,
                // Payroll needs company-pending rows too; hasPenalty would exclude them.
                hasPenalty: revocableOnly ? undefined : hasPenalty,
            });

            if (response?.status == 2) {
                handleApiError(response);
                return { data: [], meta: { total: 0 } };
            }

            // Payroll: company pending + rejected rows that still have Revoke (day-final).
            if (revocableOnly && Array.isArray(response?.data)) {
                const filtered = (response.data as AttendanceApprovalPayload[]).filter(
                    isPayrollAttendanceReviewRow
                );
                const pendingCount = filtered.filter(isCompanyApprovalPending).length;
                const start = (currentPage - 1) * limit;
                const pageRows = filtered.slice(start, start + limit);
                return {
                    ...response,
                    data: pageRows,
                    meta: { ...response.meta, total: filtered.length },
                    pendingCount,
                };
            }

            return response;
        },
        {
            refetchOnWindowFocus: false,
            onSuccess: (data) => {
                if (data?.meta?.total === undefined) return;
                const nextTotal = Number(data.meta.total) || 0;
                // Badge: pending company actions only (list may still include revocable rejects).
                const badgeCount = revocableOnly
                    ? Number(
                          (data as { pendingCount?: number })?.pendingCount ??
                              (Array.isArray(data?.data) ? data.data : []).filter(
                                  isCompanyApprovalPending
                              ).length
                      ) || 0
                    : nextTotal;
                onReviewCountChange?.(badgeCount);
            },
        }
    );

    // Keep total on the active query (avoid stale Employees total on Site Supervisors)
    const total = Number(listData?.meta?.total ?? 0);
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

    const checkGuardStatus = (data: AttendanceApprovalPayload) => {
        const guard = data.guard;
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

    const handleRejectData = (data: AttendanceApprovalPayload) => {
        if (!checkGuardStatus(data)) return;
        setEditData(data);
        setOpenModal(true);
    };

    const handleViewData = (data: AttendanceApprovalPayload) => {
        navigateTo(
            withWorkforceQuery(
                `attendance-approval/details?id=${data?._id}`,
                showWorkforceTabs ? workforceTab : null
            )
        );
    };

    const handleModalClose = () => {
        setOpenModal(false);
        setEditData(null);
    };

    const canApprove = (row: AttendanceApprovalPayload) => {
        if (!canUserActOnApproval(row, adminData?.userType)) return false;
        return canAddAttendanceApprovals(adminData?.userType, permissions);
    };

    const canRevokePenalty =
        adminData?.userType === UserType.COMPANY ||
        (adminData?.userType === UserType.COMPANY_ROLE && permissions.includes("penalty_review"));

    const isRevocableRejectionAction = (actionType?: number | null) => {
        const action = Number(actionType);
        return (
            action === AttendanceRejectionActionType.PENALTY_DEDUCTION ||
            action === AttendanceRejectionActionType.HALF_DAY_LEAVE ||
            action === AttendanceRejectionActionType.FULL_DAY_ABSENT
        );
    };

    const getSiteRejectionActionLabel = (row: AttendanceApprovalPayload) => {
        if (!row.rejectionActionType) return null;
        if (row.rejectionActionType === AttendanceRejectionActionType.FULL_DAY_ABSENT) {
            return t("attendance.approval_reject_full_day_absent");
        }
        if (row.rejectionActionType === AttendanceRejectionActionType.HALF_DAY_LEAVE) {
            return t("attendance.approval_reject_half_day_leave");
        }
        if (row.rejectionActionType === AttendanceRejectionActionType.PENALTY_DEDUCTION) {
            return row.penaltyAmount
                ? `${t("attendance.approval_reject_penalty_deduction")} (KWD ${row.penaltyAmount})`
                : t("attendance.approval_reject_penalty_deduction");
        }
        return null;
    };

    /** Active day-final stamp vs older rejection replaced by a newer final action. */
    const getDayFinalOwnership = (
        row: AttendanceApprovalPayload
    ): "current" | "replaced" | "revoked" | null => {
        const { companyStatus } = getApprovalActorStatus(row);
        // Site rejection while company is still pending is a proposal, not a company-final action.
        if (companyStatus === AttendanceApprovalStatus.PENDING) return null;
        if (row.isDayFinalAttendanceAction) return "current";
        if (companyStatus !== AttendanceApprovalStatus.REJECTED) return null;
        if (!isRevocableRejectionAction(row.rejectionActionType)) return null;
        if (row.penaltyRevoked) return "revoked";
        return "replaced";
    };

    const canRevokeRow = (row: AttendanceApprovalPayload) => {
        if (!canRevokePenalty || row.penaltyRevoked) return false;
        // Only the request that owns the day's current final action can be revoked
        if (!row.isDayFinalAttendanceAction) return false;
        const { companyStatus } = getApprovalActorStatus(row);
        if (companyStatus !== AttendanceApprovalStatus.REJECTED) return false;
        return isRevocableRejectionAction(row.rejectionActionType);
    };

    const { mutateAsync: revokePenaltyMutation } = useMutation(
        async (payload: {
            approvalRequestId: string;
            revokeReason?: string;
            attendanceAction?: "approve" | "keep_previous";
        }) => revokeAttendanceApprovalPenalty(payload),
        {
            onSuccess: (data) => {
                if (data?.status === 2) {
                    toast.error((data as any)?.error?.error || t("common.failed"));
                    return;
                }
                toast.success(data?.message || t("penalty.revoke_success") || "Penalty revoked");
                setRevokeData(null);
                queryClient.invalidateQueries(["attendance-approval-list"]);
                queryClient.invalidateQueries(["attendance-list"]);
                queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
                queryClient.invalidateQueries(["todayAttendanceSummary"]);
                queryClient.invalidateQueries([ATTENDANCE_APPROVAL_TAB_PENDING_COUNTS_QUERY_KEY]);
                refetch();
            },
            onError: (error: any) => {
                toast.error(error?.message || t("common.failed"));
            },
        }
    );

    const handleApprove = (data: AttendanceApprovalPayload) => {
        if (!checkGuardStatus(data)) return;
        setApproveData(data);
        setOpenApproveModal(true);
    };

    const handleApproveModalClose = () => {
        setOpenApproveModal(false);
        setApproveData(null);
    };

    const getTypeLabel = (type: number) => getAttendanceApprovalTypeLabel(t, type);

    const formatDateTime = (value?: string) => formatAttendanceCheckInOutDateTime(value, companyTimezone);

    const renderStatusFilterSelect = (
        value: string,
        onChange: (next: string) => void,
        placeholderKey: string,
        triggerClassName = "input-class text-muted h-10 w-[160px] shrink-0",
        options?: { isSiteStatus?: boolean; companyVisibleOnly?: boolean }
    ) => (
        <Select
            value={value === "all" ? "" : value}
            onValueChange={(next) => {
                onChange(next || "all");
                setCurrentPage(1);
            }}
        >
            <SelectTrigger className={triggerClassName}>
                <SelectValue placeholder={t(placeholderKey)} />
            </SelectTrigger>
            <SelectContent>
                <SelectGroup>
                    <SelectItem value="all">{t("common.all")}</SelectItem>
                    {!options?.companyVisibleOnly && (
                        <SelectItem value="1">{t("leave.pending")}</SelectItem>
                    )}
                    <SelectItem value="2">{t("leave.approved")}</SelectItem>
                    <SelectItem value="3">{t("leave.rejected")}</SelectItem>
                    {options?.isSiteStatus && (
                        <SelectItem value="4">{t("leave.escalated") || "Escalated"}</SelectItem>
                    )}
                </SelectGroup>
            </SelectContent>
        </Select>
    );

    const renderTypeFilterSelect = () => (
        <Select
            value={typeFilterOption === "all" ? "" : typeFilterOption}
            onValueChange={(next) => {
                setTypeFilterOption(next || "all");
                setCurrentPage(1);
            }}
        >
            <SelectTrigger className="input-class text-muted h-10 w-[160px] shrink-0">
                <SelectValue placeholder={t("attendance.approval_filter_request_type")} />
            </SelectTrigger>
            <SelectContent>
                <SelectGroup>
                    <SelectItem value="all">{t("common.all")}</SelectItem>
                    <SelectItem value={String(AttendanceApprovalType.LATE_CHECK_IN)}>
                        {t("attendance.approval_type_late_checkin")}
                    </SelectItem>
                    <SelectItem value={String(AttendanceApprovalType.EARLY_CHECK_OUT)}>
                        {t("attendance.approval_type_early_checkout")}
                    </SelectItem>
                </SelectGroup>
            </SelectContent>
        </Select>
    );

    const columns: ColumnDef<AttendanceApprovalPayload>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        {
            accessorKey: "guard.name",
            header: isSiteSupervisorTab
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
        {
            accessorKey: "type",
            header: t("attendance.approval_type"),
            cell: ({ row }) => (
                <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <span>{getTypeLabel(row.original.type)}</span>
                    </div>
                    {row.original.isRepeatCheckIn && (
                        <Badge variant="lightWarning" className="text-xs">
                            {t("attendance.approval_again_checkin")}
                        </Badge>
                    )}
                    {row.original.isRepeatCheckOut && (
                        <Badge variant="lightWarning" className="text-xs">
                            {t("attendance.approval_again_checkout")}
                        </Badge>
                    )}
                </div>
            ),
        },
        {
            accessorKey: "scheduledTime",
            header: t("attendance.approval_scheduled_time"),
            cell: ({ getValue }) => formatDateTime(getValue() as string),
        },
        {
            accessorKey: "actualTime",
            header: t("attendance.approval_actual_time"),
            cell: ({ getValue }) => formatDateTime(getValue() as string),
        },
        // {
        //     accessorKey: "minutesDeviation",
        //     header: t("attendance.approval_deviation"),
        //     cell: ({ row, getValue }) => (
        //         <div className="space-y-1">
        //             <div>{`${getValue() ?? 0} ${t("attendance.approval_minutes")}`}</div>
        //             {row.original.isRepeatCheckIn && (
        //                 <Badge variant="lightWarning" className="text-xs">
        //                     {t("attendance.approval_again_checkin")}
        //                 </Badge>
        //             )}
        //             {row.original.isRepeatCheckOut && (
        //                 <Badge variant="lightWarning" className="text-xs">
        //                     {t("attendance.approval_again_checkout")}
        //                 </Badge>
        //             )}
        //         </div>
        //     ),
        // },
        ...(isSiteSupervisorTab
            ? []
            : [
                  {
                      accessorKey: "siteStatus",
                      header: t("attendance.approval_site_status"),
                      cell: ({ row }: { row: { original: AttendanceApprovalPayload } }) => {
                          const { siteStatus, companyStatus } = getApprovalActorStatus(row.original);
                          const siteActionLabel =
                              siteStatus === AttendanceApprovalStatus.REJECTED &&
                              companyStatus === AttendanceApprovalStatus.PENDING
                                  ? getSiteRejectionActionLabel(row.original)
                                  : null;

                          return (
                              <div className="space-y-1">
                                  <ApprovalActorStatusBadge
                                      status={siteStatus}
                                      tooltip={getAttendanceSiteActionTooltip(row.original, t)}
                                      t={t}
                                  />
                                  {siteActionLabel && (
                                      <p className="text-xs text-muted-foreground break-words">
                                          {siteActionLabel}
                                      </p>
                                  )}
                              </div>
                          );
                      },
                  } as ColumnDef<AttendanceApprovalPayload>,
              ]),
        {
            accessorKey: "companyStatus",
            header: t("attendance.approval_company_status"),
            cell: ({ row }) => {
                const { companyStatus } = getApprovalActorStatus(row.original);
                const companyActionLabel =
                    companyStatus === AttendanceApprovalStatus.REJECTED
                        ? getSiteRejectionActionLabel(row.original)
                        : null;
                const dayFinalOwnership = getDayFinalOwnership(row.original);

                return (
                    <div className="space-y-1">
                        <ApprovalActorStatusBadge
                            status={companyStatus}
                            tooltip={getAttendanceCompanyActionTooltip(row.original, t)}
                            t={t}
                        />
                        {companyActionLabel && (
                            <p className="text-xs text-muted-foreground break-words">
                                {companyActionLabel}
                            </p>
                        )}
                        {dayFinalOwnership === "current" && (
                            <Badge
                                variant="lightSuccess"
                                size="sm"
                                className="whitespace-nowrap dark:text-green-400"
                            >
                                {t("attendance.approval_current_final_action")}
                            </Badge>
                        )}
                        {dayFinalOwnership === "replaced" && (
                            <Badge
                                variant="lightGray"
                                size="sm"
                                className="whitespace-nowrap"
                            >
                                {t("attendance.approval_replaced_by_newer")}
                            </Badge>
                        )}
                        {dayFinalOwnership === "revoked" && (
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
            accessorKey: "createdAt",
            header: t("attendance.approval_created_at"),
            cell: ({ getValue }) => formatDateTime(getValue() as string),
        },
    ];

    const canViewList = [UserType.COMPANY, UserType.SITE_MANAGEMENT, UserType.COMPANY_ROLE].includes(adminData?.userType);

    if (canViewList) {
        columns.push({
            id: "actions",
            header: t("general_module.action"),
            cell: ({ row }) => (
                <TooltipProvider>
                    <div className="flex items-center gap-2">
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button size="icon-sm" variant="lightPrimary" onClick={() => handleViewData(row.original)}>
                                    <EyeIcon size={20} />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                                <p>{t("general_module.view")}</p>
                            </TooltipContent>
                        </Tooltip>

                        {canApprove(row.original) && (
                            <>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightSuccess"
                                            onClick={() => handleApprove(row.original)}
                                        >
                                            <Check size={20} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("general_module.approved")}</p>
                                    </TooltipContent>
                                </Tooltip>

                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightDanger"
                                            onClick={() => handleRejectData(row.original)}
                                        >
                                            <X size={20} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("general_module.rejected")}</p>
                                    </TooltipContent>
                                </Tooltip>
                            </>
                        )}

                        {canRevokeRow(row.original) && (
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        size="icon-sm"
                                        variant="lightDanger"
                                        onClick={() => setRevokeData(row.original)}
                                    >
                                        <Undo2 size={20} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>{t("attendance.approval_revoke_current_final")}</p>
                                </TooltipContent>
                            </Tooltip>
                        )}
                    </div>
                </TooltipProvider>
            ),
        });
    }

    const tableContent = (
        <>
            <DataTable
                columns={columns}
                data={listData?.data || []}
                tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
                searchKey="guard.name"
                searchPlaceholder={t("general_module.search")}
                onSearch={handleSearch}
                inlineHeaderFilters
                totalCount={total}
                currentPage={currentPage}
                limit={limit}
                totalPages={totalPages}
                onPageChange={handlePageChange}
                handleLimitChange={handleLimitChange}
                showCheckbox={false}
                showPagination={true}
                isLoading={isListLoading}
                loadingComponent={<Loading />}
                headerDatePicker={
                    lockedDateRange ? undefined : (
                        <DatePickerRange
                            className="!px-0 w-full"
                            noMaxDate={true}
                            startDate={startDate}
                            endDate={endDate}
                            setStartDate={handleSetStartDate}
                            setEndDate={handleSetEndDate}
                            timezone={companyTimezone}
                        />
                    )
                }
                headerFilters={
                    revocableOnly ? (
                        renderTypeFilterSelect()
                    ) : isCompanyView ? (
                        <>
                            {renderTypeFilterSelect()}
                            {!isSiteSupervisorTab &&
                                renderStatusFilterSelect(
                                    siteFilterOption,
                                    setSiteFilterOption,
                                    "attendance.approval_filter_site_status",
                                    "input-class text-muted h-10 w-[220px] shrink-0",
                                    { isSiteStatus: true, companyVisibleOnly: true }
                                )}
                            {renderStatusFilterSelect(
                                filterOption,
                                setFilterOption,
                                "attendance.approval_filter_company_status"
                            )}
                        </>
                    ) : (
                        <>
                            {renderTypeFilterSelect()}
                            {!isSiteSupervisorTab &&
                                renderStatusFilterSelect(
                                    filterOption,
                                    setFilterOption,
                                    "attendance.approval_filter_site_status",
                                    "input-class text-muted h-10 w-[220px] shrink-0",
                                    { isSiteStatus: true }
                                )}
                            {renderStatusFilterSelect(
                                companyFilterOption,
                                setCompanyFilterOption,
                                "attendance.approval_filter_company_status"
                            )}
                        </>
                    )
                }
            />
            {openApproveModal && (
                <AttendanceApprovalApproveModal
                    open={openApproveModal}
                    close={handleApproveModalClose}
                    editData={approveData}
                    companyTimezone={companyTimezone}
                    t={t}
                />
            )}
            {openModal && (
                <AttendanceApprovalRejectModal
                    open={openModal}
                    close={handleModalClose}
                    editData={editData}
                    companyTimezone={companyTimezone}
                    t={t}
                />
            )}
            <RevokePenaltyModal
                open={Boolean(revokeData)}
                close={() => setRevokeData(null)}
                t={t}
                isDayFinalAttendanceAction={Boolean(revokeData?.isDayFinalAttendanceAction)}
                previousActionExists={Boolean(revokeData?.hasPreviousDayFinalAction)}
                previousActionLabel={revokeData?.previousDayFinalActionLabel}
                previousRejectionActionType={revokeData?.previousDayFinalRejectionActionType}
                previousPenaltyAmount={revokeData?.previousDayFinalPenaltyAmount}
                onSubmit={async (payload) => {
                    if (!revokeData?._id) return;
                    await revokePenaltyMutation({
                        approvalRequestId: revokeData._id,
                        revokeReason: payload.revokeReason,
                        attendanceAction: payload.attendanceAction,
                    });
                }}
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
                            const next = value as ApprovalWorkforceTab;
                            setWorkforceTab(next);
                            setCurrentPage(1);
                            // Status filters are per workforce tab — do not carry over.
                            if (!revocableOnly) {
                                setFilterOption("all");
                                setSiteFilterOption("all");
                                setCompanyFilterOption("all");
                            } else {
                                setSiteFilterOption("all");
                            }
                            syncWorkforceToUrl(router, searchParams, next);
                        }}
                        className="space-y-6"
                    >
                        <TabsList className="grid h-auto min-h-10 w-full max-w-[520px] grid-cols-2 overflow-visible">
                            <TabsTrigger value="employee" className="gap-1.5 overflow-visible">
                                <span className="truncate">
                                    {t("attendance.tab_employees") || "Employees"}
                                </span>
                                <TabPendingBadge count={pendingEmployeeApprovals} />
                            </TabsTrigger>
                            <TabsTrigger value="siteSupervisor" className="gap-1.5 overflow-visible">
                                <span className="truncate">
                                    {t("attendance.tab_site_supervisors") || "Site Supervisors"}
                                </span>
                                <TabPendingBadge count={pendingSiteSupervisorApprovals} />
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
};

export default AttendanceApprovalList;
