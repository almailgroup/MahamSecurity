"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trash2, EyeIcon, Search, X, Download, PlusCircle, Ban } from "lucide-react";
import React, { useMemo, useState, useEffect } from "react";
import { useQuery, useQueryClient } from "react-query";
import { getTaskDetailsList, deleteTaskDetailsAPi, exportScheduledTaskDetailApi } from "@/actions/taskAction";
import { toast } from "react-toastify";
import { ExportFormat } from "@/actions/clientCommon";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import TaskDetailsModal from "@/modals/TaskDetailsModal";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import Swal from "sweetalert2";
import ImagePreviewModal from "../ImagePreviewModal";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { UserType, TaskType, TaskPriority, TaskActiveStatus, TaskStatus, TaskApprovedStatus } from "@/actions/clientCommon";
import { formatTableRowIndex, formatLocalizedNumber } from "@/utils/numeralUtils";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { formatAppCurrency } from "@/constants/currency";
import moment from "moment-timezone";
import DatePickerRange from "@/components/ui/DatePicker";
import {
    TASK_INCOMPLETE_FILTER,
    getEffectiveTaskStatus,
    canAddPenaltyOnIncomplete,
    canAddTaskOnIncomplete,
    hasTaskSkipReason,
} from "@/helpers/taskIncompleteHelper";
import {
    getRescheduledFromLabel,
    getTaskSkipReasonBadgeVariant,
    getTaskSkipReasonLabel,
} from "@/helpers/taskSkipReasonHelper";
import TaskModal from "@/modals/TaskModal";
import IssuePenaltyModal from "@/modals/IssuePenaltyModal";
import { listPathWithWorkforce } from "@/helpers/workforceUrlHelper";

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
    siteSupervisor?: {
        name: string;
    };
    task?: any;
    userType?: number;
    status?: number;
    skipReason?: number | null;
};

