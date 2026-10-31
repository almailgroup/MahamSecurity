"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Edit, Trash2, Plus, EyeIcon, FileText, Download } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "react-query";
import { getTaskList, deleteTaskAPi, updateTaskActiveStatusApi, exportTaskSummaryApi } from "@/actions/taskAction";
import { ExportFormat } from "@/actions/clientCommon";
import { toast } from "react-toastify";
import { sitesList } from "@/actions/siteAction";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import TaskModal from "@/modals/TaskModal";
import Swal from "sweetalert2";
import ImagePreviewModal from "../ImagePreviewModal";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import { DATA_TABLE_TRUNCATABLE_CLASS } from "@/components/common/tables/TableTruncatedCell";
import {
    EntityDetailLink,
    resolveCompanyIdForDetailLink,
    resolveEntityId,
} from "@/components/common/EntityDetailLink";
import { ToggleableTitle } from "@/components/common/ToggleableTitle";
import moment from "moment";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { UserType, TaskPriority, TaskType, TaskActiveStatus, TaskApprovedStatus } from "@/actions/clientCommon";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { Badge } from "@/components/ui/badge";
import { convertToArabicNumerals, convertToEnglishNumerals } from "@/utils/numeralUtils";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import DatePickerRange from "@/components/ui/DatePicker";
import { formatTableRowIndex, formatLocalizedNumber } from "@/utils/numeralUtils";
import { formatSidebarBadgeCount } from "@/hooks/useSidebarPendingCounts";
import {
    parseWorkforceTab,
    syncWorkforceToUrl,
    withWorkforceQuery,
} from "@/helpers/workforceUrlHelper";

type TaskWorkforceTab = "employee" | "siteSupervisor";

type task = {
    _id: string;
    title: string;
    isActive: boolean;
    type: number;
    startDate?: string | Date;
    endDate?: string | Date;
    guard?: {
        name: string;
    };
    priority?: number;
    status: number;
    createdBy?: {
        _id?: string;
        name: string;
    };
    userType?: number;
    hasStartedScheduledTasks?: boolean;
    scheduledTaskCount?: number;
    pendingApprovalCount?: number;
};

