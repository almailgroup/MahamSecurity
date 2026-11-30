"use client";

import { useMemo, useState, type ReactNode } from "react";
import moment from "moment";
import { useRouter, useSearchParams } from "next/navigation";
import { TaskType, TaskStatus, TaskApprovedStatus } from "@/actions/clientCommon";
import { useQuery, useQueryClient } from "react-query";
import { getTaskDetailList } from "@/actions/taskAction";
import Loading from "../loader";
import TaskDetailsModal from "@/modals/TaskDetailsModal";
import TaskPerformModal from "@/modals/TaskPerformModal";
import ImagePreviewModal from "../ImagePreviewModal";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { ToggleableTitle } from "@/components/common/ToggleableTitle";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import DatePickerRange from "@/components/ui/DatePicker";
import { convertToEnglishNumerals, formatTableRowIndex } from "@/utils/numeralUtils";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { EyeIcon, CheckCircle, Info, Download, Ban, PlusCircle } from "lucide-react";
import TaskModal from "@/modals/TaskModal";
import IssuePenaltyModal from "@/modals/IssuePenaltyModal";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { exportScheduledTaskDetailApi } from "@/actions/taskAction";
import { toast } from "react-toastify";
import { UserType, ExportFormat } from "@/actions/clientCommon";
import {
    TASK_INCOMPLETE_FILTER,
    getEffectiveTaskStatus,
    canAddPenaltyOnIncomplete,
    canAddTaskOnIncomplete,
    hasTaskSkipReason,
    isTaskIncompleteDisplay,
} from "@/helpers/taskIncompleteHelper";
import {
    getRescheduledFromLabel,
    getTaskSkipReasonBadgeVariant,
    getTaskSkipReasonLabel,
} from "@/helpers/taskSkipReasonHelper";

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
    task?: any;
    userType?: number;
};

