"use client";

import { Button } from "@/components/ui/button";
import DatePickerRange from "@/components/ui/DatePicker";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { EyeIcon, Check, Download, X, NotebookTabs, Undo2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "react-query";
import { exportPenaltiesApi, getPenaltiesApi, reviewPenaltyApi, revokePenaltyApi } from "@/actions/penaltyAction";
import RejectPenaltyModal from "@/modals/RejectPenaltyModal";
import ApprovePenaltyModal from "@/modals/ApprovePenaltyModal";
import RevokePenaltyModal from "@/modals/RevokePenaltyModal";
import { toast } from "react-toastify";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import { TapFriendlyTooltip } from "@/components/common/TapFriendlyTooltip";
import { Badge } from "@/components/ui/badge";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { useAuthStore } from "@/hooks/useAuthStore";
import {
    AttendanceApprovalStatus,
    ExportFormat,
    ManualEntryRequestStatus,
    UserType,
    PenaltyStatus,
} from "@/actions/clientCommon";
import IssuePenaltyModal from "@/modals/IssuePenaltyModal";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import permissionProvider from "@/context/PermissionProvider";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY, formatSidebarBadgeCount } from "@/hooks/useSidebarPendingCounts";
import { attendanceApprovalList } from "@/actions/attendanceApprovalAction";
import { manualEntryList } from "@/actions/manualEntryAction";
import { sitesList } from "@/actions/siteAction";
import { siteSupervisorList } from "@/actions/siteSupervisorAction";
import { isPayrollAttendanceReviewRow } from "@/helpers/attendanceApprovalStatusHelper";
import { handleApiError } from "@/lib/validation";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import AttendanceApprovalList from "@/components/common/attendance-approval/AttendanceApprovalList";
import ManualEntryList from "@/components/common/manual-entry/ManualEntryList";
import TaskPenaltyList from "@/components/common/penalty/TaskPenaltyList";
import MissedSelfieList from "@/components/common/selfieReminder/MissedSelfieList";
import { getMissedSelfieRemindersApi } from "@/actions/selfieReminderAction";
import { SelfieReminderReviewAction } from "@/helpers/selfieReminderTypes";
import moment from "moment";
import {
    parseWorkforceTab,
    syncQueryParam,
    syncWorkforceToUrl,
    withWorkforceQuery,
} from "@/helpers/workforceUrlHelper";

const PENALTY_MODULE_TABS = ["standard", "selfie", "task", "attendance", "manual"] as const;
type PenaltyModuleTab = (typeof PENALTY_MODULE_TABS)[number];

const SELFIE_STATUS_RESOLVED = 7;
const SELFIE_DAY_FINAL_ACTIONS = new Set([
    SelfieReminderReviewAction.ABSENT,
    SelfieReminderReviewAction.HALF_DAY,
    SelfieReminderReviewAction.PENALTY,
]);

const SELFIE_STATUS_MISSED = 4;
const SELFIE_STATUS_WARNING = 5;
const SELFIE_STATUS_REASON = 6;

const isSelfieDayFinalRow = (row: {
    status?: number;
    reviewAction?: number | null;
    dayFinalRevoked?: boolean;
}): boolean => {
    if (row?.dayFinalRevoked) return false;
    if (Number(row?.status) !== SELFIE_STATUS_RESOLVED) return false;
    return SELFIE_DAY_FINAL_ACTIONS.has(Number(row?.reviewAction));
};

/** Payroll Selfie badge: pending reviews + current revocable day-finals only. */
const isPayrollSelfieReviewRow = (row: {
    status?: number;
    reviewAction?: number | null;
    reviewDecision?: number | null;
    dayFinalRevoked?: boolean;
    isDayFinalAttendanceAction?: boolean;
}): boolean => {
    const status = Number(row?.status);
    if (
        status === SELFIE_STATUS_MISSED ||
        status === SELFIE_STATUS_REASON ||
        status === SELFIE_STATUS_WARNING
    ) {
        return true;
    }
    // dayFinal API is scoped to DailyAttendance stamps for the payroll month.
    if (!isSelfieDayFinalRow(row)) return false;
    return row?.isDayFinalAttendanceAction !== false;
};

interface Props {
    t: (key: string, options?: any) => string;
    lng: string;
    /** Payroll modal: pending + rejected actions across penalty tabs */
    revocableOnly?: boolean;
    /** Payroll modal: lock list to selected payroll month */
    lockedDateRange?: { from: Date; to: Date } | null;
    /** Payroll modal: stay on the workforce that opened the run */
    lockedWorkforce?: "employee" | "siteSupervisor";
}

type PenaltyWorkforceTab = "employee" | "siteSupervisor";

const formatAmount = (amount: number | null | undefined): string => {
    if (amount === null || amount === undefined) return "-";
    return amount % 1 === 0 ? amount.toFixed(0) : amount.toFixed(2);
};

type PenaltyTabCounts = {
    penalties: number;
    selfie: number;
    attendance: number;
    manual: number;
};

const emptyPenaltyTabCounts = (): PenaltyTabCounts => ({
    penalties: 0,
    selfie: 0,
    attendance: 0,
    manual: 0,
});

const sumPenaltyTabCounts = (counts?: PenaltyTabCounts) =>
    (counts?.penalties ?? 0) +
    (counts?.selfie ?? 0) +
    (counts?.attendance ?? 0) +
    (counts?.manual ?? 0);

/** Badge only when pending count > 0 */
const TabPendingBadge = ({ count }: { count?: number }) => {
    const label = formatSidebarBadgeCount(count);
    if (!label) return null;
    return (
        <span className="ms-1.5 inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
            {label}
        </span>
    );
};

const DETAIL_LINK_CLASS =
    "block w-full min-w-0 truncate text-sm text-foreground no-underline hover:underline hover:text-foreground visited:text-foreground visited:no-underline active:text-foreground active:no-underline focus:text-foreground focus:no-underline focus-visible:outline-none";

const resolveEntityId = (value: unknown): string => {
    if (!value) return "";
    if (typeof value === "object" && value !== null && "_id" in value) {
        return String((value as { _id?: string })._id || "");
    }
    return String(value);
};