const TaskDetailsList = ({ t, lng }: { t: (key: string, options?: any) => string; lng: string }) => {
    const { navigateTo } = useAppNavigation();
    const queryClient = useQueryClient();
    const [searchText, setSearchText] = useState("");
    const [taskDetailsModal, setTaskDetailsModal] = useState(false);
    const [editData, setEditData] = useState(null);
    const [viewMode, setViewMode] = useState(false);
    const [addTaskModal, setAddTaskModal] = useState(false);
    const [addTaskPrefill, setAddTaskPrefill] = useState<any>(null);
    const [penaltyModal, setPenaltyModal] = useState(false);
    const [penaltyGuard, setPenaltyGuard] = useState<any>(null);
    const [penaltyDefaultDate, setPenaltyDefaultDate] = useState<string | null>(null);
    const [penaltyScheduledTaskId, setPenaltyScheduledTaskId] = useState<string | null>(null);
    const [penaltyAssigneeUserType, setPenaltyAssigneeUserType] = useState<number | undefined>(
        undefined
    );
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string | undefined>("");
    const [statusFilter, setStatusFilter] = useState<string>("all");
    const [approvalStatusFilter, setApprovalStatusFilter] = useState<string>("all");
    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);
    const [showFullDescription, setShowFullDescription] = useState(false);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone ?? "";
    const { permissions } = permissionProvider();
    const router = useRouter();
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const taskId: any = searchParams.get("id");
    const workforceFromUrl = searchParams.get("workforce");
    const [isDownloadingExcel, setIsDownloadingExcel] = useState(false);
    const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

    const handleExportExcel = async () => {
        try {
            setIsDownloadingExcel(true);
            const params = {
                taskId: taskId || undefined,
                search: searchText,
                status: statusFilter === "all" ? undefined : statusFilter,
                isApproved: approvalStatusFilter === "all" ? undefined : approvalStatusFilter,
                startDate: startDate ? moment(startDate).format("YYYY-MM-DD") : undefined,
                endDate: endDate ? moment(endDate).format("YYYY-MM-DD") : undefined,
            };
            const response = await exportScheduledTaskDetailApi(params, ExportFormat.EXCEL);
            if (!response || response.error) {
                toast.error(response?.message || t("common.download_excel_error"));
                return;
            }
            const buffer = new Uint8Array(response);
            const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `task-detail-report-${moment().format("YYYYMMDDHHmmss")}.xlsx`;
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
                taskId: taskId || undefined,
                search: searchText,
                status: statusFilter === "all" ? undefined : statusFilter,
                isApproved: approvalStatusFilter === "all" ? undefined : approvalStatusFilter,
                startDate: startDate ? moment(startDate).format("YYYY-MM-DD") : undefined,
                endDate: endDate ? moment(endDate).format("YYYY-MM-DD") : undefined,
            };
            const response = await exportScheduledTaskDetailApi(params, ExportFormat.PDF);
            if (!response || response.error) {
                toast.error(response?.message || t("common.download_pdf_error"));
                return;
            }
            const buffer = new Uint8Array(response);
            const blob = new Blob([buffer], { type: "application/pdf" });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `task-detail-report-${moment().format("YYYYMMDDHHmmss")}.pdf`;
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

    const STATUS_LABELS: Record<string | number, string> = {
        [TaskStatus.PENDING]: t("task_status.pending"),
        [TaskStatus.IN_PROGRESS]: t("task_status.in_progress"),
        [TaskStatus.COMPLETED]: t("task_status.complete"),
        [TaskStatus.CANCELED]: t("task_status.canceled"),
        [TaskStatus.RESCHEDULED]: t("task.rescheduled"),
        [TASK_INCOMPLETE_FILTER]: t("task_status.incomplete"),
    };

    const STATUS_BADGE_VARIANTS: Record<string | number, "lightWarning" | "lightPrimary" | "lightSuccess" | "lightDanger" | "lightSecondary"> = {
        [TaskStatus.PENDING]: "lightWarning",
        [TaskStatus.IN_PROGRESS]: "lightPrimary",
        [TaskStatus.COMPLETED]: "lightSuccess",
        [TaskStatus.CANCELED]: "lightDanger",
        [TaskStatus.RESCHEDULED]: "lightSecondary",
        [TASK_INCOMPLETE_FILTER]: "lightDanger",
    };

    const APPROVAL_STATUS_LABELS: Record<number, string> = {
        [TaskApprovedStatus.PENDING]: t("task.approval_pending"),
        [TaskApprovedStatus.APPROVED]: t("task.approval_approved"),
    } as const;

    const APPROVAL_BADGE_VARIANTS: Record<number, "lightWarning" | "lightSuccess" | "lightDanger" | "lightSecondary"> = {
        [TaskApprovedStatus.PENDING]: "lightWarning",
        [TaskApprovedStatus.APPROVED]: "lightSuccess",
    };

    const {
        data: taskDetailsData,
        isLoading: isListLoading,
                isLoading,
        refetch,
    } = useQuery(
        useMemo(
            () => [
                "taskdetails-list",
                taskId,
                currentPage,
                limit,
                statusFilter,
                approvalStatusFilter,
                startDate ? moment(startDate).format("YYYY-MM-DD") : "",
                endDate ? moment(endDate).format("YYYY-MM-DD") : "",
            ],
            [taskId, currentPage, limit, statusFilter, approvalStatusFilter, startDate, endDate]
        ),
        async () => {
            const response = await getTaskDetailsList({
                taskId,
                page: currentPage,
                limit,
                status: statusFilter === "all" ? undefined : statusFilter,
                isApproved: approvalStatusFilter === "all" ? undefined : approvalStatusFilter,
                startDate: startDate ? moment(startDate).format("YYYY-MM-DD") : undefined,
                endDate: endDate ? moment(endDate).format("YYYY-MM-DD") : undefined,
            });
            return response;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    const handleBack = () => {
        if (typeof window !== "undefined" && window.history.length > 1) {
            router.back();
            return;
        }
        if (adminData?.userType === UserType.SITE_MANAGEMENT) {
            navigateTo(listPathWithWorkforce("task?userType=5", workforceFromUrl));
            return;
        }
        navigateTo(listPathWithWorkforce("task", workforceFromUrl));
    };

    const handleSearch = (value: string) => {
        setSearchText(value);
        setCurrentPage(1); // Reset to first page when searching
    };

    const handleModalClose = () => {
        setTaskDetailsModal(false);
        setEditData(null);
        setViewMode(false);
    };

    const handleViewData = (data: any) => {
        console.log("data", data);
        setEditData(data);
        setViewMode(true);
        setTaskDetailsModal(true); // Make sure this is set after the data
    };


    const handlePageChange = (page: number) => {
        setCurrentPage(page);
    };

    const handleLimitChange = (limit: number) => {
        setLimit(limit);
    };

    const handleClickImage = (imageUrl: string) => {
        setImagePreviewLink(imageUrl);
        setImagePreviewModal(true);
    };

    const handleImageModalClose = () => {
        setImagePreviewLink("");
        setImagePreviewModal(false);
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
                    const response = await deleteTaskDetailsAPi(data._id);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), `${response.error.error}` || t("common.failedToDelete"), "error");
                    } else {
                        Swal.fire(t("common.success"), t("task.deleteSuccess"), "success");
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

    const taskInfo = taskDetailsData?.data?.[0]?.task;
    const isSiteSupervisorTask =
        workforceFromUrl === "siteSupervisor" ||
        Number(taskInfo?.userType) === UserType.SITE_SUPERVISOR ||
        Number(taskDetailsData?.data?.[0]?.userType) === UserType.SITE_SUPERVISOR;

    const columns: ColumnDef<task>[] = [
        {
            accessorKey: "id",
            header: t("task.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        {
            accessorKey: "guard.name",
            header: isSiteSupervisorTask
                ? t("scheduling.supervisor_name") ||
                  t("penalty.supervisor_name") ||
                  "Supervisor Name"
                : t("task.guard_name"),
            cell: ({ row }) => {
                const data = row.original;
                const isSsRow = Number(data.userType ?? data.task?.userType) === UserType.SITE_SUPERVISOR;
                const name = isSsRow
                    ? data.siteSupervisor?.name || data.guard?.name
                    : data.guard?.name;
                return <TableTruncatedCell value={name} />;
            },
        },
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
            header: t("task.status"),
            cell: ({ row }) => {
                const data: any = row.original;
                let badge: React.ReactNode;
                if (hasTaskSkipReason(data)) {
                    const skipLabel = getTaskSkipReasonLabel(t, data.skipReason) || t("task_status.pending");
                    const variant = getTaskSkipReasonBadgeVariant(data.skipReason) || "lightWarning";
                    const label =
                      Number(data?.status) === TaskStatus.CANCELED
                        ? `${skipLabel} · ${t("task_status.canceled")}`
                        : skipLabel;
                    badge = <Badge variant={variant as BadgeProps["variant"]}>{label}</Badge>;
                } else if (
                  data?.halfDayLeave &&
                  [TaskStatus.PENDING, TaskStatus.RESCHEDULED].includes(Number(data?.status))
                ) {
                    badge = (
                        <Badge variant="lightWarning">{t("task.half_day_leave", "Half-day leave")}</Badge>
                    );
                } else {
                    const effectiveStatus = getEffectiveTaskStatus(data, adminData?.userType);
                    badge = (
                        <Badge variant={(STATUS_BADGE_VARIANTS[effectiveStatus] as BadgeProps["variant"]) ?? "default"}>
                            {STATUS_LABELS[effectiveStatus] ?? "Unknown"}
                        </Badge>
                    );
                }
                const fromLabel = getRescheduledFromLabel(
                    t,
                    data?.rescheduledFromDate
                        ? formatDateInTimezone(data.rescheduledFromDate, companyTimezone, "ddd DD MMM YYYY")
                        : null,
                    data?.rescheduledFromSkipReason
                );
                if (!fromLabel) return badge;
                return (
                    <div className="flex max-w-[220px] flex-col items-start gap-1">
                        {badge}
                        <span className="text-xs leading-snug text-muted-foreground">{fromLabel}</span>
                    </div>
                );
            },
        },
        {
            accessorKey: "isApproved",
            header: t("task.approval_status"),
            cell: ({ row }) => {
                const data: any = row.original;
                const isApproved = data?.isApproved ?? TaskApprovedStatus.PENDING;
                return (
                    <Badge variant={(APPROVAL_BADGE_VARIANTS[isApproved] as BadgeProps["variant"]) ?? "default"}>
                        {APPROVAL_STATUS_LABELS[isApproved] ?? t("task.approval_pending")}
                    </Badge>
                );
            },
        },
        {
            id: "taskPenalty",
            header: t("task.incomplete_penalty") || "Task Penalty",
            cell: ({ row }) => {
                const data: any = row.original;
                const decision = Number(data?.incompletePenaltyDecision);
                const isApplied = decision === 1;
                const isWaived = decision === 2;
                if (!isApplied && !isWaived) {
                    return <span className="text-muted-foreground">—</span>;
                }
                if (isWaived) {
                    return <Badge variant="lightSecondary">{t("task.incomplete_penalty_waived") || "Skipped"}</Badge>;
                }
                return (
                    <div className="flex flex-col gap-0.5">
                        <Badge variant="lightDanger">{t("task.incomplete_penalty_applied") || "Applied"}</Badge>
                        <span className="text-xs text-muted-foreground">
                            {formatAppCurrency(data?.incompletePenaltyAmount ?? 0)}
                        </span>
                    </div>
                );
            },
        },
        {
            id: "actions",
            header: t("task.actions"),
            cell: ({ row }) => {
                const data: any = row.original;
                const showPenalty = canAddPenaltyOnIncomplete(data, adminData?.userType);
                const showAddTask = canAddTaskOnIncomplete(data, adminData?.userType);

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
                            {showPenalty && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightDanger"
                                            onClick={() => {
                                                const taskUserType =
                                                    Number(data?.userType ?? data?.task?.userType) ||
                                                    UserType.GUARD;
                                                const assignee =
                                                    taskUserType === UserType.SITE_SUPERVISOR
                                                        ? data?.siteSupervisor || data?.guard
                                                        : data?.guard;
                                                setPenaltyGuard(
                                                    assignee?._id
                                                        ? { _id: assignee._id, name: assignee.name || "" }
                                                        : null
                                                );
                                                const taskDate =
                                                    formatDateInTimezone(
                                                        data?.startDate || data?.endDate,
                                                        companyTimezone,
                                                        "YYYY-MM-DD"
                                                    ) || null;
                                                setPenaltyDefaultDate(taskDate);
                                                setPenaltyScheduledTaskId(data?._id || null);
                                                setPenaltyAssigneeUserType(taskUserType);
                                                setPenaltyModal(true);
                                            }}
                                        >
                                            <Ban size={18} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("task.add_penalty")}</p>
                                    </TooltipContent>
                                </Tooltip>
                            )}
                            {showAddTask && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightPrimary"
                                            onClick={() => {
                                                const taskUserType = Number(data?.userType ?? data?.task?.userType);
                                                setAddTaskPrefill({
                                                    userType: taskUserType,
                                                    guard: data?.guard,
                                                    title: "",
                                                });
                                                setAddTaskModal(true);
                                            }}
                                        >
                                            <PlusCircle size={18} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("task.add_task")}</p>
                                    </TooltipContent>
                                </Tooltip>
                            )}
                            {([UserType.COMPANY].includes(adminData.userType) ||
                                ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                    permissions.includes("task_scheduled_delete"))) &&
                                row.original.status === TaskActiveStatus.ACTIVE &&
                                !hasTaskSkipReason(row.original) && (
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button size="icon-sm" variant="lightDanger" onClick={() => handleDelete(row.original)}>
                                                <Trash2 size={20} />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            <p>{t("task.delete")}</p>
                                        </TooltipContent>
                                    </Tooltip>
                                )}
                        </div>
                    </TooltipProvider>
                );
            },
        },
    ];

    const getPriorityBadge = (priority: number | undefined) => {
        const num = Number(priority);
        if (num === TaskPriority.LOW) return <Badge variant="lightSuccess">{t("task.low")}</Badge>;
        if (num === TaskPriority.HIGH) return <Badge variant="lightOrange">{t("task.high")}</Badge>;
        if (num === TaskPriority.URGENT) return <Badge variant="lightDanger">{t("task.urgent")}</Badge>;
        return <Badge variant="lightWarning">{t("task.medium")}</Badge>;
    };

    const plainTextDesc = taskInfo?.description ? taskInfo.description.replace(/<[^>]+>/g, '') : '';
    const wordsArray = plainTextDesc.trim().split(/\s+/).filter(Boolean);
    const isLongDescription = wordsArray.length > 10;
    const truncatedDesc = wordsArray.slice(0, 10).join(' ') + '...';

    const paginatedData = taskDetailsData?.data || [];
    const displayTotal = taskDetailsData?.meta?.total || 0;
    const totalPages = useMemo(() => Math.ceil(displayTotal / limit), [displayTotal, limit]);

    return (
        <>
            <DataTable
                className="relative"
                tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
                title={
                    <div className="w-full min-h-[2.5rem]">
                        {taskInfo && (
                            <div className="flex flex-col mb-2 pr-28 sm:pr-32">
                                <div className="flex flex-wrap items-center gap-3 mb-2">
                                    <h2 className="text-xl font-semibold break-words">{taskInfo.title}</h2>
                                    <div className="shrink-0">
                                        {getPriorityBadge(taskInfo?.priority)}
                                    </div>
                                    <span className="text-sm text-muted-foreground">
                                        {t("task.sub_tasks") || "Sub Tasks"}:{" "}
                                        {formatLocalizedNumber(displayTotal, lng)}
                                    </span>
                                </div>
                                {taskInfo.description && (
                                    <div className="flex items-start w-full text-sm text-gray-600 dark:text-gray-300">
                                        <div className="w-full break-words max-h-[60vh] overflow-y-auto">
                                            {showFullDescription ? (
                                                <>
                                                    <span dangerouslySetInnerHTML={{ __html: taskInfo.description }} />
                                                    {isLongDescription && (
                                                        <button
                                                            type="button"
                                                            className="text-xs text-primary hover:underline font-medium ml-1 cursor-pointer inline-flex"
                                                            onClick={() => setShowFullDescription(!showFullDescription)}
                                                        >
                                                            {t("common.see_less")}
                                                        </button>
                                                    )}
                                                </>
                                            ) : (
                                                <>
                                                    {isLongDescription ? (
                                                        <>
                                                            <span>{truncatedDesc}</span>
                                                            <button
                                                                type="button"
                                                                className="text-xs text-primary hover:underline font-medium ml-1 cursor-pointer inline-flex"
                                                                onClick={() => setShowFullDescription(!showFullDescription)}
                                                            >
                                                                {t("common.see_more")}
                                                            </button>
                                                        </>
                                                    ) : (
                                                        <span dangerouslySetInnerHTML={{ __html: taskInfo.description }} />
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>)}

                        <Button className="absolute top-6 right-6 ps-2" size="sm" onClick={handleBack}>
                            <ArrowLeft className="me-1" /> {t("general_module.back")}
                        </Button>
                    </div>
                }
                columns={columns}
                data={paginatedData}
                inlineHeaderFilters={true}
                headerFilters={
                    <div className="flex flex-wrap gap-4 items-center">
                        <div className="w-48">
                            <Select value={statusFilter} onValueChange={(val) => { setStatusFilter(val); setCurrentPage(1); }}>
                                <SelectTrigger className="input-class text-muted w-full">
                                    <SelectValue placeholder={t("task.status")} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">{t("common.all")} {t("task.status")}</SelectItem>
                                    <SelectItem value={String(TaskStatus.PENDING)}>{t("task_status.pending")}</SelectItem>
                                    <SelectItem value={String(TaskStatus.IN_PROGRESS)}>{t("task_status.in_progress")}</SelectItem>
                                    <SelectItem value={String(TaskStatus.COMPLETED)}>{t("task_status.complete")}</SelectItem>
                                    <SelectItem value={String(TaskStatus.CANCELED)}>{t("task_status.canceled")}</SelectItem>
                                    <SelectItem value={String(TaskStatus.RESCHEDULED)}>{t("task_status.rescheduled")}</SelectItem>
                                    <SelectItem value={TASK_INCOMPLETE_FILTER}>{t("task_status.incomplete")}</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="w-48">
                            <Select value={approvalStatusFilter} onValueChange={(val) => { setApprovalStatusFilter(val); setCurrentPage(1); }}>
                                <SelectTrigger className="input-class text-muted w-full">
                                    <SelectValue placeholder={t("task.approval_status")} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">{t("common.all")} {t("task.approval_status")}</SelectItem>
                                    <SelectItem value={String(TaskApprovedStatus.PENDING)}>{t("task.approval_pending")}</SelectItem>
                                    <SelectItem value={String(TaskApprovedStatus.APPROVED)}>{t("task.approval_approved")}</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="w-[220px] shrink-0">
                            <DatePickerRange
                                noMaxDate={true}
                                startDate={startDate}
                                endDate={endDate}
                                setStartDate={(date) => { setStartDate(date); setCurrentPage(1); }}
                                setEndDate={(date) => { setEndDate(date); setCurrentPage(1); }}
                                timezone={companyTimezone}
                            />
                        </div>
                    </div>
                }
                totalCount={displayTotal}
                currentPage={currentPage}
                limit={limit}
                totalPages={totalPages}
                onPageChange={handlePageChange}
                handleLimitChange={handleLimitChange}
                showCheckbox={false}
                showPagination={true}
                isLoading={isListLoading}
                loadingComponent={<Loading />}
                headerActions={
                    displayTotal > 0 ? (
                        <div className="flex gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={handleExportExcel}
                                disabled={isDownloadingExcel}
                            >
                                <Download className="mr-2 h-4 w-4" />
                                {isDownloadingExcel ? t("common.downloading") || "Downloading..." : t("common.export_excel") || "Export Excel"}
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={handleExportPdf}
                                disabled={isDownloadingPdf}
                            >
                                <Download className="mr-2 h-4 w-4" />
                                {isDownloadingPdf ? t("common.downloading") || "Downloading..." : t("common.export_pdf") || "Export PDF"}
                            </Button>
                        </div>
                    ) : null
                }
            />

            {/* Add the TaskModal component here - this was missing! */}
            {taskDetailsModal && (
                <TaskDetailsModal
                    open={taskDetailsModal}
                    close={handleModalClose}
                    editData={editData}
                    t={t}
                    viewMode={viewMode}
                    onIncompleteAddPenalty={(task) => {
                        const taskUserType =
                            Number(task?.userType ?? task?.task?.userType) || UserType.GUARD;
                        const assignee =
                            taskUserType === UserType.SITE_SUPERVISOR
                                ? task?.siteSupervisor || task?.guard
                                : task?.guard;
                        setPenaltyGuard(
                            assignee?._id
                                ? { _id: assignee._id, name: assignee.name || "" }
                                : null
                        );
                        const taskDate =
                            formatDateInTimezone(task?.startDate || task?.endDate, companyTimezone, "YYYY-MM-DD") ||
                            null;
                        setPenaltyDefaultDate(taskDate);
                        setPenaltyScheduledTaskId(task?._id || null);
                        setPenaltyAssigneeUserType(taskUserType);
                        setPenaltyModal(true);
                    }}
                    onAddTask={(task) => {
                        const taskUserType = Number(task?.userType ?? task?.task?.userType);
                        setAddTaskPrefill({
                            userType: taskUserType,
                            guard: taskUserType === UserType.SITE_SUPERVISOR ? (task?.site || task?.guard) : task?.guard,
                            title: "",
                        });
                        setAddTaskModal(true);
                    }}
                />
            )}

            {addTaskModal && (
                <TaskModal
                    open={addTaskModal}
                    close={() => {
                        setAddTaskModal(false);
                        setAddTaskPrefill(null);
                    }}
                    editData={addTaskPrefill}
                    t={t}
                    viewMode={false}
                    lockAssignee={true}
                />
            )}

            {penaltyModal && (
                <IssuePenaltyModal
                    open={penaltyModal}
                    close={() => {
                        setPenaltyModal(false);
                        setPenaltyGuard(null);
                        setPenaltyDefaultDate(null);
                        setPenaltyScheduledTaskId(null);
                        setPenaltyAssigneeUserType(undefined);
                    }}
                    guardData={penaltyGuard}
                    t={t}
                    defaultDate={penaltyDefaultDate}
                    scheduledTaskId={penaltyScheduledTaskId}
                    defaultAssigneeUserType={penaltyAssigneeUserType}
                    onSuccess={() => {
                        refetch();
                        queryClient.invalidateQueries(["incomplete-task-penalty-list"]);
                    }}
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
};

export default TaskDetailsList;