const TaskDetailList = ({ t, lng }: { t: (key: string, options?: any) => string; lng: string }) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const queryClient = useQueryClient();
    const companyTimezone = adminData?.attendanceTimezone ?? "";
    const [searchText, setSearchText] = useState("");
    const [taskDetailsModal, setTaskDetailsModal] = useState(false);
    const [taskPerformModal, setTaskPerformModal] = useState(false);
    const [baseTaskModal, setBaseTaskModal] = useState(false);
    const [baseTaskData, setBaseTaskData] = useState(null);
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
    const [total, setTotal] = useState(0);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string | undefined>("");
    const [filterOption, setFilterOption] = useState("");
    const [filterTask, setFilterTask] = useState("");
    const [filterPendingApproval, setFilterPendingApproval] = useState("");
    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);
    const [isDownloadingExcel, setIsDownloadingExcel] = useState(false);
    const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
    const searchParams = useSearchParams();
    const taskId = searchParams?.get("id") || "";

    const handleExportExcel = async () => {
        try {
            setIsDownloadingExcel(true);
            const params = {
                taskId: taskId || undefined,
                search: searchText,
                status: filterOption || undefined,
                type: filterTask || undefined,
                isApproved: filterPendingApproval || undefined,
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
                status: filterOption || undefined,
                type: filterTask || undefined,
                isApproved: filterPendingApproval || undefined,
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

    const { data: taskDetailData, isLoading: isListLoading, refetch } = useQuery(
        useMemo(
            () => ["taskdetail-list", searchText, currentPage, limit, filterOption, filterTask, filterPendingApproval, startDate, endDate],
            [searchText, currentPage, limit, filterOption, filterTask, filterPendingApproval, startDate, endDate]
        ),
        async () => {
            const params = {
                search: searchText,
                page: currentPage,
                limit,
                status: filterOption || undefined,
                type: filterTask || undefined,
                isApproved: filterPendingApproval || undefined,
                startDate: startDate ? convertToEnglishNumerals(startDate.toString(), lng) : "", // Convert Arabic numerals to English
                endDate: endDate ? convertToEnglishNumerals(endDate.toString(), lng) : "", // Convert Arabic numerals to English
            };
            const response = await getTaskDetailList(params);
            setTotal(response.meta.total);
            return response;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    const handleSearch = (value: string) => {
        setSearchText(value);
        setCurrentPage(1); // Reset to first page when searching
    };

    const handleModalClose = () => {
        setTaskDetailsModal(false);
        setEditData(null);
        setViewMode(false);
    };

    const totalPages = useMemo(() => Math.ceil(total / limit), [total, limit]);

    const handleViewData = (data: any) => {
        setTaskDetailsModal(true);
        setEditData(data);
        setViewMode(true);
    };

    const handleViewBaseData = (data: any) => {
        const baseTask = data?.task ? { ...data.task } : null;
        if (baseTask) {
            if (data?.guard) {
                baseTask.guard = data.guard;
            }
            if (data?.taskDocuments) {
                baseTask.taskDocument = data.taskDocuments;
            } else if (data?.taskDocument) {
                baseTask.taskDocument = data.taskDocument;
            }
        }
        setBaseTaskData(baseTask);
        setBaseTaskModal(true);
    };

    const handleBaseModalClose = () => {
        setBaseTaskModal(false);
        setBaseTaskData(null);
    };

    const handlePerformData = (data: any) => {
        setTaskPerformModal(true);
        setEditData(data);
    };

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
    };

    const handleLimitChange = (limit: number) => {
        setLimit(limit);
    };

    const handleImageModalClose = () => {
        setImagePreviewLink("");
        setImagePreviewModal(false);
    };

    const columns: ColumnDef<task>[] = [
        {
            accessorKey: "id",
            header: t("task.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        {
            accessorKey: "task.title",
            header: t("task.title") || "Task Title",
            cell: ({ row }) => {
                const title = row.original?.task?.title || "-";
                return <ToggleableTitle title={title} t={t} />;
            }
        },
        // Site login: this list is site tasks — "Employee Name" would show the site name, so hide it.
        ...(adminData?.userType !== UserType.SITE_MANAGEMENT
            ? [
                  {
                      accessorKey: "guard.name",
                      header: t("task.guard_name"),
                      cell: ({ row }) => (
                          <TableTruncatedCell value={row.original.guard?.name} />
                      ),
                  } as ColumnDef<task>,
              ]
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
            accessorKey: "startDate",
            header: t("task.start_date"),
            cell: ({ getValue }) => {
                const value = getValue();
                return formatDateInTimezone(value as string | undefined, companyTimezone);
            },
        },
        {
            accessorKey: "endDate",
            header: t("task.end_date"),
            cell: ({ getValue }) => {
                const value = getValue();
                return formatDateInTimezone(value as string | undefined, companyTimezone);
            },
        },
        {
            accessorKey: "status",
            header: t("task.status"),
            cell: ({ row }) => {
                const data: any = row.original;
                let badge: ReactNode;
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
            id: "actions",
            header: t("task.actions"),
            cell: ({ row }) => {
                const data: any = row.original;
                const isAssignee =
                    Number(adminData?.userType) === UserType.SITE_SUPERVISOR &&
                    Number(data.userType) === UserType.SITE_SUPERVISOR;
                const isIncomplete = isTaskIncompleteDisplay(data, adminData?.userType);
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

                            {/* Site assignee: no perform/update when Incomplete (past deadline) */}
                            {isAssignee &&
                                !isIncomplete &&
                                data.status !== TaskStatus.COMPLETED &&
                                data.status !== TaskStatus.CANCELED && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button size="icon-sm" variant="lightPrimary" onClick={() => handlePerformData(row.original)}>
                                            <CheckCircle size={20} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("task.perform_task")}</p>
                                    </TooltipContent>
                                </Tooltip>
                            )}
                        </div>
                    </TooltipProvider>
                );
            },
        },
    ];

    return (
        <>
            <DataTable
                tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
                columns={columns}
                data={taskDetailData?.data || []}
                // searchKey="guard.name"
                // searchPlaceholder={t("common.search")}
                onSearch={handleSearch}
                totalCount={total}
                currentPage={currentPage}
                limit={limit}
                totalPages={Math.ceil(total / limit)}
                onPageChange={handlePageChange}
                handleLimitChange={handleLimitChange}
                showCheckbox={false}
                showPagination={true}
                isLoading={isListLoading}
                loadingComponent={<Loading />}
                headerFilters={
                    <>
                        <Select
                            value={filterOption || undefined}
                            onValueChange={(value) => {
                                setFilterOption(value === "all" ? "" : value.trim());
                                setCurrentPage(1);
                            }}
                        >
                            <SelectTrigger className="input-class text-muted w-[160px]">
                                <SelectValue placeholder={t("common.select_status")} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    <SelectItem value="all">{t("common.all")}</SelectItem>
                                    <SelectItem value={String(TaskStatus.PENDING)}>{t("task.pending")}</SelectItem>
                                    <SelectItem value={String(TaskStatus.IN_PROGRESS)}>{t("task.in_progress")}</SelectItem>
                                    <SelectItem value={String(TaskStatus.COMPLETED)}>{t("task.completed")}</SelectItem>
                                    <SelectItem value={String(TaskStatus.CANCELED)}>{t("task_status.canceled")}</SelectItem>
                                    <SelectItem value={String(TaskStatus.RESCHEDULED)}>{t("task_status.rescheduled")}</SelectItem>
                                    <SelectItem value={TASK_INCOMPLETE_FILTER}>{t("task_status.incomplete")}</SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>

                        <Select
                            value={filterTask || undefined}
                            onValueChange={(value) => {
                                setFilterTask(value === "all" ? "" : value.trim());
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
                            value={filterPendingApproval || undefined}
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
                                    <SelectItem value={String(TaskApprovedStatus.PENDING)}>{t("task.pending")}</SelectItem>
                                    <SelectItem value={String(TaskApprovedStatus.APPROVED)}>{t("task.approved")}</SelectItem>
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
                        {adminData?.userType !== UserType.SITE_MANAGEMENT && total > 0 && (
                            <>
                                <Button
                                    type="button"
                                    variant="outline"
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
                    </>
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
                            guard: task?.guard,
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

            {taskPerformModal && (
                <TaskPerformModal
                    open={taskPerformModal}
                    close={() => setTaskPerformModal(false)}
                    editData={editData}
                    t={t}
                    refetch={refetch}
                />
            )}

            {baseTaskModal && (
                <TaskModal
                    open={baseTaskModal}
                    close={handleBaseModalClose}
                    editData={baseTaskData}
                    t={t}
                    viewMode={true}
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

export default TaskDetailList;

