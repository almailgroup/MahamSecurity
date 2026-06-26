"use client";

import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import { getTaskDetailList } from "@/actions/taskAction";
import Loading from "../loader";
import TaskDetailsModal from "@/modals/TaskDetailsModal";
import ImagePreviewModal from "../ImagePreviewModal";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import DatePickerRange from "@/components/ui/DatePicker";
import { convertToEnglishNumerals, formatTableRowIndex } from "@/utils/numeralUtils";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";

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
};

const TaskDetailList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone ?? "";
    const [searchText, setSearchText] = useState("");
    const [taskDetailsModal, setTaskDetailsModal] = useState(false);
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

    const { data: taskDetailData, isFetching } = useQuery(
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
            accessorKey: "guard.name",
            header: t("task.guard_name"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.guard?.name} />,
        },
        {
            accessorKey: "type",
            header: t("task.type"),
            cell: ({ row }) => {
                const type = row.original.type;
                const typeLabel = type === 1 ? "Daily" : type === 2 ? "Weekly" : "Unknown";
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
                            value={filterOption}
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
