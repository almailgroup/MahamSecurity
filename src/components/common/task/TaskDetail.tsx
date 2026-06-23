"use client";

import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import { getTaskDetailList } from "@/actions/taskAction";
import Loading from "../loader";
import TaskDetailsModal from "@/modals/TaskDetailsModal";
import TaskPerformModal from "@/modals/TaskPerformModal";
import ImagePreviewModal from "../ImagePreviewModal";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import DatePickerRange from "@/components/ui/DatePicker";
import { convertToEnglishNumerals, convertToArabicNumerals } from "@/utils/numeralUtils";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { EyeIcon, CheckCircle, Info } from "lucide-react";
import TaskModal from "@/modals/TaskModal";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { UserType } from "@/actions/clientCommon";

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

const TaskDetailList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone ?? "";
    const [searchText, setSearchText] = useState("");
    const [taskDetailsModal, setTaskDetailsModal] = useState(false);
    const [taskPerformModal, setTaskPerformModal] = useState(false);
    const [baseTaskModal, setBaseTaskModal] = useState(false);
    const [baseTaskData, setBaseTaskData] = useState(null);
    const [editData, setEditData] = useState(null);
    const [viewMode, setViewMode] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string | undefined>("");
    const [filterOption, setFilterOption] = useState("");
    const [filterTask, setFilterTask] = useState("");
    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);

    const STATUS_LABELS: Record<number, string> = {
        1: t("task_status.pending"),
        2: t("task_status.in_progress"),
        3: t("task_status.complete"),
        4: t("task_status.canceled"),
    } as const;

    const STATUS_BADGE_VARIANTS: Record<number, "lightWarning" | "lightPrimary" | "lightSuccess" | "lightDanger"> = {
        1: "lightWarning", // Pending
        2: "lightPrimary", // In Progress
        3: "lightSuccess", // Completed
        4: "lightDanger", // Canceled
    };

    const APPROVAL_STATUS_LABELS: Record<number, string> = {
        0: t("task.approval_pending"),
        1: t("task.approval_approved"),
        2: t("task.approval_rejected"),
    } as const;

    const APPROVAL_BADGE_VARIANTS: Record<number, "lightWarning" | "lightSuccess" | "lightDanger"> = {
        0: "lightWarning",  // Pending
        1: "lightSuccess",  // Approved
        2: "lightDanger",   // Rejected
    };

    const { data: taskDetailData, isFetching, refetch } = useQuery(
        useMemo(
            () => ["taskdetail-list", searchText, currentPage, limit, filterOption, filterTask, endDate],
            [searchText, currentPage, limit, filterOption, filterTask, endDate]
        ),
        async () => {
            const params = {
                search: searchText,
                page: currentPage,
                limit,
                status: filterOption,
                type: filterTask,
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
        if (baseTask && data?.guard) {
            baseTask.guard = data.guard;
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
                <div>{convertToArabicNumerals(String(row.index + 1 + limit * (currentPage - 1)), lng)}</div>
            ),
        },
        {
            accessorKey: "task.title",
            header: t("task.title") || "Task Title",
            cell: ({ row }) => {
                const title = row.original?.task?.title || "-";
                return <div>{title}</div>;
            }
        },
        {
            accessorKey: "guard.name",
            header: t("task.guard_name"),
        },
        {
            accessorKey: "type",
            header: t("task.type"),
            cell: ({ row }) => {
                const type = Number(row.original.type);
                const typeLabel = type === 1 ? t("task.daily") : type === 2 ? t("task.weekly") : type === 3 ? t("task.one_time") : "Unknown";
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
                const status = data?.status;
                return (
                    <Badge variant={(STATUS_BADGE_VARIANTS[status] as BadgeProps["variant"]) ?? "default"}>
                        {STATUS_LABELS[status] ?? "Unknown"}
                    </Badge>
                );
            },
        },
        {
            accessorKey: "isApproved",
            header: t("task.approval_status"),
            cell: ({ row }) => {
                const data: any = row.original;
                const isApproved = data?.isApproved ?? 0;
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
                const isAssignee = adminData?.userType === UserType.SITES && data.userType === UserType.SITES;

                return (
                    <TooltipProvider>
                        <div className="flex items-center gap-2">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button size="icon-sm" variant="lightSecondary" onClick={() => handleViewBaseData(row.original)}>
                                        <Info size={20} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>{t("task.view_task_info") || "Task Info"}</p>
                                </TooltipContent>
                            </Tooltip>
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

                            {isAssignee && data.status !== 3 && (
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
                isLoading={isFetching}
                loadingComponent={<Loading />}
                headerFilters={
                    <>
                        <Select
                            value={filterOption}
                            onValueChange={(value) => {
                                setFilterOption(value.trim());
                                setCurrentPage(1);
                            }}
                        >
                            <SelectTrigger className="input-class text-muted w-[160px]">
                                <SelectValue placeholder={t("common.select_status")} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    <SelectItem value=" ">{t("common.all")}</SelectItem>
                                    <SelectItem value="1">{t("task.pending")}</SelectItem>
                                    <SelectItem value="2">{t("task.in_progress")}</SelectItem>
                                    <SelectItem value="3">{t("task.completed")}</SelectItem>
                                    <SelectItem value="4">{t("task.cancelled")}</SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>

                        <Select
                            value={filterTask}
                            onValueChange={(value) => {
                                setFilterTask(value.trim());
                                setCurrentPage(1);
                            }}
                        >
                            <SelectTrigger className="input-class text-muted w-[160px]">
                                <SelectValue placeholder={t("task.select_type")} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    <SelectItem value=" ">{t("common.all")}</SelectItem>
                                    <SelectItem value="1">{t("task.daily")}</SelectItem>
                                    <SelectItem value="2">{t("task.weekly")}</SelectItem>
                                    <SelectItem value="3">{t("task.one_time")}</SelectItem>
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
            />

            {/* Add the TaskModal component here - this was missing! */}
            {taskDetailsModal && (
                <TaskDetailsModal
                    open={taskDetailsModal}
                    close={handleModalClose}
                    editData={editData}
                    t={t}
                    viewMode={viewMode}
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