const PenaltyList = ({ t, lng, revocableOnly = false, lockedDateRange = null, lockedWorkforce }: Props) => {
    const router = useRouter();
    const params = useParams() as { webUser: string };
    const { webUser } = params;

    const useStore = useAuthStore();
    const { adminData } = useStore();
    const userType = adminData?.userType;
    const companyTimezone = adminData?.attendanceTimezone || "UTC";
    const companyId =
        (adminData as { companyId?: string } | null)?.companyId ||
        (userType === UserType.COMPANY ? adminData?._id : undefined);
    const { permissions } = permissionProvider();
    const { navigateTo } = useAppNavigation();
    const searchParams = useSearchParams();
    const statusFromQuery = String(searchParams?.get("status") || "").toUpperCase();
    /** Payroll review: pending requests + approved (revocable) only — not plain rejected. */
    const payrollReviewStatuses = "PENDING,APPROVED";
    const initialStatusFilter = revocableOnly
        ? payrollReviewStatuses
        : statusFromQuery === "PENDING" ||
            statusFromQuery === "APPROVED" ||
            statusFromQuery === "REJECTED" ||
            statusFromQuery === "REVOKED"
          ? statusFromQuery
          : "ALL";

    const canViewAttendance =
        userType === UserType.COMPANY ||
        userType === UserType.SITE_MANAGEMENT ||
        (userType === UserType.COMPANY_ROLE && permissions.includes("attendance_list"));

    // Company/supervisor review pending penalties.
    const showCompanyReviewPendingCounts =
        userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE;

    const moduleFromUrl = searchParams?.get("module")?.trim();
    const [activeTab, setActiveTab] = useState<PenaltyModuleTab>(() =>
        moduleFromUrl && (PENALTY_MODULE_TABS as readonly string[]).includes(moduleFromUrl)
            ? (moduleFromUrl as PenaltyModuleTab)
            : "standard"
    );
    /** Module tabs (Selfie / Task / Attendance / Manual) only in payroll review modal. */
    const showModuleTabs = Boolean(revocableOnly);
    const workforceFromUrl = searchParams?.get("workforce")?.trim();
    const [workforceTab, setWorkforceTab] = useState<PenaltyWorkforceTab>(() => {
      if (lockedWorkforce) return lockedWorkforce;
      return (
        (parseWorkforceTab(workforceFromUrl) as PenaltyWorkforceTab | null) ?? "employee"
      );
    });
    const queryClient = useQueryClient();

    useEffect(() => {
        if (
            moduleFromUrl &&
            (PENALTY_MODULE_TABS as readonly string[]).includes(moduleFromUrl)
        ) {
            setActiveTab(moduleFromUrl as PenaltyModuleTab);
        }
    }, [moduleFromUrl]);

    const selectModuleTab = (val: string) => {
        const next = (PENALTY_MODULE_TABS as readonly string[]).includes(val)
            ? (val as PenaltyModuleTab)
            : "standard";
        setActiveTab(next);
        setCurrentPage(1);
        syncQueryParam(router, searchParams, "module", next);
    };

    const showWorkforceTabs = [
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.SITE_MANAGEMENT,
    ].includes(userType as any);
    const assigneeUserTypeFilter = useMemo(
        () =>
            workforceTab === "siteSupervisor"
                ? String(UserType.SITE_SUPERVISOR)
                : String(UserType.GUARD),
        [workforceTab]
    );
    const isSiteSupervisorWorkforceTab = workforceTab === "siteSupervisor";
    const showSelfieTab = showModuleTabs && !isSiteSupervisorWorkforceTab;

    const lockedFromDate = lockedDateRange?.from
        ? formatDateInTimezone(lockedDateRange.from, companyTimezone, "YYYY-MM-DD")
        : undefined;
    const lockedToDate = lockedDateRange?.to
        ? formatDateInTimezone(lockedDateRange.to, companyTimezone, "YYYY-MM-DD")
        : undefined;

    // Employees tab badge only — SS assignees are not left PENDING for standard penalties.
    // Payroll module tabs still load the active workforce (and employee for the Employees badge).
    const fetchEmployeeWorkforceBadge = showWorkforceTabs && !lockedWorkforce;
    const fetchBothWorkforceCounts = fetchEmployeeWorkforceBadge && showModuleTabs;
    const workforceAssigneeUserType = showWorkforceTabs
        ? Number(assigneeUserTypeFilter)
        : undefined;
    const { data: tabPendingCounts } = useQuery(
        useMemo(
            () => [
                "penalty-tabs-pending-counts",
                adminData?._id,
                canViewAttendance,
                showCompanyReviewPendingCounts,
                revocableOnly,
                showModuleTabs,
                lockedFromDate,
                lockedToDate,
                fetchBothWorkforceCounts
                    ? "both"
                    : fetchEmployeeWorkforceBadge
                      ? "employee"
                      : workforceAssigneeUserType ?? "all",
                fetchBothWorkforceCounts ? "both" : showSelfieTab,
            ],
            [
                adminData?._id,
                canViewAttendance,
                showCompanyReviewPendingCounts,
                revocableOnly,
                showModuleTabs,
                lockedFromDate,
                lockedToDate,
                fetchBothWorkforceCounts,
                fetchEmployeeWorkforceBadge,
                workforceAssigneeUserType,
                showSelfieTab,
            ]
        ),
        async () => {
            const loadCounts = async (
                assigneeUserType: number | undefined,
                includeSelfie: boolean
            ): Promise<PenaltyTabCounts> => {
                const penaltyStatus = revocableOnly ? payrollReviewStatuses : "PENDING";
                const [penaltiesRes, selfieDayFinalRes, attendanceRes, manualRes] =
                    await Promise.all([
                        showCompanyReviewPendingCounts
                            ? getPenaltiesApi({
                                  page: 1,
                                  limit: 1,
                                  status: penaltyStatus,
                                  source: "standard",
                                  fromDate: lockedFromDate,
                                  toDate: lockedToDate,
                                  assigneeUserType,
                              })
                            : Promise.resolve(null),
                        showModuleTabs && showCompanyReviewPendingCounts && includeSelfie
                            ? Promise.all([
                                  getMissedSelfieRemindersApi({
                                      page: 1,
                                      limit: revocableOnly ? 500 : 1,
                                      listType: "missed",
                                      fromDate: lockedFromDate,
                                      toDate: lockedToDate,
                                      assigneeUserType,
                                  }),
                                  // Omit month dates for dayFinal so current Revoke rows are counted
                                  getMissedSelfieRemindersApi({
                                      page: 1,
                                      limit: revocableOnly ? 500 : 1,
                                      listType: "dayFinal",
                                      assigneeUserType,
                                  }),
                              ])
                            : Promise.resolve(null),
                        showModuleTabs && canViewAttendance
                            ? attendanceApprovalList({
                                  page: 1,
                                  // Payroll badge must match filtered table (pending + revocable rejects).
                                  limit: revocableOnly ? 500 : 1,
                                  status: revocableOnly
                                      ? `${AttendanceApprovalStatus.PENDING},${AttendanceApprovalStatus.REJECTED}`
                                      : String(AttendanceApprovalStatus.PENDING),
                                  // Omit hasPenalty in payroll so company-pending rows are counted.
                                  hasPenalty: revocableOnly ? undefined : "true",
                                  fromDate: lockedFromDate,
                                  toDate: lockedToDate,
                                  assigneeUserType,
                              })
                            : Promise.resolve(null),
                        showModuleTabs && showCompanyReviewPendingCounts && canViewAttendance
                            ? manualEntryList({
                                  page: 1,
                                  limit: 1,
                                  status: revocableOnly
                                      ? `${ManualEntryRequestStatus.PENDING},${ManualEntryRequestStatus.APPLIED}`
                                      : String(ManualEntryRequestStatus.PENDING),
                                  hasPenalty: "true",
                                  fromDate: lockedFromDate,
                                  toDate: lockedToDate,
                                  assigneeUserType,
                              })
                            : Promise.resolve(null),
                    ]);

                let selfieCount = 0;
                if (Array.isArray(selfieDayFinalRes)) {
                    const [pendingRes, dayFinalRes] = selfieDayFinalRes;
                    if (pendingRes?.status !== 2 && dayFinalRes?.status !== 2) {
                        if (revocableOnly) {
                            const pendingRows = Array.isArray(pendingRes?.data)
                                ? pendingRes.data
                                : [];
                            const dayFinalRows = (
                                Array.isArray(dayFinalRes?.data) ? dayFinalRes.data : []
                            ).filter(
                                (row: {
                                    status?: number;
                                    reviewAction?: number | null;
                                    dayFinalRevoked?: boolean;
                                    isDayFinalAttendanceAction?: boolean;
                                }) =>
                                    isSelfieDayFinalRow(row) &&
                                    row?.isDayFinalAttendanceAction === true
                            );
                            const seen = new Set<string>();
                            selfieCount = [...pendingRows, ...dayFinalRows].filter((row) => {
                                const id = String(row?._id || "");
                                if (!id || seen.has(id)) return false;
                                if (!isPayrollSelfieReviewRow(row)) return false;
                                seen.add(id);
                                return true;
                            }).length;
                        } else {
                            selfieCount = Number(dayFinalRes?.meta?.total ?? 0);
                        }
                    }
                }

                const attendanceRows = Array.isArray(attendanceRes?.data)
                    ? attendanceRes.data
                    : [];
                const attendanceCount =
                    !attendanceRes || attendanceRes?.status === 2
                        ? 0
                        : revocableOnly
                          ? attendanceRows.filter(isPayrollAttendanceReviewRow).length
                          : Number(attendanceRes?.meta?.total ?? 0);

                return {
                    penalties:
                        !penaltiesRes || penaltiesRes?.status === 2
                            ? 0
                            : Number(penaltiesRes?.meta?.total ?? 0),
                    selfie: selfieCount,
                    attendance: attendanceCount,
                    manual:
                        !manualRes || manualRes?.status === 2
                            ? 0
                            : Number(manualRes?.meta?.total ?? 0),
                };
            };

            if (fetchBothWorkforceCounts) {
                // Payroll: employee badge + active SS module badges (attendance, etc.).
                const [employee, siteSupervisor] = await Promise.all([
                    loadCounts(UserType.GUARD, true),
                    loadCounts(UserType.SITE_SUPERVISOR, false),
                ]);
                return { employee, siteSupervisor, current: emptyPenaltyTabCounts() };
            }

            if (fetchEmployeeWorkforceBadge) {
                // Main Penalties page: Employees pending badge only (no SS pending).
                const employee = await loadCounts(UserType.GUARD, false);
                return {
                    employee,
                    siteSupervisor: emptyPenaltyTabCounts(),
                    current: emptyPenaltyTabCounts(),
                };
            }

            return {
                employee: emptyPenaltyTabCounts(),
                siteSupervisor: emptyPenaltyTabCounts(),
                current: await loadCounts(workforceAssigneeUserType, showSelfieTab),
            };
        },
        {
            enabled: Boolean(adminData?._id),
            refetchOnWindowFocus: false,
        }
    );

    const activeTabCounts = fetchBothWorkforceCounts
        ? isSiteSupervisorWorkforceTab
            ? tabPendingCounts?.siteSupervisor
            : tabPendingCounts?.employee
        : fetchEmployeeWorkforceBadge
          ? tabPendingCounts?.employee
          : tabPendingCounts?.current;
    const pendingPenalties = Number(activeTabCounts?.penalties ?? 0);
    const pendingSelfiePenalties = Number(activeTabCounts?.selfie ?? 0);
    const pendingAttendanceApprovals = Number(activeTabCounts?.attendance ?? 0);
    const pendingManualEntries = Number(activeTabCounts?.manual ?? 0);
    const employeeWorkforceCount = showModuleTabs
        ? sumPenaltyTabCounts(tabPendingCounts?.employee)
        : Number(tabPendingCounts?.employee?.penalties ?? 0);

    // ==========================================
    // Tab 1: Standard Penalties State
    // ==========================================
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [searchText, setSearchText] = useState("");
    const [statusFilter, setStatusFilter] = useState(initialStatusFilter);
    const effectiveStatusFilter = revocableOnly ? payrollReviewStatuses : statusFilter;
    const [siteId, setSiteId] = useState("");
    const [siteSupervisorId, setSiteSupervisorId] = useState("");
    const [startDate, setStartDate] = useState<Date | null>(lockedDateRange?.from ?? null);
    const [endDate, setEndDate] = useState<Date | null>(lockedDateRange?.to ?? null);
    const effectiveStartDate = lockedDateRange?.from ?? startDate;
    const effectiveEndDate = lockedDateRange?.to ?? endDate;
    const [isDownloadingExcel, setIsDownloadingExcel] = useState(false);
    const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

    const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);
    const [rejectModalOpen, setRejectModalOpen] = useState(false);
    const [rejectPenaltyId, setRejectPenaltyId] = useState<string | null>(null);
    const [approveModalOpen, setApproveModalOpen] = useState(false);
    const [revokeModalOpen, setRevokeModalOpen] = useState(false);
    const [revokePenaltyId, setRevokePenaltyId] = useState<string | null>(null);
    const [revokeIsDayFinal, setRevokeIsDayFinal] = useState(false);
    const [revokePreviousActionExists, setRevokePreviousActionExists] = useState(false);
    const [revokePreviousActionLabel, setRevokePreviousActionLabel] = useState<string | null>(null);
    const [revokePreviousRejectionActionType, setRevokePreviousRejectionActionType] = useState<
        number | null
    >(null);
    const [revokePreviousPenaltyAmount, setRevokePreviousPenaltyAmount] = useState<number | null>(
        null
    );
    const [approvePenaltyId, setApprovePenaltyId] = useState<string | null>(null);
    const [approveAmount, setApproveAmount] = useState<number | null>(null);
    const [approveComment, setApproveComment] = useState<string | null>(null);
    const [approveGuardId, setApproveGuardId] = useState<string | null>(null);
    const [approvePenaltyDate, setApprovePenaltyDate] = useState<string | null>(null);
    const [approveEmployeeName, setApproveEmployeeName] = useState<string | null>(null);


    // ==========================================
    // Queries & Mutations
    // ==========================================

    const canFilterBySite =
        userType !== UserType.SITE_MANAGEMENT &&
        userType !== UserType.SITE_SUPERVISOR &&
        (userType !== UserType.COMPANY_ROLE ||
            permissions.includes("site_list") ||
            permissions.includes("site_supervisor_list"));

    const { data: siteManagementData } = useQuery(
        useMemo(() => ["penaltySiteManagementList"], []),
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

    const { data: siteSupervisorData } = useQuery(
        useMemo(() => ["penaltySiteSupervisorList", siteId], [siteId]),
        async () => {
            const response = await siteSupervisorList({
                isActive: "1",
                ...(siteId ? { siteId } : {}),
            });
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
    
    // Issued penalties list (Issue Penalty)
    const { data: listData, isLoading: isListLoading, refetch } = useQuery(
        useMemo(
            () => [
                "penaltiesList",
                "standard",
                currentPage,
                limit,
                searchText,
                effectiveStatusFilter,
                siteId,
                siteSupervisorId,
                assigneeUserTypeFilter,
                effectiveStartDate,
                effectiveEndDate,
                revocableOnly,
            ],
            [
                currentPage,
                limit,
                searchText,
                effectiveStatusFilter,
                siteId,
                siteSupervisorId,
                assigneeUserTypeFilter,
                effectiveStartDate,
                effectiveEndDate,
                revocableOnly,
            ]
        ),
        async () => {
            const formattedFromDate = effectiveStartDate
                ? formatDateInTimezone(effectiveStartDate, companyTimezone, "YYYY-MM-DD")
                : undefined;
            const formattedToDate = effectiveEndDate
                ? formatDateInTimezone(effectiveEndDate, companyTimezone, "YYYY-MM-DD")
                : undefined;

            return await getPenaltiesApi({
                page: currentPage,
                limit: limit,
                search: searchText.trim() || undefined,
                status: effectiveStatusFilter === "ALL" ? undefined : effectiveStatusFilter,
                siteId: siteId || undefined,
                siteSupervisorId: siteSupervisorId || undefined,
                fromDate: formattedFromDate,
                toDate: formattedToDate,
                source: "standard",
                assigneeUserType: showWorkforceTabs
                    ? Number(assigneeUserTypeFilter)
                    : undefined,
            });
        },
        {
            keepPreviousData: true,
            refetchOnWindowFocus: false,
            enabled: !showModuleTabs || activeTab === "standard",
        }
    );


    const { mutateAsync: rejectPenalty } = useMutation(
        async (payload: { id: string; rejectReason: string }) => {
            return await reviewPenaltyApi(payload.id, {
                status: PenaltyStatus.REJECTED,
                rejectReason: payload.rejectReason,
            });
        },
        {
            onSuccess: (data) => {
                if (data?.status === 2) {
                    toast.error(data?.error?.error || t("common.failed"));
                    return;
                }
                toast.success(data?.message || t("penalty.reject_success") || "Penalty rejected");
                queryClient.invalidateQueries(["penaltiesList"]);
                queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
                queryClient.invalidateQueries(["penalty-tabs-pending-counts"]);
                setRejectModalOpen(false);
                setRejectPenaltyId(null);
            },
            onError: (error: any) => {
                toast.error(error?.message || t("common.failed"));
            },
        }
    );

    const { mutateAsync: approvePenalty } = useMutation(
        async (payload: { id: string; companyPenaltyAmount?: number | null }) => {
            return await reviewReviewPenaltyApi(payload.id, {
                status: PenaltyStatus.APPROVED,
                companyPenaltyAmount: payload.companyPenaltyAmount,
            });
        },
        {
            onSuccess: (data) => {
                if (data?.status === 2) {
                    toast.error(data?.error?.error || t("common.failed"));
                    return;
                }
                toast.success(data?.message || t("penalty.approve_success") || "Penalty approved");
                queryClient.invalidateQueries(["penaltiesList"]);
                queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
                queryClient.invalidateQueries(["penalty-tabs-pending-counts"]);
                setApproveModalOpen(false);
                setApprovePenaltyId(null);
                setApproveAmount(null);
                setApproveComment(null);
                setApproveGuardId(null);
                setApprovePenaltyDate(null);
                setApproveEmployeeName(null);
            },
            onError: (error: any) => {
                toast.error(error?.message || t("common.failed"));
            },
        }
    );

    // Review Penalty API helper fallback
    const reviewReviewPenaltyApi = async (id: string, payload: any) => {
        return await reviewPenaltyApi(id, payload);
    };

    const handleOpenRejectModal = (id: string) => {
        setRejectPenaltyId(id);
        setRejectModalOpen(true);
    };

    const handleRejectSubmit = async (reason: string) => {
        if (!rejectPenaltyId) return;
        await rejectPenalty({ id: rejectPenaltyId, rejectReason: reason });
    };

    const { mutateAsync: revokePenalty } = useMutation(
        async (payload: {
            id: string;
            revokeReason?: string;
            attendanceAction?: "approve" | "keep_previous";
        }) => {
            return await revokePenaltyApi(payload.id, {
                revokeReason: payload.revokeReason,
                attendanceAction: payload.attendanceAction,
            });
        },
        {
            onSuccess: (data) => {
                if (data?.status === 2) {
                    toast.error(data?.error?.error || t("common.failed"));
                    return;
                }
                toast.success(data?.message || t("penalty.revoke_success") || "Penalty revoked");
                queryClient.invalidateQueries(["penaltiesList"]);
                queryClient.invalidateQueries(["attendance-list"]);
                queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
                queryClient.invalidateQueries(["penalty-tabs-pending-counts"]);
                setRevokeModalOpen(false);
                setRevokePenaltyId(null);
                setRevokeIsDayFinal(false);
                setRevokePreviousActionExists(false);
                setRevokePreviousActionLabel(null);
                setRevokePreviousRejectionActionType(null);
                setRevokePreviousPenaltyAmount(null);
            },
            onError: (error: any) => {
                toast.error(error?.message || t("common.failed"));
            },
        }
    );

    const handleOpenRevokeModal = (
        id: string,
        options?: {
            isDayFinalAttendanceAction?: boolean;
            hasPreviousDayFinalAction?: boolean;
            previousDayFinalActionLabel?: string | null;
            previousDayFinalRejectionActionType?: number | null;
            previousDayFinalPenaltyAmount?: number | null;
        }
    ) => {
        setRevokePenaltyId(id);
        setRevokeIsDayFinal(Boolean(options?.isDayFinalAttendanceAction));
        setRevokePreviousActionExists(Boolean(options?.hasPreviousDayFinalAction));
        setRevokePreviousActionLabel(options?.previousDayFinalActionLabel ?? null);
        setRevokePreviousRejectionActionType(
            options?.previousDayFinalRejectionActionType ?? null
        );
        setRevokePreviousPenaltyAmount(options?.previousDayFinalPenaltyAmount ?? null);
        setRevokeModalOpen(true);
    };

    const handleRevokeSubmit = async (payload: {
        revokeReason?: string;
        attendanceAction?: "approve" | "keep_previous";
    }) => {
        if (!revokePenaltyId) return;
        await revokePenalty({ id: revokePenaltyId, ...payload });
    };

    const handleOpenApproveModal = (
        id: string,
        companyPenaltyAmount: number | null,
        comments?: string | null,
        guardId?: string | null,
        penaltyDate?: string | null,
        employeeName?: string | null
    ) => {
        setApprovePenaltyId(id);
        setApproveAmount(companyPenaltyAmount);
        setApproveComment(comments ?? null);
        setApproveGuardId(guardId ?? null);
        setApprovePenaltyDate(penaltyDate ?? null);
        setApproveEmployeeName(employeeName ?? null);
        setApproveModalOpen(true);
    };

    const handleApproveSubmit = async (companyPenaltyAmount: number | null) => {
        if (!approvePenaltyId) return;
        await approvePenalty({ id: approvePenaltyId, companyPenaltyAmount });
    };

    const handleExport = async (exportType: ExportFormat) => {
        const isExcel = exportType === ExportFormat.EXCEL;
        try {
            isExcel ? setIsDownloadingExcel(true) : setIsDownloadingPdf(true);
            const response = await exportPenaltiesApi(
                {
                    search: searchText.trim() || undefined,
                    status: effectiveStatusFilter === "ALL" ? undefined : effectiveStatusFilter,
                    siteId: siteId || undefined,
                    siteSupervisorId: siteSupervisorId || undefined,
                    fromDate: effectiveStartDate
                        ? formatDateInTimezone(effectiveStartDate, companyTimezone, "YYYY-MM-DD")
                        : undefined,
                    toDate: effectiveEndDate
                        ? formatDateInTimezone(effectiveEndDate, companyTimezone, "YYYY-MM-DD")
                        : undefined,
                    source: "standard",
                    assigneeUserType: showWorkforceTabs
                        ? Number(assigneeUserTypeFilter)
                        : undefined,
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
            link.download = `penalty-list-report-${moment().format("YYYYMMDDHHmmss")}.${extension}`;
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

    const getStatusBadge = (row: any) => {
        const { status, actionByName } = row;
        let badge;
        let tooltipText = "";

        switch (status) {
            case PenaltyStatus.APPROVED:
            case "APPROVED":
                badge = <Badge variant="lightSuccess">{t("penalty.approved") || "Approved"}</Badge>;
                if (actionByName) {
                    tooltipText = t("leave.approved_by_company", { name: actionByName });
                }
                break;
            case PenaltyStatus.REJECTED:
            case "REJECTED":
                badge = <Badge variant="lightDanger">{t("penalty.rejected") || "Rejected"}</Badge>;
                if (actionByName) {
                    tooltipText = t("leave.rejected_by_company", { name: actionByName });
                }
                break;
            case PenaltyStatus.REVOKED:
            case "REVOKED":
                badge = <Badge variant="lightWarning">{t("penalty.revoked") || "Revoked"}</Badge>;
                if (actionByName) {
                    tooltipText = t("penalty.revoked_by", { name: actionByName }) || `Revoked by ${actionByName}`;
                }
                break;
            case PenaltyStatus.PENDING:
            case "PENDING":
            default:
                badge = <Badge variant="lightWarning">{t("penalty.pending") || "Pending"}</Badge>;
                break;
        }

        return <TapFriendlyTooltip content={tooltipText || undefined}>{badge}</TapFriendlyTooltip>;
    };

    // ==========================================
    // Tab 1 Columns
    // ==========================================
    const columns: ColumnDef<any>[] = useMemo(() => {
        const cols: ColumnDef<any>[] = [
            {
                accessorKey: "id",
                header: t("guard_module.id") || "ID",
                cell: ({ row }) => (
                    <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
                ),
            },
            {
                accessorKey: "guardName",
                header: isSiteSupervisorWorkforceTab
                    ? t("scheduling.supervisor_name") ||
                      t("penalty.supervisor_name") ||
                      "Supervisor Name"
                    : t("penalty.guard_name") ||
                      t("scheduling.employee_name") ||
                      "Employee Name",
                cell: ({ row }) => {
                    const name = row.original.guardName;
                    const employeeId = resolveEntityId(row.original.guardId);
                    const subjectType =
                        Number(row.original.assigneeUserType) === UserType.SITE_SUPERVISOR ||
                        isSiteSupervisorWorkforceTab
                            ? UserType.SITE_SUPERVISOR
                            : UserType.GUARD;
                    const viewPath =
                        subjectType === UserType.SITE_SUPERVISOR
                            ? "site-supervisor/view"
                            : "guard/view";
                    const href =
                        employeeId && webUser
                            ? `/${lng}/${webUser}/${viewPath}?id=${employeeId}${
                                  companyId ? `&companyId=${companyId}` : ""
                              }`
                            : null;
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
            },
            {
                accessorKey: "siteName",
                header: t("penalty.site_name") || "Site Management Name",
                cell: ({ row }) => {
                    const siteName = row.original.siteName;
                    const siteDetailId = resolveEntityId(row.original.siteManagementId);
                    const href =
                        siteDetailId && siteName
                            ? `/${lng}/${webUser}/site/view?id=${siteDetailId}${
                                  companyId ? `&companyId=${companyId}` : ""
                              }`
                            : null;
                    if (!href) {
                        return <TableTruncatedCell value={siteName} />;
                    }
                    return (
                        <a
                            href={href}
                            data-table-truncate="true"
                            className="block w-full min-w-0 truncate text-sm text-foreground no-underline hover:underline hover:text-foreground visited:text-foreground visited:no-underline active:text-foreground active:no-underline focus:text-foreground focus:no-underline focus-visible:outline-none"
                            title={siteName}
                        >
                            {siteName}
                        </a>
                    );
                },
            },
            {
                accessorKey: "sitePenaltyAmount",
                header: t("penalty.site_penalty_amount") || "Penalty Amount",
                cell: ({ row }) => (
                    <div className="font-medium text-foreground">
                        {formatAmount(row.original.sitePenaltyAmount)}
                    </div>
                ),
            },
            {
                accessorKey: "companyPenaltyAmount",
                header: t("penalty.company_penalty_amount") || "Company Amount",
                cell: ({ row }) => (
                    <div className="font-medium text-foreground">
                        {row.original.companyPenaltyAmount !== null && row.original.companyPenaltyAmount !== undefined
                            ? formatAmount(row.original.companyPenaltyAmount)
                            : "-"}
                    </div>
                ),
            },
            {
                accessorKey: "status",
                header: t("penalty.status") || "Status",
                cell: ({ row }) => getStatusBadge(row.original),
            },
            {
                accessorKey: "createdByName",
                header: t("penalty.created_by") || "Created By",
                cell: ({ row }) => <TableTruncatedCell value={row.original.createdByName} />,
            },
            {
                accessorKey: "date",
                header: t("penalty.date") || "Date",
                cell: ({ row }) => {
                    const dateValue = row.original.date || row.original.createdAt;
                    return formatDateInTimezone(dateValue, companyTimezone, "DD-MM-YYYY");
                },
            },
            {
                accessorKey: "createdAt",
                header: t("penalty.created_date") || "Created Date",
                cell: ({ getValue }) => {
                    const value = getValue();
                    return formatDateInTimezone(value as string, companyTimezone, "DD-MM-YYYY HH:mm");
                },
            },
            {
                id: "actions",
                header: t("general_module.action") || "Action",
                cell: ({ row }) => {
                    const isPending = row.original.status === PenaltyStatus.PENDING || row.original.status === "PENDING";
                    const isApproved = row.original.status === PenaltyStatus.APPROVED || row.original.status === "APPROVED";
                    const canView = userType !== UserType.COMPANY_ROLE || permissions.includes("penalty_view");
                    const canReview = userType === UserType.COMPANY || (userType === UserType.COMPANY_ROLE && permissions.includes("penalty_review"));
                    const canRevoke = canReview;

                    return (
                        <TooltipProvider>
                            <div className="flex items-center gap-2">
                                {canView && (
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                size="icon-sm"
                                                variant="lightPrimary"
                                                onClick={() =>
                                                    navigateTo(
                                                        withWorkforceQuery(
                                                            `penalties/details?id=${row.original._id}`,
                                                            showWorkforceTabs && !lockedWorkforce
                                                                ? workforceTab
                                                                : null
                                                        )
                                                    )
                                                }
                                            >
                                                <EyeIcon size={18} />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            <p>{t("general_module.view") || "View"}</p>
                                        </TooltipContent>
                                    </Tooltip>
                                )}

                                {canReview && isPending && (
                                    <>
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon-sm"
                                                    variant="lightSuccess"
                                                    onClick={() =>
                                                        handleOpenApproveModal(
                                                            row.original._id,
                                                            row.original.sitePenaltyAmount,
                                                            row.original.comments,
                                                            resolveEntityId(row.original.guardId),
                                                            row.original.date || row.original.createdAt,
                                                            row.original.guardName
                                                        )
                                                    }
                                                >
                                                    <Check size={18} />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                <p>{t("penalty.approve") || "Approve"}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon-sm"
                                                    variant="lightDanger"
                                                    onClick={() => handleOpenRejectModal(row.original._id)}
                                                >
                                                    <X size={18} />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                <p>{t("penalty.reject") || "Reject"}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    </>
                                )}

                                {canRevoke && isApproved && (
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                size="icon-sm"
                                                variant="lightDanger"
                                                onClick={() =>
                                                    handleOpenRevokeModal(row.original._id, {
                                                        isDayFinalAttendanceAction:
                                                            row.original.isDayFinalAttendanceAction,
                                                        hasPreviousDayFinalAction:
                                                            row.original.hasPreviousDayFinalAction,
                                                        previousDayFinalActionLabel:
                                                            row.original.previousDayFinalActionLabel,
                                                        previousDayFinalRejectionActionType:
                                                            row.original
                                                                .previousDayFinalRejectionActionType,
                                                        previousDayFinalPenaltyAmount:
                                                            row.original.previousDayFinalPenaltyAmount,
                                                    })
                                                }
                                            >
                                                <Undo2 size={18} />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            <p>{t("penalty.revoke") || "Revoke"}</p>
                                        </TooltipContent>
                                    </Tooltip>
                                )}
                            </div>
                        </TooltipProvider>
                    );
                },
            },
        ];

        if (userType === UserType.SITE_MANAGEMENT) {
            return cols.filter((col: any) => col.accessorKey !== "siteName");
        }
        return cols;
    }, [
        limit,
        currentPage,
        lng,
        webUser,
        companyId,
        userType,
        permissions,
        companyTimezone,
        t,
        navigateTo,
        isSiteSupervisorWorkforceTab,
    ]);


    const moduleTabColClass = canViewAttendance
        ? showSelfieTab
            ? "grid-cols-2 sm:grid-cols-5 max-w-[1100px]"
            : "grid-cols-2 sm:grid-cols-4 max-w-[900px]"
        : showSelfieTab
          ? "grid-cols-3 max-w-[620px]"
          : "grid-cols-2 max-w-[420px]";

    const moduleTabsList = showModuleTabs ? (
        <TabsList className={`grid w-full ${moduleTabColClass}`}>
            <TabsTrigger value="standard" className="gap-0">
                {t("penalty.penalties") || "Penalties"}
                <TabPendingBadge count={pendingPenalties} />
            </TabsTrigger>
            {showSelfieTab && (
                <TabsTrigger value="selfie" className="gap-0">
                    {t("penalty.selfie_penalties") || "Selfie"}
                    <TabPendingBadge count={pendingSelfiePenalties} />
                </TabsTrigger>
            )}
            <TabsTrigger value="task" className="gap-0">
                {t("penalty.task_penalties") || "Task Penalties"}
            </TabsTrigger>
            {canViewAttendance && (
                <>
                    <TabsTrigger value="attendance" className="gap-0">
                        {t("attendance.approval_list") || "Attendance Approval"}
                        <TabPendingBadge count={pendingAttendanceApprovals} />
                    </TabsTrigger>
                    <TabsTrigger value="manual" className="gap-0">
                        {t("attendance.manual_entry_list") || "Manual Attendance Entry"}
                        <TabPendingBadge count={pendingManualEntries} />
                    </TabsTrigger>
                </>
            )}
        </TabsList>
    ) : null;

    const penaltiesListContent = (
                    <div className="mt-0">
                    <DataTable
                        columns={columns}
                        data={listData?.data || []}
                        searchKey="guardName"
                        searchPlaceholder={t("common.search") || "Search..."}
                        onSearch={(val) => { setSearchText(val); setCurrentPage(1); }}
                        inlineHeaderFilters
                        totalCount={listData?.meta?.total ?? 0}
                        currentPage={currentPage}
                        limit={limit}
                        totalPages={Math.ceil((listData?.meta?.total ?? 0) / limit)}
                        onPageChange={(page) => setCurrentPage(page)}
                        handleLimitChange={(l) => { setLimit(l); setCurrentPage(1); }}
                        showCheckbox={false}
                        showPagination={true}
                        isLoading={isListLoading}
                        headerActions={
                            <div className="flex flex-wrap items-center gap-2">
                                {(listData?.meta?.total ?? 0) > 0 && (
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
                                {!revocableOnly &&
                                    (userType === UserType.COMPANY ||
                                        (userType === UserType.COMPANY_ROLE &&
                                            permissions.includes("penalty_add"))) && (
                                    <Button
                                        onClick={() => setIsIssueModalOpen(true)}
                                        className="flex items-center gap-1.5"
                                    >
                                        <NotebookTabs className="w-4 h-4" />
                                        {t("penalty.issue_penalty") || "Issue Penalty"}
                                    </Button>
                                )}
                            </div>
                        }
                        headerDatePicker={
                            lockedDateRange ? undefined : (
                                <DatePickerRange
                                    className="!px-0 w-full"
                                    noMaxDate
                                    startDate={startDate}
                                    endDate={endDate}
                                    setStartDate={(d) => { setStartDate(d); setCurrentPage(1); }}
                                    setEndDate={(d) => { setEndDate(d); setCurrentPage(1); }}
                                    timezone={companyTimezone}
                                />
                            )
                        }
                        headerFilters={
                            <>
                                {canFilterBySite && (
                                    <>
                                        <Select
                                            value={siteId}
                                            onValueChange={(value) => {
                                                const next =
                                                    value === "all" || value === " " ? "" : value;
                                                setSiteId(next);
                                                setSiteSupervisorId("");
                                                setCurrentPage(1);
                                            }}
                                        >
                                            <SelectTrigger
                                                className="h-9 w-[220px] shrink-0"
                                                title={
                                                    t("penalty.select_site") ||
                                                    t("site.select_site") ||
                                                    "Select Site Management"
                                                }
                                            >
                                                <SelectValue
                                                    placeholder={
                                                        t("penalty.select_site") ||
                                                        t("site.select_site") ||
                                                        "Select Site Management"
                                                    }
                                                />
                                            </SelectTrigger>
                                            <SelectContent
                                                showSearch={true}
                                                searchPlaceholder={
                                                    t("penalty.search_site") ||
                                                    t("site.search_site") ||
                                                    "Search Site Management"
                                                }
                                            >
                                                <SelectGroup>
                                                    <SelectItem value="all">{t("common.all") || "All"}</SelectItem>
                                                    {(siteManagementData || []).map((site: any) => (
                                                        <SelectItem key={site._id} value={site._id}>
                                                            {site.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                        {!isSiteSupervisorWorkforceTab && (
                                        <Select
                                            value={siteSupervisorId}
                                            onValueChange={(value) => {
                                                setSiteSupervisorId(
                                                    value === "all" || value === " " ? "" : value
                                                );
                                                setCurrentPage(1);
                                            }}
                                        >
                                            <SelectTrigger
                                                className="h-9 w-[220px] shrink-0"
                                                title={
                                                    t("site.select_site_supervisor_filter") ||
                                                    t("site.select_site_supervisor") ||
                                                    "Select Site Supervisor"
                                                }
                                            >
                                                <SelectValue
                                                    placeholder={
                                                        t("site.select_site_supervisor_filter") ||
                                                        t("site.select_site_supervisor") ||
                                                        "Select Site Supervisor"
                                                    }
                                                />
                                            </SelectTrigger>
                                            <SelectContent
                                                showSearch={true}
                                                searchPlaceholder={
                                                    t("site.search_site_supervisor") ||
                                                    "Search Site Supervisor..."
                                                }
                                            >
                                                <SelectGroup>
                                                    <SelectItem value="all">{t("common.all") || "All"}</SelectItem>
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
                                        )}
                                    </>
                                )}
                                {!revocableOnly && (
                                    <Select
                                        value={statusFilter === "ALL" ? "" : statusFilter}
                                        onValueChange={(val) => {
                                            setStatusFilter(!val || val === "ALL" || val === " " ? "ALL" : val);
                                            setCurrentPage(1);
                                        }}
                                    >
                                        <SelectTrigger className="w-[180px] h-9 shrink-0">
                                            <SelectValue placeholder={t("common.select_status") || "Select Status"} />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="ALL">{t("common.all") || "All"}</SelectItem>
                                            <SelectItem value="PENDING">{t("penalty.pending") || "Pending"}</SelectItem>
                                            <SelectItem value="APPROVED">{t("penalty.approved") || "Approved"}</SelectItem>
                                            <SelectItem value="REJECTED">{t("penalty.rejected") || "Rejected"}</SelectItem>
                                            <SelectItem value="REVOKED">{t("penalty.revoked") || "Revoked"}</SelectItem>
                                        </SelectContent>
                                    </Select>
                                )}
                            </>
                        }
                    />
                    </div>
    );

    const moduleTabContent = showModuleTabs ? (
        <>
            {showSelfieTab && activeTab === "selfie" && (
                <div className="mt-0">
                    <MissedSelfieList
                        key={`selfie-${assigneeUserTypeFilter}`}
                        t={t}
                        lng={lng}
                        dayFinalActionsOnly
                        hideSendReminder
                        lockedDateRange={lockedDateRange}
                        assigneeUserType={
                            showWorkforceTabs ? Number(assigneeUserTypeFilter) : undefined
                        }
                    />
                </div>
            )}

            {activeTab === "standard" && penaltiesListContent}

            <TabsContent value="task" className="mt-0">
                <TaskPenaltyList
                    t={t}
                    lng={lng}
                    revocableOnly={revocableOnly}
                    lockedDateRange={lockedDateRange}
                    assigneeUserType={
                        showWorkforceTabs ? Number(assigneeUserTypeFilter) : undefined
                    }
                />
            </TabsContent>

            {canViewAttendance && (
                <>
                    <TabsContent value="attendance" className="mt-0">
                        <AttendanceApprovalList
                            t={t}
                            lng={lng}
                            hasPenalty="true"
                            revocableOnly={revocableOnly}
                            lockedDateRange={lockedDateRange}
                            hideWorkforceTabs
                            assigneeUserType={
                                showWorkforceTabs ? Number(assigneeUserTypeFilter) : undefined
                            }
                        />
                    </TabsContent>

                    <TabsContent value="manual" className="mt-0">
                        <ManualEntryList
                            t={t}
                            lng={lng}
                            hasPenalty="true"
                            revocableOnly={revocableOnly}
                            lockedDateRange={lockedDateRange}
                            hideWorkforceTabs
                            assigneeUserType={
                                showWorkforceTabs ? Number(assigneeUserTypeFilter) : undefined
                            }
                        />
                    </TabsContent>
                </>
            )}
        </>
    ) : (
        penaltiesListContent
    );

    const modals = (
        <>
            <IssuePenaltyModal
                open={isIssueModalOpen}
                close={() => setIsIssueModalOpen(false)}
                t={t}
                defaultAssigneeUserType={
                    showWorkforceTabs ? Number(assigneeUserTypeFilter) : undefined
                }
                onSuccess={() => {
                    refetch();
                    queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
                    queryClient.invalidateQueries(["penalty-tabs-pending-counts"]);
                }}
            />
            <ApprovePenaltyModal
                open={approveModalOpen}
                close={() => {
                    setApproveModalOpen(false);
                    setApprovePenaltyId(null);
                    setApproveAmount(null);
                    setApproveComment(null);
                    setApproveGuardId(null);
                    setApprovePenaltyDate(null);
                    setApproveEmployeeName(null);
                }}
                sitePenaltyAmount={approveAmount ?? 0}
                siteComment={approveComment}
                defaultCompanyPenaltyAmount={approveAmount != null ? approveAmount : null}
                employeeName={approveEmployeeName}
                guardId={approveGuardId}
                penaltyDate={approvePenaltyDate}
                companyTimezone={companyTimezone}
                t={t}
                onSubmit={handleApproveSubmit}
            />
            <RejectPenaltyModal
                open={rejectModalOpen}
                close={() => {
                    setRejectModalOpen(false);
                    setRejectPenaltyId(null);
                }}
                onSubmit={handleRejectSubmit}
                t={t}
            />
            <RevokePenaltyModal
                open={revokeModalOpen}
                close={() => {
                    setRevokeModalOpen(false);
                    setRevokePenaltyId(null);
                    setRevokeIsDayFinal(false);
                    setRevokePreviousActionExists(false);
                    setRevokePreviousActionLabel(null);
                    setRevokePreviousRejectionActionType(null);
                    setRevokePreviousPenaltyAmount(null);
                }}
                onSubmit={handleRevokeSubmit}
                t={t}
                isDayFinalAttendanceAction={revokeIsDayFinal}
                previousActionExists={revokePreviousActionExists}
                previousActionLabel={revokePreviousActionLabel}
                previousRejectionActionType={revokePreviousRejectionActionType}
                previousPenaltyAmount={revokePreviousPenaltyAmount}
            />
        </>
    );

    const moduleTabsShell = showModuleTabs ? (
        <Tabs
            value={activeTab}
            onValueChange={selectModuleTab}
            className="space-y-6"
        >
            {moduleTabsList}
            {moduleTabContent}
        </Tabs>
    ) : (
        moduleTabContent
    );

    if (!showWorkforceTabs || lockedWorkforce) {
        return (
            <div className="space-y-6">
                {moduleTabsShell}
                {modals}
            </div>
        );
    }

    // Main tabs: Employees | Site Supervisors
    return (
        <div className="space-y-6">
            <Tabs
                value={workforceTab}
                onValueChange={(value) => {
                    const next = value as PenaltyWorkforceTab;
                    setWorkforceTab(next);
                    if (next === "siteSupervisor") {
                        setSiteSupervisorId("");
                        if (activeTab === "selfie") {
                            setActiveTab("standard");
                            syncQueryParam(router, searchParams, "module", "standard");
                        }
                    }
                    setCurrentPage(1);
                    syncWorkforceToUrl(router, searchParams, next);
                }}
                className="space-y-6"
            >
                <TabsList className="grid w-full max-w-[480px] grid-cols-2">
                    <TabsTrigger value="employee" className="gap-0">
                        {t("attendance.tab_employees") || "Employees"}
                        <TabPendingBadge count={employeeWorkforceCount} />
                    </TabsTrigger>
                    <TabsTrigger value="siteSupervisor">
                        {t("attendance.tab_site_supervisors") || "Site Supervisors"}
                    </TabsTrigger>
                </TabsList>

                {moduleTabsShell}
            </Tabs>
            {modals}
        </div>
    );
};

export default PenaltyList;