const TaskList = ({ t, lng }: { t: (key: string, options?: any) => string; lng: string }) => {
    const [searchText, setSearchText] = useState("");
    const [taskModal, setTaskModal] = useState(false);
    const [editData, setEditData] = useState(null);
    const [viewMode, setViewMode] = useState(false);
    /** Remember page per tab so Employees page 2 is restored after visiting Site Supervisors. */
    const [pageByTab, setPageByTab] = useState<Record<TaskWorkforceTab, number>>({
        employee: 1,
        siteSupervisor: 1,
    });
    const [limit, setLimit] = useState(10);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string | undefined>("");
    const [statusFilter, setStatusFilter] = useState<string>("all");
    const [isInstructionModalOpen, setIsInstructionModalOpen] = useState(false);
    const [filterStatus, setFilterStatus] = useState<string>("");
    const [filterCreatedBy, setFilterCreatedBy] = useState<string>("");
    const [filterType, setFilterType] = useState<string>("");
    const [filterPendingApproval, setFilterPendingApproval] = useState<string>("");
    const [filterSiteId, setFilterSiteId] = useState<string>("");
    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);
    const router = useRouter();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const companyTimezone = adminData?.attendanceTimezone ?? "";
    const params = useParams() as { webUser?: string };
    const webUser = params?.webUser || "";
    const companyId = resolveCompanyIdForDetailLink(adminData);
    const [isDownloadingExcel, setIsDownloadingExcel] = useState(false);
    const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
    const showWorkforceTabs = [
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.SITE_MANAGEMENT,
        UserType.SUB_ADMIN,
    ].includes(adminData?.userType);
    const searchParams = useSearchParams();
    const userType = searchParams?.get("userType") || "";
    const [workforceTab, setWorkforceTab] = useState<TaskWorkforceTab>(
        () =>
            (parseWorkforceTab(searchParams?.get("workforce")) as TaskWorkforceTab | null) ??
            "employee"
    );
    const currentPage = pageByTab[workforceTab] || 1;
    const setCurrentPage = (page: number) => {
        setPageByTab((prev) => ({ ...prev, [workforceTab]: page }));
    };
    const filterUserType = useMemo(
        () =>
            showWorkforceTabs
                ? workforceTab === "siteSupervisor"
                    ? String(UserType.SITE_SUPERVISOR)
                    : String(UserType.GUARD)
                : "",
        [showWorkforceTabs, workforceTab]
    );
    const isSiteSupervisorTab = workforceTab === "siteSupervisor";
    const tabDefaultUserType = isSiteSupervisorTab
        ? UserType.SITE_SUPERVISOR
        : UserType.GUARD;

    const handleExportExcel = async () => {
        try {
            setIsDownloadingExcel(true);
            const params = {
                search: searchText,
                userType: filterUserType || userType || undefined,
                status: filterStatus,
                type: filterType,
                pendingApproval: filterPendingApproval,
                siteId: filterSiteId,
                startDate: startDate ? moment(startDate).format("YYYY-MM-DD") : undefined,
                endDate: endDate ? moment(endDate).format("YYYY-MM-DD") : undefined,
            };
            const response = await exportTaskSummaryApi(params, ExportFormat.EXCEL);
            if (!response || response.error) {
                toast.error(response?.message || t("common.download_excel_error"));
                return;
            }
            const buffer = new Uint8Array(response);
            const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `task-summary-report-${moment().format("YYYYMMDDHHmmss")}.xlsx`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
            toast.success(t("common.download_success") || "Report downloaded successfully");
        } catch (error) {
            console.error(error);
            toast.error(t("common.download_excel_error"));
        } finally {
            setIsDownloadingExcel(false);
        }
    };

    const handleExportPdf = async () => {
        try {
            setIsDownloadingPdf(true);
            const params = {
                search: searchText,
                userType: filterUserType || userType || undefined,
                status: filterStatus,
                type: filterType,
                pendingApproval: filterPendingApproval,
                siteId: filterSiteId,
                startDate: startDate ? moment(startDate).format("YYYY-MM-DD") : undefined,
                endDate: endDate ? moment(endDate).format("YYYY-MM-DD") : undefined,
            };
            const response = await exportTaskSummaryApi(params, ExportFormat.PDF);
            if (!response || response.error) {
                toast.error(response?.message || t("common.download_pdf_error"));
                return;
            }
            const buffer = new Uint8Array(response);
            const blob = new Blob([buffer], { type: "application/pdf" });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `task-summary-report-${moment().format("YYYYMMDDHHmmss")}.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
            toast.success(t("common.download_success") || "Report downloaded successfully");
        } catch (error) {
            console.error(error);
            toast.error(t("common.download_pdf_error"));
        } finally {
            setIsDownloadingPdf(false);
        }
    };

    const { data: siteData } = useQuery(
        ["sites-list-filter"],
        async () => {
            const response = await sitesList({ isActive: "1", isPermission: true });
            return response.data || [];
        },
        {
            enabled: adminData?.userType !== UserType.SITE_MANAGEMENT,
        }
    );

    const {
        data: taskResult,
        isLoading: isListLoading,
        refetch,
    } = useQuery(
        useMemo(
            () => ["task-list", searchText, currentPage, limit, statusFilter, userType, filterUserType, filterStatus, filterType, filterPendingApproval, filterSiteId, startDate, endDate, filterCreatedBy, workforceTab],
            [searchText, currentPage, limit, statusFilter, userType, filterUserType, filterStatus, filterType, filterPendingApproval, filterSiteId, startDate, endDate, filterCreatedBy, workforceTab]
        ),
        async () => {
            const params: any = {
                search: searchText,
                page: currentPage,
                limit,
                isActive: statusFilter,
                userType: filterUserType || userType || undefined,
                type: filterType || undefined,
                pendingApproval: filterPendingApproval || undefined,
                status: filterStatus || undefined,
                createdBy: filterCreatedBy || undefined,
                siteId: filterSiteId || undefined,
                startDate: startDate ? convertToEnglishNumerals(startDate.toString(), lng) : undefined,
                endDate: endDate ? convertToEnglishNumerals(endDate.toString(), lng) : undefined,
            };
            const response = await getTaskList(params);
            if (response?.status === 2) {
                return { rows: [] as task[], total: 0 };
            }
            // Keep total on the active query (avoid stale Employees total on Site Supervisors)
            return {
                rows: Array.isArray(response?.data) ? response.data : [],
                total: Number(response?.meta?.total) || 0,
            };
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    const taskData = taskResult?.rows ?? [];
    const total = Number(taskResult?.total ?? 0);
    const totalPages = Math.max(1, Math.ceil(total / limit) || 1);

    // Clamp only the active tab if its remembered page is now out of range
    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(1);
        }
    }, [currentPage, totalPages, workforceTab]);

    const handleSearch = (value: string) => {
        setSearchText(value);
        setCurrentPage(1); // Reset to first page when searching
    };

    const handleModalClose = () => {
        setTaskModal(false);
        setEditData(null);
        setViewMode(false);
    };

    // const handleEditData = (data: any) => {
    //     setTaskModal(true);
    //     setEditData(data);
    // };

    // const handleViewData = (data: any) => {
    //     setTaskModal(true)
    //     setEditData(data);

    // }

    const handleTaskDetailsData = (data: task) => {
        router.push(
            withWorkforceQuery(
                `task-details?id=${data?._id}`,
                showWorkforceTabs ? workforceTab : null
            )
        );
    };

    const handleEditData = (data: any) => {
        setTaskModal(true);
        setEditData(data);
        setViewMode(false); // Edit mode
    };

    // Handler for View button
    const handleViewData = (data: any) => {
        setTaskModal(true);
        setEditData(data);
        setViewMode(true);
    };

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
    };

    const handleLimitChange = (newLimit: number) => {
        setLimit(newLimit);
        setPageByTab({ employee: 1, siteSupervisor: 1 });
    };

    const handleClickImage = (imageUrl: string) => {
        setImagePreviewLink(imageUrl);
        setImagePreviewModal(true);
    };

    const handleImageModalClose = () => {
        setImagePreviewLink("");
        setImagePreviewModal(false);
    };

    const handleChangeStatus = async (data: any) => {
        const action = t("common.inactive");
        const statusStr = t("common.inactive");

        const confirmed = await Swal.fire({
            title: t("task.statusConfirmTitle"),
            text: t("task.statusConfirmText", { action }),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await updateTaskActiveStatusApi({ taskId: data._id });
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), `${response.error.error}` || "Failed to update status", "error");
                    } else {
                        Swal.fire(
                            t("common.success"),
                            t("task.statusSuccess", { status: statusStr }),
                            "success"
                        );
                        refetch();
                    }
                } catch (error: any) {
                    Swal.fire(t("common.error"), error.message || "Failed to update status", "error");
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });
    };

    const handleDelete = async (data: any) => {
        const confirmed = await Swal.fire({
            title: t("task.deleteConfirmTitle"),
            text: t("task.deleteConfirmText"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deleteTaskAPi(data._id);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), `${response.error.error}` || t("common.failedToDelete"), "error");
                    } else {
                        Swal.fire(t("common.success"), t("task.deleteSuccess") || "Task deleted successfully", "success");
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
            // No further logic needed here as it's handled in preConfirm
        }
    };

    const columns: ColumnDef<task>[] = [
        {
            accessorKey: "id",
            header: t("task.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        // {
        //     accessorKey: "guard.name",
        //     header: t("task.guard_name"),
        // },
        {
            accessorKey: "guard.name",
            header: showWorkforceTabs
                ? isSiteSupervisorTab
                    ? t("site.site_supervisor") || "Site Supervisor"
                    : t("task.guard_name") || "Employee"
                : [UserType.COMPANY, UserType.SUB_ADMIN, UserType.SITE_MANAGEMENT].includes(adminData?.userType)
                    ? (t("task.employee_or_site") || "Employee / Site Supervisor")
                    : t("task.guard_name"),
            cell: ({ row }) => {
                const data: any = row.original;
                const isSiteSupervisorAssignee = Number(data.userType) === UserType.SITE_SUPERVISOR;
                const assignee = isSiteSupervisorAssignee
                    ? (data.siteSupervisor || data.guard)
                    : data.guard;
                const guardStatus = assignee?.isActive;

                return (
                    <div className="flex min-w-0 flex-col items-start gap-1">
                        <EntityDetailLink
                            kind={isSiteSupervisorAssignee ? "siteSupervisor" : "guard"}
                            name={assignee?.name || data.name}
                            entityId={
                                resolveEntityId(data.guardId) ||
                                resolveEntityId(data.siteSupervisorId) ||
                                resolveEntityId(data.siteId) ||
                                resolveEntityId(assignee)
                            }
                            lng={lng}
                            webUser={webUser}
                            companyId={companyId}
                            className="text-sm"
                        />

                        {guardStatus !== TaskActiveStatus.ACTIVE && guardStatus !== undefined && (
                            <Badge variant="lightDanger" className="text-xs px-1.5 py-0.5">
                                {t("common.inactived")}
                            </Badge>
                        )}
                    </div>
                );
            },
        },
        ...(!showWorkforceTabs
            ? ([
                  {
                      accessorKey: "userType",
                      header: t("task.assignee_type") || "Assignee Type",
                      cell: ({ row }) => {
                          const rowUserType = Number(row.original.userType);
                          return (
                              <div>
                                  {rowUserType === UserType.SITE_SUPERVISOR
                                      ? t("site.site_supervisor")
                                      : t("task.guard")}
                              </div>
                          );
                      },
                  },
              ] as ColumnDef<task>[])
            : []),
        {
            accessorKey: "type",
            header: t("task.type"),
            cell: ({ row }) => {
                const type = Number(row.original.type);
                const typeLabel = type === TaskType.DAILY ? t("task.daily") : type === TaskType.WEEKLY ? t("task.weekly") : type === TaskType.ONE_TIME ? t("task.one_time") : "Unknown";
                return <div>{typeLabel}</div>;
            },
        },
        {
            accessorKey: "title",
            header: t("task.title"),
            cell: ({ row }) => <ToggleableTitle title={row.original.title} t={t} />,
        },
        {
            accessorKey: "priority",
            header: t("task.priority"),
            cell: ({ row }) => {
                const data: any = row.original;
                const priority = data.priority;
                const getPriorityBadge = (p: any) => {
                    const num = Number(p);
                    if (num === TaskPriority.LOW) return <Badge variant="lightSuccess">{t("task.low")}</Badge>;
                    if (num === TaskPriority.HIGH) return <Badge variant="lightOrange">{t("task.high")}</Badge>;
                    if (num === TaskPriority.URGENT) return <Badge variant="lightDanger">{t("task.urgent")}</Badge>;
                    return <Badge variant="lightWarning">{t("task.medium")}</Badge>;
                };
                return <div>{getPriorityBadge(priority)}</div>;
            },
        },
        {
            accessorKey: "startDate",
            header: t("task.start_date"),
            cell: ({ getValue }) => {
                const value = getValue() as string | undefined;
                return formatDateInTimezone(value, companyTimezone);
            },
        },
        {
            accessorKey: "endDate",
            header: t("task.end_date"),
            cell: ({ getValue }) => {
                const value = getValue() as string | undefined;
                return formatDateInTimezone(value, companyTimezone);
            },
        },
        {
            accessorKey: "status",
            header: t("common.status"),
            cell: ({ row }) => {
                const status = row.original.status;
                const isCreator = !row.original.createdBy?._id || row.original.createdBy._id === adminData?._id;

                return (
                    <div>
                        {isCreator && status === TaskActiveStatus.ACTIVE ? (
                            <button onClick={() => handleChangeStatus(row.original)} className="btn btn-link p-0 m-0 border-0 bg-transparent">
                                <Badge variant="lightSuccess" className="cursor-pointer">
                                    {t("common.actived")}
                                </Badge>
                            </button>
                        ) : (
                            <Badge variant={status === TaskActiveStatus.ACTIVE ? "lightSuccess" : "lightDanger"}>
                                {status === TaskActiveStatus.ACTIVE ? t("common.actived") : t("common.inactived")}
                            </Badge>
                        )}
                    </div>
                );
            },
        },
        {
            accessorKey: "createdAt",
            header: t("task.created_at") || "Created At",
            cell: ({ row, getValue }) => {
                const value = getValue() as string | undefined;
                const formattedDate = formatDateInTimezone(value, companyTimezone);
                const createdBy = row.original.createdBy?.name;

                if (createdBy) {
                    return (
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <div className="cursor-pointer w-fit">{formattedDate}</div>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>{t("task.created_by") || "Created By"}: {createdBy}</p>
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                    );
                }

                return <div>{formattedDate}</div>;
            },
        },
        {
            accessorKey: "scheduledTaskCount",
            header: t("task.sub_tasks") || "Sub Tasks",
            cell: ({ row }) => (
                <div>{formatLocalizedNumber(Number(row.original.scheduledTaskCount ?? 0), lng)}</div>
            ),
        },
        {
            id: "actions",
            header: t("task.actions"),
            cell: ({ row }) => {
                const data: any = row.original;
                const assignee =
                    Number(data.userType) === UserType.SITE_SUPERVISOR
                        ? (data.siteSupervisor || data.guard)
                        : data.guard;
                const guardStatus = assignee?.isActive;
                const isTaskCreator =
                    !!adminData?._id &&
                    String(data.createdBy?._id || "") === String(adminData._id);
                // Only the task creator can approve — hide pending count for other viewers.
                const pendingLabel = isTaskCreator
                    ? formatSidebarBadgeCount(Number(data.pendingApprovalCount ?? 0))
                    : "";

                return (
                    <TooltipProvider>
                        <div className="flex items-center gap-2">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button size="icon-sm" variant="lightSecondary" onClick={() => handleViewData(row.original)}>
                                        <EyeIcon size={20} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>{t("task.view")}</p>
                                </TooltipContent>
                            </Tooltip>
                            {row.original.status === TaskActiveStatus.ACTIVE && guardStatus === TaskActiveStatus.ACTIVE &&
                                (!row.original.createdBy?._id || row.original.createdBy._id === adminData._id) &&
                                ([UserType.COMPANY, UserType.SITE_MANAGEMENT].includes(adminData.userType) ||
                                    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                        permissions.includes("task_main_update"))) && (
                                    <>
                                        {moment(row.original.endDate).tz(companyTimezone || moment.tz.guess()).isSameOrAfter(moment.tz(companyTimezone || moment.tz.guess()).startOf("day")) &&
                                            !(row.original.type === TaskType.ONE_TIME && row.original.hasStartedScheduledTasks) && (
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
                                                        <p>{t("task.edit")}</p>
                                                    </TooltipContent>
                                                </Tooltip>
                                            )}
                                    </>
                                )}
                            {(!row.original.createdBy?._id || row.original.createdBy._id === adminData._id) &&
                                ([UserType.COMPANY, UserType.SITE_MANAGEMENT].includes(adminData.userType) ||
                                    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                        permissions.includes("task_main_delete"))) && (
                                    <>
                                        {!row.original.hasStartedScheduledTasks && (
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <Button
                                                        size="icon-sm"
                                                        variant="lightDanger"
                                                        onClick={() => handleDelete(row.original)}
                                                    >
                                                        <Trash2 size={20} />
                                                    </Button>
                                                </TooltipTrigger>
                                                <TooltipContent>
                                                    <p>{t("task.delete")}</p>
                                                </TooltipContent>
                                            </Tooltip>
                                        )}
                                    </>
                                )}
                            {([UserType.COMPANY, UserType.SITE_MANAGEMENT].includes(adminData.userType) ||
                                ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                    permissions.includes("task_scheduled_list"))) && (
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                size="icon-sm"
                                                variant="lightSecondary"
                                                className="relative"
                                                onClick={() => handleTaskDetailsData(row.original)}
                                            >
                                                <FileText size={20} />
                                                {pendingLabel ? (
                                                    <span className="absolute -top-1.5 -end-1.5 inline-flex min-w-[1.1rem] items-center justify-center rounded-full bg-red-500 px-1 py-0.5 text-[9px] font-semibold leading-none text-white">
                                                        {pendingLabel}
                                                    </span>
                                                ) : null}
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            <p>{t("task.details")}</p>
                                        </TooltipContent>
                                    </Tooltip>
                                )}
                        </div>
                    </TooltipProvider>
                );
            },
        },
    ];

    const tableContent = (
        <>
            <DataTable
                tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
                // title={t("instruction.guard_type_list")}
                columns={columns}
                data={taskData}
                searchKey="title guard.name"
                searchPlaceholder={t("common.search")}
                onSearch={handleSearch}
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
                headerFilters={
                    <>
                        {adminData?.userType !== UserType.SITE_MANAGEMENT && (
                            <Select
                                value={filterSiteId}
                                onValueChange={(value) => {
                                    setFilterSiteId(value === "all" ? "" : value.trim());
                                    setCurrentPage(1);
                                }}
                            >
                                <SelectTrigger className="input-class text-muted w-[220px]">
                                    <SelectValue placeholder={t("task.select_site") || "Select Site Management"} />
                                </SelectTrigger>
                                <SelectContent showSearch={true} searchPlaceholder={t("task.select_site") || "Select Site Management"}>
                                    <SelectGroup>
                                        <SelectItem value="all">{t("common.all")}</SelectItem>
                                        {(siteData || []).map((site: any) => (
                                            <SelectItem key={site._id} value={site._id}>
                                                {site.name}
                                            </SelectItem>
                                        ))}
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        )}

                        <Select
                            value={filterStatus}
                            onValueChange={(value) => {
                                setFilterStatus(value === "all" ? "" : value.trim());
                                setCurrentPage(1);
                            }}
                        >
                            <SelectTrigger className="input-class text-muted w-[160px]">
                                <SelectValue placeholder={t("common.select_status")} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    <SelectItem value="all">{t("common.all")}</SelectItem>
                                    <SelectItem value={String(TaskActiveStatus.ACTIVE)}>{t("common.actived")}</SelectItem>
                                    <SelectItem value={String(TaskActiveStatus.INACTIVE)}>{t("common.inactived")}</SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>

                        <Select
                            value={filterType}
                            onValueChange={(value) => {
                                setFilterType(value === "all" ? "" : value.trim());
                                setCurrentPage(1);
                            }}
                        >
                            <SelectTrigger className="input-class text-muted w-[160px]">
                                <SelectValue placeholder={t("task.select_type")} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    <SelectItem value="all">{t("common.all")}</SelectItem>
                                    <SelectItem value={String(TaskType.ONE_TIME)}>{t("task.one_time")}</SelectItem>
                                    <SelectItem value={String(TaskType.DAILY)}>{t("task.daily")}</SelectItem>
                                    <SelectItem value={String(TaskType.WEEKLY)}>{t("task.weekly")}</SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>

                        <Select
                            value={filterPendingApproval}
                            onValueChange={(value) => {
                                setFilterPendingApproval(value === "all" ? "" : value.trim());
                                setCurrentPage(1);
                            }}
                        >
                            <SelectTrigger className="input-class text-muted w-[200px]">
                                <SelectValue placeholder={t("task.select_approval_status")} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    <SelectItem value="all">{t("common.all")}</SelectItem>
                                    <SelectItem value={String(TaskApprovedStatus.PENDING)}>{t("task.pending_approvals_only")}</SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>

                        <div>
                            <DatePickerRange
                                noMaxDate={true}
                                startDate={startDate}
                                endDate={endDate}
                                setStartDate={setStartDate}
                                setEndDate={setEndDate}
                                timezone={companyTimezone}
                            />
                        </div>
                    </>
                }
                headerActions={
                    <>
                        {total > 0 && (
                            <>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="w-full sm:w-auto"
                                    onClick={handleExportExcel}
                                    disabled={isDownloadingExcel}
                                >
                                    <Download className="mr-2 h-4 w-4" />
                                    {isDownloadingExcel ? t("common.downloading") || "Downloading..." : t("common.export_excel") || "Export Excel"}
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={handleExportPdf}
                                    disabled={isDownloadingPdf}
                                >
                                    <Download className="mr-2 h-4 w-4" />
                                    {isDownloadingPdf ? t("common.downloading") || "Downloading..." : t("common.export_pdf") || "Export PDF"}
                                </Button>
                            </>
                        )}
                        {([UserType.COMPANY, UserType.SITE_MANAGEMENT].includes(adminData.userType) ||
                            ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("task_main_add"))) && (
                                <Button type="button" onClick={() => setTaskModal(true)}>
                                    <Plus className="mr-2 h-4 w-4" />
                                    {t("task.add_task")}
                                </Button>
                            )}
                    </>
                }
            />

            {taskModal && (
                <TaskModal
                    open={taskModal}
                    close={handleModalClose}
                    editData={editData}
                    t={t}
                    viewMode={viewMode}
                    defaultUserType={showWorkforceTabs ? tabDefaultUserType : undefined}
                    lockUserType={showWorkforceTabs && !editData}
                />
            )}

            {imagePreviewModal && (
                <ImagePreviewModal
                    modalOpen={imagePreviewModal}
                    modelClose={handleImageModalClose}
                    imagePreview={imagePreviewLink}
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
                    const next = value as TaskWorkforceTab;
                    setWorkforceTab(next);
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

export default TaskList;

