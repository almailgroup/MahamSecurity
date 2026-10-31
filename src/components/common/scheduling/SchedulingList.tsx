"use client";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { CalendarClock, Edit, EyeIcon, Loader, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "react-query";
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
import { Badge } from "@/components/ui/badge";
import { handleApiError } from "@/lib/validation";
import { toast } from "react-toastify";
import SchedulingModal from "@/modals/SchedulingModal";
import ChangeSchedulePeriodModal, {
    type ChangePeriodScheduleContext,
} from "@/modals/ChangeSchedulePeriodModal";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    cancelScheduling,
    deleteScheduling,
    schedulingListApi,
    SchedulingPayload,
    siteSchedulingList,
} from "@/actions/schedulingAction";
import moment from "moment-timezone";
import { sitesList } from "@/actions/siteAction";
import { getGuardList } from "@/actions/authAction";
import { siteSupervisorList } from "@/actions/siteSupervisorAction";
import DatePickerRange from "@/components/ui/DatePicker";
import SchedulingViewModal from "@/modals/SchedulingViewModal";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { convertToEnglishNumerals, formatTableRowIndex } from "@/utils/numeralUtils";
import { formatDateInTimezone, formatPickerDateAsYmd, getTimezoneTodayYmd } from "@/helpers/timezoneHelper";
import { getChangePeriodMinYmd } from "@/lib/schedulingDateHelper";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { parseWorkforceTab, syncWorkforceToUrl } from "@/helpers/workforceUrlHelper";

type SchedulingWorkforceTab = "employee" | "siteSupervisor";

