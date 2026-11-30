"use client";
import { Button } from "@/components/ui/button";
import { Check, CircleX, Download, Edit, EyeIcon, X } from "lucide-react";
import { useMemo, useState, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "react-query";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import Swal from "sweetalert2";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { useRouter, useSearchParams, useParams } from "next/navigation";
import { handleApiError } from "@/lib/validation";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import LeaveRejectModal from "@/modals/LeaveRejectModal";
import DatePickerRange from "@/components/ui/DatePicker";
import { approveRejectLeave, cancelLeave, exportLeaveListApi, leaveList, LeavePayload, siteLeaveList } from "@/actions/leaveAction";
import ApplyLeaveModal from "@/modals/ApplyLeaveModal";
import { AttendanceApprovalStatus, ExportFormat, UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { convertToEnglishNumerals, formatTableRowIndex } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { sitesList } from "@/actions/siteAction";
import {
    canCompanyActOnLeave,
    canSiteActOnLeave,
    canUserActOnLeave,
    getLeaveDisplayLabel,
    canCancelLeave,
    canEditLeave,
} from "@/helpers/leaveApprovalStatusHelper";
import LeaveActorStatusBadge from "@/components/common/leave/LeaveActorStatusBadge";
import {
    getLeaveDurationSummary,
} from "@/helpers/leaveDurationHelper";
import {
    SIDEBAR_PENDING_COUNTS_QUERY_KEY,
    formatSidebarBadgeCount,
} from "@/hooks/useSidebarPendingCounts";
import moment from "moment";
import { toast } from "react-toastify";
import {
    parseWorkforceTab,
    syncWorkforceToUrl,
    withWorkforceQuery,
} from "@/helpers/workforceUrlHelper";

type LeaveWorkforceTab = "employee" | "siteSupervisor";

const LEAVE_TAB_PENDING_COUNTS_QUERY_KEY = "leave-tabs-pending-counts";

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

const SITE_FILTER_FETCH_LIMIT = 5000;

const DETAIL_LINK_CLASS =
    "block w-full min-w-0 truncate text-sm text-foreground no-underline hover:underline hover:text-foreground visited:text-foreground visited:no-underline active:text-foreground active:no-underline focus:text-foreground focus:no-underline focus-visible:outline-none";

const resolveLeaveRowSiteId = (row: LeavePayload): string => {
    const raw = row.siteId;
    if (!raw) return "";
    if (typeof raw === "object" && raw._id) return String(raw._id);
    return String(raw);
};

const filterLeavesBySiteId = (rows: LeavePayload[], siteId: string) => {
    const target = String(siteId);
    return rows.filter((row) => resolveLeaveRowSiteId(row) === target);
};

const paginateLeaveRows = (rows: LeavePayload[], page: number, pageLimit: number) => {
    const start = (page - 1) * pageLimit;
    return rows.slice(start, start + pageLimit);
};

const LeaveListPage = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const searchParams = useSearchParams();
    const params = useParams() as { webUser?: string };
    const webUser = params?.webUser || "";
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [openModal, setOpenModal] = useState(false);
    const [openLeaveModal, setOpenLeaveModal] = useState(false);
    const [editData, setEditData] = useState<LeavePayload | null>(null);
    const statusFromUrl = searchParams?.get("status")?.trim();
    const siteStatusFromUrl = searchParams?.get("siteStatus")?.trim();
    const companyStatusFromUrl = searchParams?.get("companyStatus")?.trim();
    const workforceFromUrl = searchParams?.get("workforce")?.trim();
    const [filterOption, setFilterOption] = useState("all");
    const [siteFilterOption, setSiteFilterOption] = useState("all");
    const [companyFilterOption, setCompanyFilterOption] = useState("all");
    const urlFiltersApplied = useRef(false);
    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);
    const router = useRouter();
    const [editLeaveData, setEditLeaveData] = useState<LeavePayload | null>(null);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const companyId =
        (adminData as { companyId?: string } | null)?.companyId ||
        (adminData?.userType === UserType.COMPANY ? adminData?._id : undefined);
    const [filterLeave, setFilterLeave] = useState("");
    const [filterLeaveSite, setFilterLeaveSite] = useState("");
    const [siteFilterId, setSiteFilterId] = useState<string>("");
    const [isDownloadingExcel, setIsDownloadingExcel] = useState(false);
    const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
    const companyTimezone = adminData?.attendanceTimezone ?? "";
    const isCompanyView = [UserType.COMPANY, UserType.COMPANY_ROLE].includes(adminData?.userType);
    const showWorkforceTabs = [
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.SITE_MANAGEMENT,
    ].includes(adminData?.userType);
    const [workforceTab, setWorkforceTab] = useState<LeaveWorkforceTab>(
        () => (parseWorkforceTab(workforceFromUrl) as LeaveWorkforceTab | null) ?? "employee"
    );
    const assigneeUserTypeFilter = useMemo(
        () =>
            workforceTab === "siteSupervisor"
                ? String(UserType.SITE_SUPERVISOR)
                : String(UserType.GUARD),
        [workforceTab]
    );
    const isSiteSupervisorTab = workforceTab === "siteSupervisor";

    // Always land on page 1 when switching Employees ↔ Site Supervisors
    useEffect(() => {
        setCurrentPage(1);
    }, [workforceTab]);
    const canFilterBySite =
        adminData?.userType !== UserType.SITE_MANAGEMENT &&
        adminData?.userType !== UserType.SITE_SUPERVISOR &&
        (adminData?.userType !== UserType.COMPANY_ROLE ||
            permissions.includes("site_list") ||
            permissions.includes("site_supervisor_list"));
    const queryClient = useQueryClient();
    const isSiteLeaveViewer =
        adminData?.userType === UserType.SITE_MANAGEMENT ||
        adminData?.userType === UserType.SITE_SUPERVISOR;
    const showLeavePendingCounts = adminData?.userType !== UserType.SITE_MANAGEMENT;
    const pendingStatusValue = String(AttendanceApprovalStatus.PENDING);

    const { data: tabPendingCounts } = useQuery(
        useMemo(
            () => [
                LEAVE_TAB_PENDING_COUNTS_QUERY_KEY,
                adminData?._id,
                isCompanyView,
                isSiteLeaveViewer,
            ],
            [adminData?._id, isCompanyView, isSiteLeaveViewer]
        ),
        async () => {
            const pendingListParams = (assigneeUserType: string) =>
                isCompanyView
                    ? {
                          page: 1,
                          limit: 1,
                          companyStatus: pendingStatusValue,
                          assigneeUserType,
                          isAll: true,
                      }
                    : {
                          page: 1,
                          limit: 1,
                          siteStatus: pendingStatusValue,
                          assigneeUserType,
                      };

            const fetchPending = (assigneeUserType: string) =>
                isSiteLeaveViewer
                    ? siteLeaveList(pendingListParams(assigneeUserType))
                    : leaveList(pendingListParams(assigneeUserType));

            const [employeeRes, siteSupervisorRes] = await Promise.all([
                fetchPending(String(UserType.GUARD)),
                fetchPending(String(UserType.SITE_SUPERVISOR)),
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
            enabled:
                showWorkforceTabs && showLeavePendingCounts && Boolean(adminData?._id),
            refetchOnWindowFocus: false,
        }
    );

    const pendingEmployeeLeaves = Number(tabPendingCounts?.employee ?? 0);
    const pendingSiteSupervisorLeaves = Number(tabPendingCounts?.siteSupervisor ?? 0);

    const invalidateLeaveSidebarCounts = () => {
        queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
        queryClient.invalidateQueries([LEAVE_TAB_PENDING_COUNTS_QUERY_KEY]);
        queryClient.invalidateQueries(["todayAttendanceSummary"]);
    };

    const { data: siteManagementData } = useQuery(
        useMemo(() => ["leaveSiteManagementList"], []),
        async () => {
            const response = await sitesList({ isActive: "1", isPermission: true });
            if (response?.status == 2) {
                handleApiError(response);
                return [];
            }
            return Array.isArray(response?.data) ? response.data : [];
        },
        {
            enabled: canFilterBySite,
            refetchOnWindowFocus: false,
        }
    );

    const resolveSiteStatusFilter = () => {
        if (isSiteSupervisorTab) return undefined;
        if (isCompanyView && siteFilterOption !== "all") return siteFilterOption;
        if (!isCompanyView && filterOption !== "all") return filterOption;
        return undefined;
    };

    const resolveCompanyStatusFilter = () => {
        if (isCompanyView && filterOption !== "all") return filterOption;
        if (!isCompanyView && companyFilterOption !== "all") return companyFilterOption;
        return undefined;
    };

    useEffect(() => {
        if (!adminData?.userType || urlFiltersApplied.current) return;
        if (!statusFromUrl && !siteStatusFromUrl && !companyStatusFromUrl && !workforceFromUrl)
            return;

        urlFiltersApplied.current = true;

        const parsedWorkforce = parseWorkforceTab(workforceFromUrl) as LeaveWorkforceTab | null;
        if (parsedWorkforce) {
            setWorkforceTab(parsedWorkforce);
        }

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
        workforceFromUrl,
    ]);

    const handleSetStartDate = (date: Date | null) => setStartDate(date);
    const handleSetEndDate = (date: Date | null) => setEndDate(date);

    const handleExport = async (exportType: ExportFormat) => {
        const isExcel = exportType === ExportFormat.EXCEL;
        try {
            isExcel ? setIsDownloadingExcel(true) : setIsDownloadingPdf(true);
            const response = await exportLeaveListApi(
                {
                    search: searchText,
                    siteStatus: resolveSiteStatusFilter(),
                    companyStatus: resolveCompanyStatusFilter(),
                    startDate: startDate
                        ? formatDateInTimezone(startDate, companyTimezone, "YYYY-MM-DD")
                        : undefined,
                    endDate: endDate
                        ? formatDateInTimezone(endDate, companyTimezone, "YYYY-MM-DD")
                        : undefined,
                    leaveType:
                        adminData?.userType === UserType.SITE_MANAGEMENT
                            ? filterLeaveSite
                            : filterLeave,
                    siteId:
                        adminData?.userType === UserType.SITE_MANAGEMENT
                            ? undefined
                            : siteFilterId || undefined,
                    assigneeUserType: showWorkforceTabs ? assigneeUserTypeFilter : undefined,
                    isAll: true,
                },
                exportType
            );
            if (!response || response.error) {
                toast.error(
                    isExcel
                        ? t("common.download_excel_error") || "Error downloading Excel"
                        : t("common.download_pdf_error") || "Error downloading PDF"
                );
                return;
            }

            const extension = isExcel ? "xlsx" : "pdf";
            const mimeType = isExcel
                ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                : "application/pdf";
            const blob = new Blob([new Uint8Array(response)], { type: mimeType });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `leave-list-report-${moment().format("YYYYMMDDHHmmss")}.${extension}`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
            toast.success(t("common.download_success") || "Report downloaded successfully");
        } catch (error) {
            console.error(error);
            toast.error(
                isExcel
                    ? t("common.download_excel_error") || "Error downloading Excel"
                    : t("common.download_pdf_error") || "Error downloading PDF"
            );
        } finally {
            isExcel ? setIsDownloadingExcel(false) : setIsDownloadingPdf(false);
        }
    };

    // Fixed regular leave list query
    const {
        data: listData,
        isFetching,
        refetch,
    } = useQuery(
        useMemo(
            () => [
                "leave-list",
                currentPage,
                limit,
                searchText,
                filterOption,
                siteFilterOption,
                companyFilterOption,
                startDate,
                endDate,
                filterLeave,
                siteFilterId,
                assigneeUserTypeFilter,
            ],
            [
                currentPage,
                limit,
                searchText,
                filterOption,
                siteFilterOption,
                companyFilterOption,
                startDate,
                endDate,
                filterLeave,
                siteFilterId,
                assigneeUserTypeFilter,
            ]
        ),
        async () => {
            const listParams = {
                search: searchText,
                siteStatus: resolveSiteStatusFilter(),
                companyStatus: resolveCompanyStatusFilter(),
                startDate: startDate ? formatDateInTimezone(startDate, companyTimezone, "YYYY-MM-DD") : undefined,
                endDate: endDate ? formatDateInTimezone(endDate, companyTimezone, "YYYY-MM-DD") : undefined,
                leaveType: filterLeave,
                isPermission: true,
                isAll: true,
                assigneeUserType: showWorkforceTabs ? assigneeUserTypeFilter : undefined,
            };

            if (!siteFilterId) {
                const response = await leaveList({
                    ...listParams,
                    page: currentPage,
                    limit,
                });

                if (response?.status == 2) {
                    handleApiError(response);
                    return [];
                }

                return response;
            }

            const response = await leaveList({
                ...listParams,
                page: currentPage,
                limit,
                siteId: siteFilterId,
            });

            if (response?.status == 2) {
                handleApiError(response);
                return [];
            }

            const serverTotal = response?.meta?.total ?? 0;
            const serverRows = response?.data ?? [];
            if (serverTotal > 0 || serverRows.length > 0) {
                return response;
            }

            const fallbackResponse = await leaveList({
                ...listParams,
                page: 1,
                limit: SITE_FILTER_FETCH_LIMIT,
            });

            if (fallbackResponse?.status == 2) {
                handleApiError(fallbackResponse);
                return [];
            }

            const filteredRows = filterLeavesBySiteId(fallbackResponse?.data ?? [], siteFilterId);

            return {
                ...fallbackResponse,
                data: paginateLeaveRows(filteredRows, currentPage, limit),
                meta: {
                    ...fallbackResponse?.meta,
                    total: filteredRows.length,
                },
            };
        },
        {
            enabled:
                adminData?.userType !== UserType.SITE_MANAGEMENT &&
                adminData?.userType !== UserType.SITE_SUPERVISOR,
            refetchOnWindowFocus: false,
        }
    );

    // Fixed site leave list query
    const { data: listSiteData, isFetching: isFetchingSiteData, refetch: refetchSiteList } = useQuery(
        useMemo(
            () => [
                "site-leave-list",
                currentPage,
                limit,
                searchText,
                filterOption,
                siteFilterOption,
                companyFilterOption,
                endDate,
                filterLeaveSite,
                assigneeUserTypeFilter,
            ],
            [
                currentPage,
                limit,
                searchText,
                filterOption,
                siteFilterOption,
                companyFilterOption,
                endDate,
                filterLeaveSite,
                assigneeUserTypeFilter,
            ]
        ),
        async () => {
            const response = await siteLeaveList({
                search: searchText,
                page: currentPage,
                limit: limit,
                siteStatus: resolveSiteStatusFilter(),
                companyStatus: resolveCompanyStatusFilter(),
                startDate: startDate ? formatDateInTimezone(startDate, companyTimezone, "YYYY-MM-DD") : undefined,
                endDate: endDate ? formatDateInTimezone(endDate, companyTimezone, "YYYY-MM-DD") : undefined,
                leaveType: filterLeaveSite,
                assigneeUserType: showWorkforceTabs ? assigneeUserTypeFilter : undefined,
            });

            if (response?.status == 2) {
                handleApiError(response);
                return []; // Return empty array on error
            }

            return response; // Return the full response
        },
        {
            enabled:
                adminData?.userType === UserType.SITE_MANAGEMENT ||
                adminData?.userType === UserType.SITE_SUPERVISOR,
            refetchOnWindowFocus: false,
        }
    );

    // Handle search input
    const handleSearch = (value: string) => {
        setSearchText(value);
        setCurrentPage(1); // Reset to first page when searching
    };

    // Handle page change
    const handlePageChange = (page: number) => {
        setCurrentPage(page);
    };

    // Handle rows per page change
    const handleLimitChange = (newLimit: number) => {
        setLimit(newLimit);
        setCurrentPage(1); // Reset to first page when changing limit
    };

    const checkGuardStatus = (data: LeavePayload) => {
        const guard =
            adminData?.userType === UserType.SITE_MANAGEMENT ||
            adminData?.userType === UserType.SITE_SUPERVISOR
                ? (data as any).user
                : data.userId;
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

    const handleRejectData = (data: LeavePayload) => {
        if (!checkGuardStatus(data)) return;
        setEditData(data);
        setOpenModal(true);
    };
    const handleViewData = (data: LeavePayload) => {
        router.push(
            withWorkforceQuery(
                `leave/details?id=${data?._id}`,
                showWorkforceTabs ? workforceTab : null
            )
        );
    };
    // Handle modal close
    const handleModalClose = () => {
        setOpenModal(false);
        setEditData(null);
    };

    const handleLeaveApplyData = (data: LeavePayload) => {
        setEditLeaveData(data);
        setOpenLeaveModal(true);
    };

    const handleLeaveApplyModalClose = () => {
        setOpenLeaveModal(false);
        setEditLeaveData(null);
    };

    const renderStatusFilterSelect = (
        value: string,
        onChange: (next: string) => void,
        placeholderKey: string,
        options?: { isSiteStatus?: boolean; companyVisibleOnly?: boolean }
    ) => (
        <Select
            value={value === "all" ? "" : value}
            onValueChange={(next) => {
                onChange(next || "all");
                setCurrentPage(1);
            }}
        >
            <SelectTrigger className="input-class text-muted h-10 w-[210px] shrink-0" title={t(placeholderKey)}>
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
                    {/* 99 = actor-status cancelled sentinel (ESCALATED uses 4) */}
                    <SelectItem value="99">{t("leave.cancelled")}</SelectItem>
                </SelectGroup>
            </SelectContent>
        </Select>
    );

    // approve leave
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
            if (adminData?.userType === UserType.SITE_MANAGEMENT) {
                refetchSiteList();
            } else {
                refetch();
            }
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
            if (adminData?.userType === UserType.SITE_MANAGEMENT) {
                refetchSiteList();
            } else {
                refetch();
            }
        }
    };

    const canCancelLeaveRow = (row: LeavePayload) =>
        canCancelLeave(
            row,
            adminData?.userType,
            permissions,
            companyTimezone,
            adminData?._id
        );

    const buildSubjectHref = (
        employeeId: string | undefined,
        subjectUserType?: number
    ): string | null => {
        if (!employeeId || !webUser) return null;
        const companyQuery = companyId ? `&companyId=${companyId}` : "";
        const isSiteSupervisorSubject = Number(subjectUserType) === UserType.SITE_SUPERVISOR;
        const path = isSiteSupervisorSubject ? "site-supervisor/view" : "guard/view";
        return `/${lng}/${webUser}/${path}?id=${employeeId}${companyQuery}`;
    };

    const userNameColumn: ColumnDef<LeavePayload> =
        adminData?.userType !== UserType.SITE_MANAGEMENT
            ? {
                accessorKey: "userId.name",
                header: t("leave.user_name"),
                cell: ({ row }) => {
                    const name = row.original.userId?.name;
                    const employeeId = row.original.userId?._id;
                    const href = buildSubjectHref(employeeId, row.original.userId?.userType);
                    if (!href || !name) {
                        return <TableTruncatedCell value={name} />;
                    }
                    return (
                        <a
                            href={href}
                            data-table-truncate="true"
                            className={DETAIL_LINK_CLASS}
                            title={name}
                        >
                            {name}
                        </a>
                    );
                },
            }
            : {
                accessorKey: "user.name",
                header: t("leave.user_name"),
                cell: ({ row }) => {
                    const user = (
                        row.original as LeavePayload & {
                            user?: { _id?: string; name?: string; userType?: number };
                        }
                    ).user;
                    const name = user?.name;
                    const employeeId = user?._id;
                    const href = buildSubjectHref(employeeId, user?.userType);
                    if (!href || !name) {
                        return <TableTruncatedCell value={name} />;
                    }
                    return (
                        <a
                            href={href}
                            data-table-truncate="true"
                            className={DETAIL_LINK_CLASS}
                            title={name}
                        >
                            {name}
                        </a>
                    );
                },
            };

    const columns: ColumnDef<LeavePayload>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        userNameColumn,
        {
            accessorKey: "appliedBy",
            header: t("leave.applied_by"),
            cell: ({ row }) => (
                <TableTruncatedCell value={row.original.appliedBy?.name} />
            ),
        },
        {
            id: "leaveDetails",
            accessorKey: "leaveType",
            header: t("leave.leave_type"),
            cell: ({ row }) => {
                const leave = row.original;
                const duration = getLeaveDurationSummary(leave.leaveDate, t);
                return (
                    <div className="min-w-[140px] space-y-0.5 py-0.5">
                        <p className="text-sm font-medium leading-5 text-foreground">
                            {getLeaveDisplayLabel(leave, t)}
                        </p>
                        <p className="text-xs leading-4 text-muted-foreground">
                            {leave.totalDays} {t("leave.days")}
                            {duration ? ` (${duration})` : ""}
                        </p>
                    </div>
                );
            },
        },
        {
            accessorKey: "leaveDate",
            header: t("leave.start_date"),
            cell: ({ row }) => {
                const startdate = row.original.leaveDate?.[0]?.date;
                return formatDateInTimezone(startdate, companyTimezone);
            },
        },
        {
            accessorKey: "leaveDate",
            header: t("leave.end_date"),
            cell: ({ row }) => {
                const dates = row.original.leaveDate ?? [];
                const endDate = dates[dates.length - 1]?.date;
                return formatDateInTimezone(endDate, companyTimezone);
            },
        },
        {
            accessorKey: "createdAt",
            header: t("leave.applied_on"),
            cell: ({ row }) => formatDateInTimezone(row.original.createdAt, companyTimezone),
        },
        ...(isSiteSupervisorTab
            ? []
            : [
                  {
                      accessorKey: "siteStatus",
                      header:
                          t("leave.site_supervisor_approval") ||
                          t("attendance.approval_site_status"),
                      cell: ({ row }: { row: { original: LeavePayload } }) => (
                          <LeaveActorStatusBadge row={row.original} column="site" t={t} />
                      ),
                  } as ColumnDef<LeavePayload>,
              ]),
        {
            accessorKey: "companyStatus",
            header: t("attendance.approval_company_status"),
            cell: ({ row }) => <LeaveActorStatusBadge row={row.original} column="company" t={t} />,
        },
    ];
    // Site Management column for company view
    if (
        adminData?.userType !== UserType.SITE_MANAGEMENT &&
        adminData?.userType !== UserType.SITE_SUPERVISOR
    ) {
        columns.splice(2, 0, {
            id: "siteName",
            accessorKey: "siteName",
            header: t("site.site_management") || t("site.site_name"),
            cell: ({ row }) => {
                const siteName = row.original.siteName || "-";
                const siteDetailId = resolveLeaveRowSiteId(row.original);
                const href =
                    siteDetailId && siteName && siteName !== "-"
                        ? `/${lng}/${webUser}/site/view?id=${siteDetailId}${
                              companyId ? `&companyId=${companyId}` : ""
                          }`
                        : null;
                if (!href) {
                    return <TableTruncatedCell value={siteName} className="text-sm" />;
                }
                return (
                    <a
                        href={href}
                        data-table-truncate="true"
                        className={DETAIL_LINK_CLASS}
                        title={siteName}
                    >
                        {siteName}
                    </a>
                );
            },
        });
    }
    const isSite = [UserType.SITE_MANAGEMENT].includes(adminData.userType);
    const isSiteSupervisor = [UserType.SITE_SUPERVISOR].includes(adminData.userType);
    const isCompany = [UserType.COMPANY].includes(adminData.userType);
    const isSupervisorWithPermissions =
        [UserType.COMPANY_ROLE].includes(adminData.userType) &&
        (permissions.includes("leave_view") ||
            permissions.includes("leave_update") ||
            permissions.includes("leave_status_update"));

    const isGuard = [UserType.GUARD].includes(adminData.userType);
    const isSiteSupervisorSelf = isSiteSupervisor;
    const showActionsColumn =
        isSite || isCompany || isSupervisorWithPermissions || isGuard || isSiteSupervisorSelf;

    const canApproveLeave = (row: LeavePayload) => canUserActOnLeave(row, adminData?.userType);

    {
        showActionsColumn &&
            columns.push({
                id: "actions",
                header: t("general_module.action"),
                cell: ({ row }) => {
                    const canAct = canApproveLeave(row.original);
                    const canEdit = canEditLeave(row.original, adminData?.userType, companyTimezone, permissions);
                    const canCancel = canCancelLeaveRow(row.original);

                    return (
                        <div className="flex items-center gap-2">
                            {([UserType.COMPANY, UserType.SITE_MANAGEMENT].includes(adminData.userType) ||
                                ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                    permissions.includes("leave_view")) ||
                                isGuard ||
                                isSiteSupervisorSelf) && (
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                size="icon-sm"
                                                variant="lightPrimary"
                                                onClick={() => handleViewData(row.original)}
                                            >
                                                <EyeIcon size={20} />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            <p>{t("general_module.view")}</p>
                                        </TooltipContent>
                                    </Tooltip>
                                )}
                            {canEdit && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightPrimary"
                                            onClick={() => handleLeaveApplyData(row.original)}
                                        >
                                            <Edit size={20} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("general_module.edit")}</p>
                                    </TooltipContent>
                                </Tooltip>
                            )}
                            {canAct &&
                                (([UserType.COMPANY, UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                    canCompanyActOnLeave(row.original)) ||
                                    (isSiteSupervisor && canSiteActOnLeave(row.original))) &&
                                ([UserType.COMPANY].includes(adminData.userType) ||
                                    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                        permissions.includes("leave_status_update")) ||
                                    isSiteSupervisor) && (
                                    <>
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon-sm"
                                                    variant="lightSuccess"
                                                    onClick={() => handleLeaveApprovedData(row.original)}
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
                            {canCancel && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightDanger"
                                            onClick={() => handleCancelLeave(row.original)}
                                        >
                                            <CircleX size={20} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("leave.cancel_leave")}</p>
                                    </TooltipContent>
                                </Tooltip>
                            )}
                        </div>
                    );
                },
            });
    }
    const usesSiteLeaveList =
        adminData?.userType === UserType.SITE_MANAGEMENT ||
        adminData?.userType === UserType.SITE_SUPERVISOR;
    const isLoading = usesSiteLeaveList ? isFetchingSiteData : isFetching;
    const tableData = usesSiteLeaveList ? listSiteData?.data || [] : listData?.data || [];
    // Keep total on the active query (avoid stale Employees total on Site Supervisors)
    const total = Number(
        (usesSiteLeaveList ? listSiteData?.meta?.total : listData?.meta?.total) ?? 0
    );
    const totalPages = Math.max(1, Math.ceil(total / limit) || 1);

    // If filters/tab shrink results, don't stay on an out-of-range page
    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(1);
        }
    }, [currentPage, totalPages]);

    const tableContent = (
        <>
                <DataTable
                    columns={columns}
                    data={tableData}
                    tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
                    searchKey="guard.name site.name shift.shiftName"
                    searchPlaceholder={t("general_module.search")}
                    onSearch={handleSearch}
                    totalCount={total}
                    currentPage={currentPage}
                    limit={limit}
                    totalPages={totalPages}
                    onPageChange={handlePageChange}
                    handleLimitChange={handleLimitChange}
                    showCheckbox={false}
                    showPagination={true}
                    isLoading={isLoading}
                    loadingComponent={<Loading />}
                    headerFilters={
                        <>
                            <div className="flex flex-wrap gap-2">
                                {isCompanyView ? (
                                    <>
                                        {!isSiteSupervisorTab &&
                                            renderStatusFilterSelect(
                                                siteFilterOption,
                                                setSiteFilterOption,
                                                "leave.filter_site_supervisor_status",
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
                                        {!isSiteSupervisorTab &&
                                            renderStatusFilterSelect(
                                                filterOption,
                                                setFilterOption,
                                                "leave.filter_site_supervisor_status",
                                                { isSiteStatus: true }
                                            )}
                                        {renderStatusFilterSelect(
                                            companyFilterOption,
                                            setCompanyFilterOption,
                                            "attendance.approval_filter_company_status"
                                        )}
                                    </>
                                )}

                                {/* Site Management filter — Company / company-role */}
                                {canFilterBySite && (
                                        <Select
                                            value={siteFilterId}
                                            onValueChange={(value: string) => {
                                                setSiteFilterId(value === "all" || value === " " ? "" : value);
                                                setCurrentPage(1);
                                            }}
                                        >
                                            <SelectTrigger
                                                className="input-class text-muted h-10 w-[210px] shrink-0"
                                                title={t("site.select_site") || t("site.site_management")}
                                            >
                                                <SelectValue
                                                    placeholder={
                                                        t("site.select_site") ||
                                                        t("site.site_management")
                                                    }
                                                />
                                            </SelectTrigger>
                                            <SelectContent
                                                showSearch={true}
                                                searchPlaceholder={
                                                    t("site.search_site") ||
                                                    t("site.select_site") ||
                                                    t("site.site_management")
                                                }
                                            >
                                                <SelectGroup>
                                                    <SelectItem value="all">{t("common.all") || "All"}</SelectItem>
                                                    {(siteManagementData || []).map((site: any) => (
                                                        <SelectItem
                                                            key={site._id}
                                                            value={site._id}
                                                            className="text-sm"
                                                        >
                                                            {site.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                    )}

                                {/* Legacy Paid/Unpaid/Comp/Floater leave type filter removed — use leave policy leave codes */}
                                {/*
                            {adminData?.userType !== UserType.SITE_MANAGEMENT && (
                                <Select
                                    value={filterLeave}
                                    onValueChange={(value) => {
                                        setFilterLeave(value.trim());
                                        setCurrentPage(1);
                                    }}
                                >
                                    <SelectTrigger className="input-class text-muted w-[160px]">
                                        <SelectValue placeholder={t("leave.select_leave_type")} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectGroup>
                                            <SelectItem value=" ">{t("common.all")}</SelectItem>
                                            <SelectItem value="1">{t("leavePolicy.paid_leave")}</SelectItem>
                                            <SelectItem value="2">{t("leavePolicy.unpaid_leave")}</SelectItem>
                                            <SelectItem value="3">{t("leavePolicy.compoff_leave")}</SelectItem>
                                            <SelectItem value="4">{t("leavePolicy.floater_leave")}</SelectItem>
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            )}

                            {adminData?.userType === UserType.SITE_MANAGEMENT && (
                                <Select
                                    value={filterLeaveSite}
                                    onValueChange={(value) => {
                                        setFilterLeaveSite(value.trim());
                                        setCurrentPage(1);
                                    }}
                                >
                                    <SelectTrigger className="input-class text-muted w-[160px]">
                                        <SelectValue placeholder={t("leave.select_leave_type")} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectGroup>
                                            <SelectItem value=" ">{t("common.all")}</SelectItem>
                                            <SelectItem value="1">{t("leavePolicy.paid_leave")}</SelectItem>
                                            <SelectItem value="2">{t("leavePolicy.unpaid_leave")}</SelectItem>
                                            <SelectItem value="3">{t("leavePolicy.compoff_leave")}</SelectItem>
                                            <SelectItem value="4">{t("leavePolicy.floater_leave")}</SelectItem>
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            )}
                            */}

                                <div>
                                    <DatePickerRange
                                        className="w-full !px-0"
                                        noMaxDate={true}
                                        startDate={startDate}
                                        endDate={endDate}
                                        setStartDate={handleSetStartDate}
                                        setEndDate={handleSetEndDate}
                                        timezone={companyTimezone}
                                    />
                                </div>
                            </div>
                    </>
                }
                headerActions={
                    <div className="flex flex-wrap items-center gap-2">
                        {total > 0 && (
                            <>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleExport(ExportFormat.EXCEL)}
                                    disabled={isDownloadingExcel}
                                >
                                    <Download className="mr-2 h-4 w-4" />
                                    {isDownloadingExcel
                                        ? t("common.downloading") || "Downloading..."
                                        : t("common.export_excel") || "Export Excel"}
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleExport(ExportFormat.PDF)}
                                    disabled={isDownloadingPdf}
                                >
                                    <Download className="mr-2 h-4 w-4" />
                                    {isDownloadingPdf
                                        ? t("common.downloading") || "Downloading..."
                                        : t("common.export_pdf") || "Export PDF"}
                                </Button>
                            </>
                        )}
                        {([UserType.COMPANY].includes(adminData.userType) ||
                            ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                permissions.includes("leave_add")) ||
                            [UserType.SITE_SUPERVISOR].includes(adminData.userType)) && (
                                <Button onClick={() => setOpenLeaveModal(true)}>{t("leave.apply_leave")}</Button>
                            )}
                    </div>
                }
            />
            {openModal && <LeaveRejectModal open={openModal} close={handleModalClose} editData={editData} t={t} />}
            {openLeaveModal && (
                <ApplyLeaveModal
                    open={openLeaveModal}
                    close={handleLeaveApplyModalClose}
                    editData={editLeaveData}
                    t={t}
                    defaultAssigneeUserType={
                        showWorkforceTabs ? Number(assigneeUserTypeFilter) : undefined
                    }
                />
            )}
        </>
    );

    return (
        <TooltipProvider>
            {showWorkforceTabs ? (
                <div className="space-y-6">
                    <Tabs
                        value={workforceTab}
                        onValueChange={(value) => {
                            const next = value as LeaveWorkforceTab;
                            setWorkforceTab(next);
                            setCurrentPage(1);
                            // Status filters are per workforce tab — do not carry over.
                            setFilterOption("all");
                            setSiteFilterOption("all");
                            setCompanyFilterOption("all");
                            syncWorkforceToUrl(router, searchParams, next);
                        }}
                        className="space-y-6"
                    >
                        <TabsList className="grid w-full max-w-[480px] grid-cols-2">
                            <TabsTrigger value="employee" className="gap-1.5 overflow-visible">
                                {t("attendance.tab_employees") || "Employees"}
                                <TabPendingBadge count={pendingEmployeeLeaves} />
                            </TabsTrigger>
                            <TabsTrigger
                                value="siteSupervisor"
                                className="gap-1.5 overflow-visible"
                            >
                                {t("attendance.tab_site_supervisors") || "Site Supervisors"}
                                <TabPendingBadge count={pendingSiteSupervisorLeaves} />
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

export default LeaveListPage;
