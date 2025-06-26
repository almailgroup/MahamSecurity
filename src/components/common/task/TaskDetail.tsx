"use client";
import { Button } from "@/components/ui/button";
import { Trash2, EyeIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import { getTaskDetailList } from "@/actions/taskAction";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import TaskDetailsModal from "@/modals/TaskDetailsModal";
import Swal from "sweetalert2";
import ImagePreviewModal from "../ImagePreviewModal";
import type { ColumnDef } from "@tanstack/react-table"
import { DataTable } from "../tables/DataTable"
import { Badge, type BadgeProps } from "@/components/ui/badge";
import moment from "moment"
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { UserType } from "@/actions/clientCommon";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import DatePickerRange from "@/components/ui/DatePicker"



type Props = {};

type task = {
    _id: string
    title: string
    isActive: boolean
    type: number
    startDate?: string | Date;
    endDate?: string | Date;
    guard?: {
        name: string;
    };
}

const TaskDetailList = ({ t }: { t: (key: string) => string }) => {
    const [searchText, setSearchText] = useState("");
    const [taskDetailsModal, setTaskDetailsModal] = useState(false);
    const [editData, setEditData] = useState(null);
    const [viewMode, setViewMode] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [listData, setListData] = useState([]);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string | undefined>("");
    const [statusFilter, setStatusFilter] = useState<string>("all");
    const [isInstructionModalOpen, setIsInstructionModalOpen] = useState(false);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const router = useRouter();
    const [filterOption, setFilterOption] = useState("");
    const [filterTask, setFilterTask] = useState("");
    const [filterLeaveSite, setFilterLeaveSite] = useState("");
    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);


    const STATUS_LABELS: Record<number, string> = {
        1: "Pending",
        2: "In Progress",
        3: "Completed",
        4: "Canceled",
    } as const;

    const STATUS_BADGE_VARIANTS: Record<number, "lightWarning" | "lightPrimary" | "lightSuccess" | "lightDestructive"> = {
        1: "lightWarning",     // Pending
        2: "lightPrimary",     // In Progress
        3: "lightSuccess",     // Completed
        4: "lightDestructive", // Canceled
    };

    const {
        data: taskDetailData,
        isFetching,
        isLoading,
        refetch,
    } = useQuery(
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
                startDate: startDate ? moment(startDate).format("YYYY-MM-DD") : undefined,
                endDate: endDate ? moment(endDate).format("YYYY-MM-DD") : undefined,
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
        setSearchText(value)
        setCurrentPage(1) // Reset to first page when searching
    }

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

    const totalPages = useMemo(() => Math.ceil(total / limit), [total, limit]);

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


    const columns: ColumnDef<task>[] = [
        {
            accessorKey: "id",
            header: t("task.id"),
            cell: ({ row }) => <div>{row.index + 1 + limit * (currentPage - 1)}</div>,
        },
        {
            accessorKey: "guard.name",
            header: t("task.guard_name"),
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
                return value ? moment(value).format("DD-MM-YYYY") : "-";
            },
        },
        {
            accessorKey: "endDate",
            header: t("task.end_date"),
            cell: ({ getValue }) => {
                const value = getValue();
                return value ? moment(value).format("DD-MM-YYYY") : "-";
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
    ]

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
    )
};

export default TaskDetailList;