const SchedulingList = ({ t, lng }: { t: TranslationFunction; lng: string }) => {
    const params = useParams() as { webUser?: string };
    const webUser = params?.webUser || "";
    const [searchText, setSearchText] = useState("");
    const [searchInputValue, setSearchInputValue] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [openModal, setOpenModal] = useState(false);
    const [isAddBtnLoading, setIsAddBtnLoading] = useState(false);
    const [openChangePeriodModal, setOpenChangePeriodModal] = useState(false);
    const [changePeriodContext, setChangePeriodContext] = useState<ChangePeriodScheduleContext | null>(
        null
    );
    const [editData, setEditData] = useState<SchedulingPayload | null>(null);
    const [filterOption, setFilterOption] = useState("");
    const [siteId, setSiteId] = useState<string>("");
    const router = useRouter();
    const searchParams = useSearchParams();
    const [workforceTab, setWorkforceTab] = useState<SchedulingWorkforceTab>(
        () =>
            (parseWorkforceTab(searchParams?.get("workforce")) as SchedulingWorkforceTab | null) ??
            "employee"
    );
    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);
    const [openViewModal, setViewOpenModal] = useState(false);
    const [viewData, setViewData] = useState<SchedulingPayload | null>(null);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const companyTimezone = adminData?.attendanceTimezone ?? "";
    const todayYmd = getTimezoneTodayYmd(companyTimezone);
    const showWorkforceTabs = [
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.SITE_MANAGEMENT,
    ].includes(adminData?.userType);
    const assigneeUserTypeFilter = useMemo(
        () =>
            workforceTab === "siteSupervisor"
                ? String(UserType.SITE_SUPERVISOR)
                : String(UserType.GUARD),
        [workforceTab]
    );

    // Always land on page 1 when switching Employees ↔ Site Supervisors
    useEffect(() => {
        setCurrentPage(1);
    }, [workforceTab]);

    const { data: siteData } = useQuery(
        useMemo(() => ["siteList"], []),
        async () => {
            const response = await sitesList({});
            if (response?.status == 2) {
                handleApiError(response);
            }
            return response?.data;
        },
        {
            enabled:
                adminData?.userType !== UserType.SITE_MANAGEMENT &&
                (adminData?.userType !== UserType.COMPANY_ROLE || permissions.includes("site_list")),
            refetchOnWindowFocus: false,
        }
    );

    const {
        data: listResult,
        isFetching,
        refetch,
    } = useQuery(
        useMemo(
            () => [
                "scheduling-list",
                currentPage,
                limit,
                searchText,
                filterOption,
                siteId,
                assigneeUserTypeFilter,
                endDate,
            ],
            [
                currentPage,
                limit,
                searchText,
                filterOption,
                siteId,
                assigneeUserTypeFilter,
                endDate,
            ]
        ),
        async () => {
            const response = await schedulingListApi({
                search: searchText,
                page: currentPage,
                limit: limit,
                isCancel: filterOption.trim(),
                siteId: siteId === "all" ? "" : siteId,
                fromDate: formatPickerDateAsYmd(startDate) ?? "",
                toDate: formatPickerDateAsYmd(endDate) ?? "",
                assigneeUserType: showWorkforceTabs
                    ? Number(assigneeUserTypeFilter)
                    : undefined,
            });
            if (response?.status == 2) {
                handleApiError(response);
                return { rows: [] as any[], total: 0 };
            }
            // Keep total on the active query (avoid stale Employees total on Site Supervisors)
            return {
                rows: Array.isArray(response?.data) ? response.data : [],
                total: Number(response?.meta?.total) || 0,
            };
        },
        {
            enabled: adminData?.userType !== UserType.SITE_MANAGEMENT,
            refetchOnWindowFocus: false,
        }
    );

    const { data: listSchedulingResult, isFetching: isFetchingSiteData } = useQuery(
        useMemo(
            () => [
                "site-scheduling-list",
                currentPage,
                limit,
                searchText,
                endDate,
                assigneeUserTypeFilter,
            ],
            [currentPage, limit, searchText, endDate, assigneeUserTypeFilter]
        ),
        async () => {
            const response = await siteSchedulingList({
                search: searchText,
                page: currentPage,
                limit: limit,
                fromDate: formatPickerDateAsYmd(startDate),
                toDate: formatPickerDateAsYmd(endDate),
                assigneeUserType: showWorkforceTabs
                    ? Number(assigneeUserTypeFilter)
                    : undefined,
            });
            if (response?.status == 2) {
                handleApiError(response);
                return { rows: [] as any[], total: 0 };
            }
            return {
                rows: Array.isArray(response?.data) ? response.data : [],
                total: Number(response?.meta?.total) || 0,
            };
        },
        {
            enabled: adminData?.userType === UserType.SITE_MANAGEMENT,
            refetchOnWindowFocus: false,
        }
    );

    const listData = listResult?.rows;
    const listSchedulingData = listSchedulingResult?.rows;
    const total =
        adminData?.userType === UserType.SITE_MANAGEMENT
            ? listSchedulingResult?.total ?? 0
            : listResult?.total ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / limit) || 1);

    // If filters/tab shrink results, don't stay on an out-of-range page
    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(1);
        }
    }, [currentPage, totalPages]);

    // Handle search input
    const handleSearch = (value: string) => {
        setSearchText(value);
        setCurrentPage(1); // Reset to first page when searching
    };

    const handleClearSearch = () => {
        setSearchInputValue("");
        handleSearch("");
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

    const handleEditData = (data: SchedulingPayload) => {
        setEditData(data);
        setOpenModal(true);
    };

    /** Block Add Scheduling until Site Management + active workforce assignees exist. */
    const handleAddScheduling = async () => {
        setIsAddBtnLoading(true);
        try {
            const isEmployeeTab = workforceTab === "employee";
            const [siteRes, assigneeRes] = await Promise.all([
                sitesList({ page: 1, limit: 500, isActive: "1", isPermission: true }),
                isEmployeeTab
                    ? getGuardList({ page: 1, limit: 500, isActive: "1", isPermission: true })
                    : siteSupervisorList({ page: 1, limit: 500, isActive: "1" }),
            ]);

            if (siteRes?.status === 2) {
                toast.error(
                    (typeof siteRes?.error === "string" && siteRes.error) ||
                        siteRes?.error?.error ||
                        t("scheduling.prerequisites_missing_site")
                );
                return;
            }
            if (assigneeRes?.status === 2) {
                toast.error(
                    (typeof assigneeRes?.error === "string" && assigneeRes.error) ||
                        assigneeRes?.error?.error ||
                        (isEmployeeTab
                            ? t("scheduling.prerequisites_missing_employee")
                            : t("scheduling.prerequisites_missing_site_supervisor"))
                );
                return;
            }

            const sites = ((siteRes?.data ?? []) as { isActive?: number }[]).filter(
                (item) => item.isActive !== 0
            );
            const assignees = Array.isArray(assigneeRes?.data) ? assigneeRes.data : [];

            const missingMessages: string[] = [];
            if (sites.length === 0) {
                missingMessages.push(t("scheduling.prerequisites_missing_site"));
            }
            if (assignees.length === 0) {
                missingMessages.push(
                    isEmployeeTab
                        ? t("scheduling.prerequisites_missing_employee")
                        : t("scheduling.prerequisites_missing_site_supervisor")
                );
            }

            if (missingMessages.length > 0) {
                await Swal.fire({
                    title: t("scheduling.prerequisites_missing_title"),
                    icon: "warning",
                    html: `<ul style="text-align:left;margin:0;padding-left:1.25rem;">${missingMessages
                        .map((msg) => `<li>${msg}</li>`)
                        .join("")}</ul>`,
                });
                return;
            }

            setEditData(null);
            setOpenModal(true);
        } catch (error: unknown) {
            const message =
                error instanceof Error ? error.message : t("cms.something_went_wrong");
            Swal.fire(t("common.error"), message, "error");
        } finally {
            setIsAddBtnLoading(false);
        }
    };

    const handleChangePeriodForRow = (data: SchedulingPayload) => {
        const guardId = data?.guard?._id;
        const fromDateRaw = data?.fromDate
            ? formatDateInTimezone(data.fromDate, companyTimezone, "YYYY-MM-DD")
            : "";
        const toDateRaw = data?.toDate
            ? formatDateInTimezone(data.toDate, companyTimezone, "YYYY-MM-DD")
            : "";
        const fromDate = fromDateRaw && fromDateRaw !== "-" ? fromDateRaw : "";
        const toDate = toDateRaw && toDateRaw !== "-" ? toDateRaw : "";
        if (!guardId || !fromDate || !toDate) return;
        const earliestChangeYmd = getChangePeriodMinYmd({
            todayYmd,
            scheduleFromYmd: fromDate,
            shiftStartTime: data?.shift?.startTime,
            timezone: companyTimezone,
        });
        if (earliestChangeYmd > toDate) {
            toast.error(
                t("scheduling.Cannot_change_started_scheduling") ||
                    "Cannot change a schedule that has already started."
            );
            return;
        }
        setChangePeriodContext({
            schedulingId: data?._id,
            assigneeId: guardId,
            guardName: data?.guard?.name,
            siteId: data?.site?._id || "",
            siteName: data?.site?.name,
            assigneeUserType: Number(data?.assigneeUserType) || UserType.GUARD,
            fromDate,
            toDate,
            shiftStartTime: data?.shift?.startTime,
        });
        setOpenChangePeriodModal(true);
    };

    const handleChangePeriodModalClose = () => {
        setOpenChangePeriodModal(false);
        setChangePeriodContext(null);
    };

    // Handle modal close
    const handleModalClose = () => {
        setOpenModal(false);
        setEditData(null);
    };

    const handleViewData = (data: SchedulingPayload) => {
        setViewData(data);
        setViewOpenModal(true);
    };

    const handleViewModalClose = () => {
        setViewOpenModal(false);
        setViewData(null);
    };

    // update status
    const handleChangeStatus = async (data: SchedulingPayload) => {
        if (data.isCancel === 2) {
            Swal.fire(t("common.error"), t("scheduling.Cannot_reactivate_cancelled_scheduling"), "error");
            return;
        }

        const action = data.isCancel === 1 ? t("common.cancell") : t("common.active");
        const status = data.isCancel === 1 ? t("common.cancelled") : t("common.activated");

        const confirmed = await Swal.fire({
            title: t("scheduling.statusConfirmTitle"),
            html: `
                <p style="margin-bottom:16px;color:#545454;font-size:1.125em;">${t("scheduling.statusConfirmText", { action })}</p>
                <div style="
                    background-color: #fffbeb;
                    border-left: 4px solid #f59e0b;
                    border-radius: 4px;
                    padding: 12px 16px;
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    text-align: left;
                    margin-top: 24px;
                ">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#d97706" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink: 0;">
                        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                        <line x1="12" y1="9" x2="12" y2="13"></line>
                        <line x1="12" y1="17" x2="12.01" y2="17"></line>
                    </svg>
                    <span style="color: #92400e; font-weight: 500; font-size: 14.5px;">${t("scheduling.delete_tasks_inactive")}</span>
                </div>
            `,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await cancelScheduling(data?._id);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), response.error?.error || t("common.failedToUpdate"), "error");
                        return false;
                    } else {
                        Swal.fire(t("common.success"), t("scheduling.statusSuccess", { status }), "success");
                        return true;
                    }
                } catch (error: any) {
                    Swal.fire(t("common.error"), error.message || t("common.failedToUpdate"), "error");
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            refetch();
        }
    };

    const handleDelete = async (data: SchedulingPayload) => {
        const confirmed = await Swal.fire({
            title: t("scheduling.deleteConfirmTitle"),
            html: `
                <p style="margin-bottom:16px;color:#545454;font-size:1.125em;">${t("scheduling.deleteConfirmText")}</p>
                <div style="
                    background-color: #fffbeb;
                    border-left: 4px solid #f59e0b;
                    border-radius: 4px;
                    padding: 12px 16px;
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    text-align: left;
                    margin-top: 24px;
                ">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#d97706" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink: 0;">
                        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                        <line x1="12" y1="9" x2="12" y2="13"></line>
                        <line x1="12" y1="17" x2="12.01" y2="17"></line>
                    </svg>
                    <span style="color: #92400e; font-weight: 500; font-size: 14.5px;">${t("scheduling.delete_tasks_inactive")}</span>
                </div>
            `,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deleteScheduling(data?._id);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), response.error?.error || t("common.failedToDelete"), "error");
                        return false;
                    } else {
                        Swal.fire(t("common.success"), t("scheduling.deleteSuccess"), "success");
                        return true;
                    }
                } catch (error: any) {
                    Swal.fire(t("common.error"), error.message || t("common.failedToDelete"), "error");
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            refetch();
        }
    };

    const isSiteLogin = adminData?.userType === UserType.SITE_MANAGEMENT;

    // Define table columns
    const columns: ColumnDef<SchedulingPayload>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        // {
        //     accessorKey: "guard.name",
        //     header: t("guard_module.guard_name"),
        // },
        {
            accessorKey: "guard.name",
            header:
                workforceTab === "siteSupervisor"
                    ? t("scheduling.supervisor_name") || "Supervisor Name"
                    : t("scheduling.employee_name") || "Employee Name",
            cell: ({ row }) => {
                const data: any = row.original;
                const guardStatus = data.guard?.isActive;
                const employeeName = data.guard?.name || data.name;
                const employeeId = data.guard?._id || data.assigneeId;
                const isSiteSupervisorAssignee =
                    Number(data.assigneeUserType) === UserType.SITE_SUPERVISOR;
                const companyId =
                    data.companyId ||
                    adminData?.companyId ||
                    (adminData?.userType === UserType.COMPANY ? adminData?._id : undefined);
                const employeeDetailHref = employeeId
                    ? isSiteSupervisorAssignee
                        ? `/${lng}/${webUser}/site-supervisor/view?id=${employeeId}${
                              companyId ? `&companyId=${companyId}` : ""
                          }`
                        : `/${lng}/${webUser}/guard/view?id=${employeeId}${
                              companyId ? `&companyId=${companyId}` : ""
                          }`
                    : null;

                return (
                    <div className="flex min-w-0 flex-col items-start gap-1">
                        {employeeDetailHref && employeeName ? (
                            <a
                                href={employeeDetailHref}
                                data-table-truncate="true"
                                className="block w-full min-w-0 truncate text-sm text-foreground no-underline hover:underline hover:text-foreground visited:text-foreground visited:no-underline active:text-foreground active:no-underline focus:text-foreground focus:no-underline focus-visible:outline-none"
                                title={employeeName}
                            >
                                {employeeName}
                            </a>
                        ) : (
                            <TableTruncatedCell
                                value={employeeName}
                                className="text-sm"
                            />
                        )}
                        {guardStatus !== 1 && guardStatus !== undefined && (
                            <Badge variant="lightDanger" className="text-xs px-1.5 py-0.5">
                                {t("common.inactived")}
                            </Badge>
                        )}
                    </div>
                );
            },
        },
        ...(!isSiteLogin
            ? [
                  {
                      accessorKey: "site.name",
                      header: t("site.site_management") || t("site.site_name"),
                      cell: ({ row }) => {
                          const data: any = row.original;
                          const siteStatus = data.site?.isActive;
                          const siteName = data.site?.name || data.name;
                          const siteDetailId = data.site?._id || data.siteId;
                          const companyId =
                              data.companyId ||
                              adminData?.companyId ||
                              (adminData?.userType === UserType.COMPANY
                                  ? adminData?._id
                                  : undefined);
                          const siteDetailHref = siteDetailId
                              ? `/${lng}/${webUser}/site/view?id=${siteDetailId}${
                                    companyId ? `&companyId=${companyId}` : ""
                                }`
                              : null;

                          return (
                              <div className="flex min-w-0 flex-col items-start gap-1">
                                  {siteDetailHref && siteName ? (
                                      <a
                                          href={siteDetailHref}
                                          data-table-truncate="true"
                                          className="block w-full min-w-0 truncate text-sm text-foreground no-underline hover:underline hover:text-foreground visited:text-foreground visited:no-underline active:text-foreground active:no-underline focus:text-foreground focus:no-underline focus-visible:outline-none"
                                          title={siteName}
                                      >
                                          {siteName}
                                      </a>
                                  ) : (
                                      <TableTruncatedCell value={siteName} className="text-sm" />
                                  )}
                                  {siteStatus !== 1 && siteStatus !== undefined && (
                                      <Badge
                                          variant="lightDanger"
                                          className="text-xs px-1.5 py-0.5"
                                      >
                                          {t("common.inactived")}
                                      </Badge>
                                  )}
                              </div>
                          );
                      },
                  } as ColumnDef<SchedulingPayload>,
              ]
            : []),
        {
            accessorKey: "shift.shiftName",
            header: t("shifting.shift_name"),
            cell: ({ row }) => {
                const data: any = row.original;
                const shiftStatus = data.shift?.isActive;

                return (
                    <div className="flex min-w-0 flex-col items-start gap-1">
                        <TableTruncatedCell
                            value={data.shift?.shiftName || data.name}
                            className="text-sm"
                        />
                        {shiftStatus !== 1 && shiftStatus !== undefined && (
                            <Badge variant="lightDanger" className="text-xs px-1.5 py-0.5">
                                {t("common.inactived")}
                            </Badge>
                        )}
                    </div>
                );
            },
        },
        {
            header: t("shifting.shift_time"),
            accessorFn: (row) => `${row.shift?.startTime} - ${row.shift?.endTime}`,
            cell: ({ row }) => {
                const start = row.original.shift?.startTime;
                const end = row.original.shift?.endTime;

                if (!start || !end) return "-";

                const formattedStart = moment(start, "HH:mm").format("hh:mm A");
                const formattedEnd = moment(end, "HH:mm").format("hh:mm A");

                return `${formattedStart} - ${formattedEnd}`;
            },
        },
        {
            accessorKey: "fromDate",
            header: t("scheduling.from_date"),
            cell: ({ getValue }) => {
                const value = getValue() as string | undefined;
                return formatDateInTimezone(value, companyTimezone);
            },
        },
        {
            accessorKey: "toDate",
            header: t("scheduling.to_date"),
            cell: ({ getValue }) => {
                const value = getValue() as string | undefined;
                return formatDateInTimezone(value, companyTimezone);
            },
        },
        {
            accessorKey: "isCancel",
            header: t("scheduling.is_cancel"),
            cell: ({ row }) => {
                const data: any = row.original;
                const toDateRaw = data.toDate
                    ? formatDateInTimezone(data.toDate, companyTimezone, "YYYY-MM-DD")
                    : "";
                const toDate = toDateRaw && toDateRaw !== "-" ? toDateRaw : null;
                const canChangeStatus = toDate && toDate > todayYmd;

                const isCompany = adminData?.userType === UserType.COMPANY;
                const isSupervisor = adminData?.userType === UserType.COMPANY_ROLE;
                const canUpdate = isCompany || (isSupervisor && permissions.includes("scheduling_update"));

                // SITE user: read-only badge
                if (adminData?.userType === UserType.SITE_MANAGEMENT) {
                    return (
                        <Badge variant={data?.isCancel === 1 ? "lightSuccess" : "lightDanger"}>
                            {data?.isCancel === 1 ? t("common.actived") : t("scheduling.cancelled")}
                        </Badge>
                    );
                }

                // COMPANY/SUPERVISOR with permission: interactive badge
                return (
                    <div>
                        {data?.guard?.isDeleted === 0 &&
                            data?.shift?.isDeleted === 0 &&
                            data?.site?.isDeleted === 0 &&
                            canChangeStatus &&
                            canUpdate ? (
                            <button onClick={() => handleChangeStatus(data)} className="btn btn-link">
                                <Badge variant={data?.isCancel === 1 ? "lightSuccess" : "lightDanger"}>
                                    {data?.isCancel === 1 ? t("common.actived") : t("scheduling.cancelled")}
                                </Badge>
                            </button>
                        ) : (
                            <Badge variant={data?.isCancel === 1 ? "lightSuccess" : "lightDanger"}>
                                {data?.isCancel === 1 ? t("common.actived") : t("scheduling.cancelled")}
                            </Badge>
                        )}
                    </div>
                );
            },
        },

        {
            id: "actions",
            header: t("general_module.action"),
            cell: ({ row }) => {
                const data: any = row.original;
                const toDateRaw = data.toDate
                    ? formatDateInTimezone(data.toDate, companyTimezone, "YYYY-MM-DD")
                    : "";
                const toDate = toDateRaw && toDateRaw !== "-" ? toDateRaw : null;
                const fromDateRaw = data.fromDate
                    ? formatDateInTimezone(data.fromDate, companyTimezone, "YYYY-MM-DD")
                    : "";
                const fromDate = fromDateRaw && fromDateRaw !== "-" ? fromDateRaw : null;
                const canEdit = toDate && toDate > todayYmd;
                const hasScheduleStarted = !fromDate || fromDate <= todayYmd;
                const earliestChangeYmd = getChangePeriodMinYmd({
                    todayYmd,
                    scheduleFromYmd: fromDate,
                    shiftStartTime: data?.shift?.startTime,
                    timezone: companyTimezone,
                });
                const canChangePeriod =
                    !!toDate &&
                    earliestChangeYmd <= toDate &&
                    data?.isCancel === 1 &&
                    data?.guard?.isDeleted === 0 &&
                    data?.shift?.isDeleted === 0 &&
                    data?.site?.isDeleted === 0;

                const isCompany = adminData?.userType === UserType.COMPANY;
                const isSupervisor = adminData?.userType === UserType.COMPANY_ROLE;
                const canUpdate = isCompany || (isSupervisor && permissions.includes("scheduling_update"));
                const canDelete =
                    !hasScheduleStarted &&
                    (isCompany || (isSupervisor && permissions.includes("scheduling_delete")));

                const siteStatus = data.site?.isActive;
                const shiftStatus = data.shift?.isActive;
                const guardStatus = data.guard?.isActive;

                return (
                    <TooltipProvider>
                        <div className="flex items-center gap-2">
                            {/* Always allow view */}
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

                            {/* Edit permission check */}
                            {data?.isCancel === 1 &&
                                siteStatus == 1 &&
                                shiftStatus == 1 &&
                                guardStatus == 1 &&
                                data?.guard?.isDeleted === 0 &&
                                data?.shift?.isDeleted === 0 &&
                                data?.site?.isDeleted === 0 &&
                                canEdit &&
                                canUpdate && (
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                size="icon-sm"
                                                variant="lightPrimary"
                                                onClick={() => handleEditData(row.original)}
                                            >
                                                <Edit size={20} />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            <p>{t("general_module.edit")}</p>
                                        </TooltipContent>
                                    </Tooltip>
                                )}

                            {/* Change period within this schedule date range */}
                            {canChangePeriod && canUpdate && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightPrimary"
                                            onClick={() => handleChangePeriodForRow(row.original)}
                                        >
                                            <CalendarClock size={20} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("scheduling.change_period")}</p>
                                    </TooltipContent>
                                </Tooltip>
                            )}

                            {/* Delete permission check */}
                            {canDelete && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button size="icon-sm" variant="lightDanger" onClick={() => handleDelete(row.original)}>
                                            <Trash2 size={20} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("general_module.delete")}</p>
                                    </TooltipContent>
                                </Tooltip>
                            )}
                        </div>
                    </TooltipProvider>
                );
            },
        },
    ];

    const isLoading = adminData?.userType === UserType.SITE_MANAGEMENT ? isFetchingSiteData : isFetching;

    const tableContent = (
        <>
            <DataTable
                tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
                columns={columns}
                data={
                    adminData?.userType === UserType.SITE_MANAGEMENT
                        ? listSchedulingData || []
                        : listData || []
                }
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
                headerDatePicker={
                    <SearchInput
                        placeholder={t("general_module.search")}
                        value={searchInputValue}
                        onChange={setSearchInputValue}
                        onSearch={handleSearch}
                        onClear={handleClearSearch}
                        className="w-[260px]"
                    />
                }
                headerFilters={
                    <div className="inline-flex flex-wrap items-center gap-2 m-0 p-0 w-fit">
                        <DatePickerRange
                            className="w-[230px] !px-0 -me-2"
                            inputClassName="h-10 w-full text-sm px-4"
                            noMaxDate={true}
                            startDate={startDate}
                            endDate={endDate}
                            setStartDate={setStartDate}
                            setEndDate={setEndDate}
                            timezone={companyTimezone}
                        />
                        <Select
                            value={filterOption}
                            onValueChange={(value) => {
                                setFilterOption(value.trim());
                                setCurrentPage(1);
                            }}
                        >
                            <SelectTrigger className="input-class text-muted w-[160px] h-10">
                                <SelectValue placeholder={t("common.select_status")} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    <SelectItem value=" ">{t("common.all")}</SelectItem>
                                    <SelectItem value="1">{t("common.actived")}</SelectItem>
                                    <SelectItem value="2">{t("scheduling.cancelled")}</SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>

                        {adminData?.userType !== UserType.SITE_MANAGEMENT &&
                            (adminData?.userType !== UserType.COMPANY_ROLE ||
                                permissions.includes("site_list")) && (
                                <Select
                                    value={siteId}
                                    onValueChange={(value: string) => {
                                        setSiteId(value === "all" ? "" : value);
                                        setCurrentPage(1);
                                    }}
                                >
                                    <SelectTrigger
                                        className="input-class text-muted w-[210px] h-10 shrink-0"
                                        title={t("shifting.select_site") || t("site.site_management")}
                                    >
                                        <SelectValue
                                            placeholder={
                                                t("shifting.select_site") ||
                                                t("site.site_management")
                                            }
                                        />
                                    </SelectTrigger>
                                    <SelectContent
                                        showSearch={true}
                                        searchPlaceholder={t("shifting.search_site")}
                                    >
                                        <SelectGroup>
                                            <SelectItem value="all">
                                                {t("common.all") || "All"}
                                            </SelectItem>
                                            {siteData?.map((site: any) => (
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
                    </div>
                }
                headerActions={
                    adminData?.userType !== UserType.SITE_MANAGEMENT &&
                    ([UserType.COMPANY].includes(adminData.userType) ||
                        (adminData.userType === UserType.COMPANY_ROLE &&
                            (permissions.includes("scheduling_add") ||
                                permissions.includes("scheduling_update")))) ? (
                        <div className="flex flex-wrap gap-2">
                            {([UserType.COMPANY].includes(adminData.userType) ||
                                (adminData.userType === UserType.COMPANY_ROLE &&
                                    permissions.includes("scheduling_add"))) && (
                                <Button
                                    type="button"
                                    onClick={handleAddScheduling}
                                    disabled={isAddBtnLoading}
                                >
                                    {isAddBtnLoading ? (
                                        <Loader className="mr-2 h-4 w-4 animate-spin" />
                                    ) : (
                                        <Plus className="mr-2 h-4 w-4" />
                                    )}
                                    {t("scheduling.add_scheduling")}
                                </Button>
                            )}
                            {([UserType.COMPANY].includes(adminData.userType) ||
                                (adminData.userType === UserType.COMPANY_ROLE &&
                                    permissions.includes("scheduling_update"))) && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => {
                                        setChangePeriodContext(null);
                                        setOpenChangePeriodModal(true);
                                    }}
                                >
                                    {t("scheduling.change_period")}
                                </Button>
                            )}
                        </div>
                    ) : null
                }
            />

            {openModal && (
                <SchedulingModal
                    open={openModal}
                    close={handleModalClose}
                    editData={editData}
                    t={t}
                    defaultAssigneeUserType={
                        showWorkforceTabs ? Number(assigneeUserTypeFilter) : undefined
                    }
                />
            )}

            {openChangePeriodModal && (
                <ChangeSchedulePeriodModal
                    open={openChangePeriodModal}
                    close={handleChangePeriodModalClose}
                    t={t}
                    scheduleContext={changePeriodContext}
                    defaultAssigneeUserType={
                        showWorkforceTabs ? Number(assigneeUserTypeFilter) : undefined
                    }
                />
            )}

            {openViewModal && (
                <SchedulingViewModal
                    open={openViewModal}
                    close={handleViewModalClose}
                    editData={viewData}
                    t={t}
                />
            )}
        </>
    );

    if (!showWorkforceTabs) {
        return tableContent;
    }

    return (
        <div className="space-y-6">
            <Tabs
                value={workforceTab}
                onValueChange={(value) => {
                    const next = value as SchedulingWorkforceTab;
                    setWorkforceTab(next);
                    setCurrentPage(1);
                    syncWorkforceToUrl(router, searchParams, next);
                }}
                className="space-y-6"
            >
                <TabsList className="grid w-full max-w-[480px] grid-cols-2">
                    <TabsTrigger value="employee">
                        {t("attendance.tab_employees") || "Employees"}
                    </TabsTrigger>
                    <TabsTrigger value="siteSupervisor">
                        {t("attendance.tab_site_supervisors") || "Site Supervisors"}
                    </TabsTrigger>
                </TabsList>
                {tableContent}
            </Tabs>
        </div>
    );
};

export default SchedulingList;
