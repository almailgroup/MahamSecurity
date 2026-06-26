"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trash2, EyeIcon, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import { getTaskDetailsList, deleteTaskDetailsAPi } from "@/actions/taskAction";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import TaskDetailsModal from "@/modals/TaskDetailsModal";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import Swal from "sweetalert2";
import ImagePreviewModal from "../ImagePreviewModal";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { UserType } from "@/actions/clientCommon";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import moment from "moment-timezone";
import DatePickerRange from "@/components/ui/DatePicker";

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
    status?: number;
};

const TaskDetailsList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const { navigateTo } = useAppNavigation();
    const [searchText, setSearchText] = useState("");
    const [taskDetailsModal, setTaskDetailsModal] = useState(false);
    const [editData, setEditData] = useState(null);
    const [viewMode, setViewMode] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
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

    const {
        data: taskDetailsData,
        isFetching,
        isLoading,
        refetch,
    } = useQuery(
        useMemo(
            () => ["taskdetails-list", taskId, searchText, currentPage, limit, statusFilter],
            [taskId, searchText, currentPage, limit, statusFilter]
        ),
        async () => {
            const response = await getTaskDetailsList(taskId);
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

    const handleDelete = async (data: any) => {
        const confirmed = await Swal.fire({
            title: "Are you sure?",
            text: `Do you want to delete Task?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "Yes",
            cancelButtonText: "Cancel",
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deleteTaskDetailsAPi(data._id);
                    if (response.status == 2) {
                        Swal.fire("Error", `${response.error.error}` || "Failed to delete task", "error");
                    } else {
                        Swal.fire("Success", `Task deleted successfully`, "success");
                        return true;
                    }
                } catch (error: any) {
                    Swal.fire("Error", error.message || "Failed to delete task", "error");
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            refetch();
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
                            {([UserType.COMPANY].includes(adminData.userType) ||
                                ([UserType.SUPERVISOR].includes(adminData.userType) &&
                                    permissions.includes("task_scheduled_delete"))) &&
                                row.original.status === 1 && (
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

    const taskInfo = taskDetailsData?.data?.[0]?.task;

    const getPriorityBadge = (priority: number | undefined) => {
        const num = Number(priority);
        if (num === 1) return <Badge variant="lightSuccess">{t("task.low")}</Badge>;
        if (num === 3) return <Badge variant="lightOrange">{t("task.high")}</Badge>;
        if (num === 4) return <Badge variant="lightDanger">{t("task.urgent")}</Badge>;
        return <Badge variant="lightWarning">{t("task.medium")}</Badge>;
    };

    const plainTextDesc = taskInfo?.description ? taskInfo.description.replace(/<[^>]+>/g, '') : '';
    const wordsArray = plainTextDesc.trim().split(/\s+/).filter(Boolean);
    const isLongDescription = wordsArray.length > 10;
    const truncatedDesc = wordsArray.slice(0, 10).join(' ') + '...';

    const filteredData = useMemo(() => {
        let result = taskDetailsData?.data || [];
        if (statusFilter !== "all") {
            result = result.filter((item: any) => item.status?.toString() === statusFilter);
        }
        if (approvalStatusFilter !== "all") {
            result = result.filter((item: any) => (item.isApproved ?? 0).toString() === approvalStatusFilter);
        }
        if (startDate) {
            const start = moment(startDate).startOf("day");
            result = result.filter((item: any) => moment(item.startDate).isSameOrAfter(start));
        }
        if (endDate) {
            const end = moment(endDate).endOf("day");
            result = result.filter((item: any) => moment(item.startDate).isSameOrBefore(end));
        }
        return result;
    }, [taskDetailsData?.data, statusFilter, approvalStatusFilter, startDate, endDate]);

    const paginatedData = useMemo(() => {
        const startIndex = (currentPage - 1) * limit;
        return filteredData.slice(startIndex, startIndex + limit);
    }, [filteredData, currentPage, limit]);

    const displayTotal = filteredData.length;

    return (
        <>
            <DataTable
                className="relative"
                title={
                    <>
                        {taskInfo && (
                            <div className="flex flex-col mb-2 pr-20 sm:pr-24">
                                <div className="flex items-center gap-3 mb-2">
                                    <h2 className="text-xl font-semibold">{taskInfo.title}</h2>
                                    {getPriorityBadge(taskInfo?.priority)}
                                </div>
                                {taskInfo.description && (
                                    <div className="flex flex-col items-start w-full">
                                        {showFullDescription ? (
                                            <div 
                                                className="text-sm text-gray-600 dark:text-gray-300 w-full max-h-[60vh] overflow-y-auto break-words"
                                                dangerouslySetInnerHTML={{ __html: taskInfo.description }}
                                            />
                                        ) : (
                                            <div className="text-sm text-gray-600 dark:text-gray-300 w-full break-words">
                                                {isLongDescription ? truncatedDesc : (
                                                    <div dangerouslySetInnerHTML={{ __html: taskInfo.description }} />
                                                )}
                                            </div>
                                        )}
                                        {isLongDescription && (
                                            <button
                                                type="button"
                                                className="text-xs text-primary hover:underline font-medium mt-1 cursor-pointer"
                                                onClick={() => setShowFullDescription(!showFullDescription)}
                                            >
                                                {showFullDescription ? t("common.see_less") : t("common.see_more")}
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                        
                        <Button className="absolute top-6 right-6 ps-2" size="sm" onClick={() => navigateTo("task")}>
                            <ArrowLeft className="me-1" /> {t("general_module.back")}
                        </Button>
                    </>
                }
                columns={columns}
                data={paginatedData}
                inlineHeaderFilters={true}
                headerFilters={
                    <div className="flex flex-wrap gap-4 items-center">
                        <div className="w-48">
                            <Select value={statusFilter} onValueChange={(val) => { setStatusFilter(val); setCurrentPage(1); }}>
                                <SelectTrigger>
                                    <SelectValue placeholder={t("task.status")} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">{t("common.all")} {t("task.status")}</SelectItem>
                                    <SelectItem value="1">{t("task_status.pending")}</SelectItem>
                                    <SelectItem value="2">{t("task_status.in_progress")}</SelectItem>
                                    <SelectItem value="3">{t("task_status.complete")}</SelectItem>
                                    <SelectItem value="4">{t("task_status.canceled")}</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="w-48">
                            <Select value={approvalStatusFilter} onValueChange={(val) => { setApprovalStatusFilter(val); setCurrentPage(1); }}>
                                <SelectTrigger>
                                    <SelectValue placeholder={t("task.approval_status")} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">{t("common.all")} {t("task.approval_status")}</SelectItem>
                                    <SelectItem value="0">{t("task.approval_pending")}</SelectItem>
                                    <SelectItem value="1">{t("task.approval_approved")}</SelectItem>
                                    <SelectItem value="2">{t("task.approval_rejected")}</SelectItem>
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
                totalPages={Math.ceil(displayTotal / limit)}
                onPageChange={handlePageChange}
                handleLimitChange={handleLimitChange}
                showCheckbox={false}
                showPagination={true}
                isLoading={isFetching}
                loadingComponent={<Loading />}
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

export default TaskDetailsList;
