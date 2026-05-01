"use client";
import { Button } from "@/components/ui/button";
import { Edit, Trash2, Plus, EyeIcon, FileText } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import { getTaskList, deleteTaskAPi } from "@/actions/taskAction";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import TaskModal from "@/modals/TaskModal";
import Swal from "sweetalert2";
import ImagePreviewModal from "../ImagePreviewModal";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import moment from "moment";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { UserType } from "@/actions/clientCommon";
import { Badge } from "@/components/ui/badge";
import { convertToArabicNumerals } from "@/utils/numeralUtils";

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

const TaskList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const [searchText, setSearchText] = useState("");
    const [taskModal, setTaskModal] = useState(false);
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
    const router = useRouter();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const companyTimezone = adminData?.attendanceTimezone ?? "";

    const companyDateFormatter = useMemo(() => {
        if (!companyTimezone) return null;
        try {
            return new Intl.DateTimeFormat("en-GB", {
                timeZone: companyTimezone,
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
            });
        } catch {
            return null;
        }
    }, [companyTimezone]);

    const formatDateByCompanyTimezone = (dateValue?: string) => {
        if (!dateValue) return "-";
        const parsed = new Date(dateValue);
        if (Number.isNaN(parsed.getTime())) {
            return moment(dateValue).format("DD-MM-YYYY");
        }
        if (companyDateFormatter) {
            return companyDateFormatter.format(parsed).replace(/\//g, "-");
        }
        return moment(parsed).format("DD-MM-YYYY");
    };
    const {
        data: taskData,
        isFetching,
        isLoading,
        refetch,
    } = useQuery(
        useMemo(
            () => ["task-list", searchText, currentPage, limit, statusFilter],
            [searchText, currentPage, limit, statusFilter]
        ),
        async () => {
            const params = {
                search: searchText,
                page: currentPage,
                limit,
                isActive: statusFilter,
            };
            const response = await getTaskList(params);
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
        router.push(`task-details?id=${data?._id}`);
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

    // const handleChangeStatus = async (data: any) => {
    //     const confirmed = await Swal.fire({
    //         title: "Are you sure?",
    //         text: `Are you sure, you want to ${data.isActive == 1 ? "Inactive" : "Active"
    //             } ${data.title} ?`,
    //         icon: "warning",
    //         showCancelButton: true,
    //         confirmButtonColor: "#3085d6",
    //         cancelButtonColor: "#d33",
    //         confirmButtonText: "Yes",
    //         cancelButtonText: "Cancel",
    //         showLoaderOnConfirm: true,
    //         preConfirm: async () => {
    //             try {
    //                 const response = await updateInstructionStatusApi(data._id);
    //                 if (response.status == 2) {
    //                     Swal.fire("Error", `${response.error.error}` || "Failed to update status", "error");
    //                 } else {
    //                     Swal.fire(
    //                         "Success",
    //                         `${data.title} ${data.isActive == 1 ? "inactive" : "active"
    //                         } successfully`,
    //                         "success"
    //                     );
    //                     refetch();
    //                 }
    //             } catch (error: any) {
    //                 Swal.fire("Error", error.message || "Failed to delete guard", "error")
    //                 return false
    //             }
    //         },
    //         allowOutsideClick: () => !Swal.isLoading(),
    //     });
    // };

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
                        Swal.fire("Success", `${data.title} Task deleted successfully`, "success");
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
                <div>{convertToArabicNumerals(String(row.index + 1 + limit * (currentPage - 1)), lng)}</div>
            ),
        },
        // {
        //     accessorKey: "guard.name",
        //     header: t("task.guard_name"),
        // },
        {
            accessorKey: "guard.name",
            header: t("task.guard_name"),
            cell: ({ row }) => {
                const data: any = row.original;
                const guardStatus = data.guard?.isActive; // Get site status from nested site object

                return (
                    <div className="flex flex-col items-start gap-1">
                        <span className="text-sm">{data.guard?.name || data.name}</span>

                        {guardStatus !== 1 && guardStatus !== undefined && (
                            <Badge variant="lightDanger" className="text-xs px-1.5 py-0.5">
                                {t("common.inactived")}
                            </Badge>
                        )}
                    </div>
                );
            },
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
            accessorKey: "title",
            header: t("task.title"),
        },
        {
            accessorKey: "startDate",
            header: t("task.start_date"),
            cell: ({ getValue }) => {
                const value = getValue() as string | undefined;
                return formatDateByCompanyTimezone(value);
            },
        },
        {
            accessorKey: "endDate",
            header: t("task.end_date"),
            cell: ({ getValue }) => {
                const value = getValue() as string | undefined;
                return formatDateByCompanyTimezone(value);
            },
        },
        {
            id: "actions",
            header: t("task.actions"),
            cell: ({ row }) => {
                const data: any = row.original;
                const guardStatus = data.guard?.isActive;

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
                            {guardStatus == 1 &&
                                ([UserType.COMPANY].includes(adminData.userType) ||
                                    ([UserType.SUPERVISOR].includes(adminData.userType) &&
                                        permissions.includes("task_main_update"))) && (
                                    <>
                                        {moment.utc(row.original.endDate).local().isSameOrAfter(moment(), "day") && (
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
                            {([UserType.COMPANY].includes(adminData.userType) ||
                                ([UserType.SUPERVISOR].includes(adminData.userType) &&
                                    permissions.includes("task_main_delete"))) && (
                                    <>
                                        {/* {moment.utc(row.original.startDate).local().isAfter(moment(), "day") && ( */}
                                            {moment.utc(row.original.startDate).local().isSameOrAfter(moment(), "day") && (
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
                            {([UserType.COMPANY].includes(adminData.userType) ||
                                ([UserType.SUPERVISOR].includes(adminData.userType) &&
                                    permissions.includes("task_scheduled_list"))) && (
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                size="icon-sm"
                                                variant="lightSecondary"
                                                onClick={() => handleTaskDetailsData(row.original)}
                                            >
                                                <FileText size={20} />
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

    return (
        <>
            <DataTable
                // title={t("instruction.guard_type_list")}
                columns={columns}
                data={taskData?.data || []}
                searchKey="title guard.name"
                searchPlaceholder={t("common.search")}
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
                // headerFilters={
                //     < Select
                //         value={statusFilter}
                //         onValueChange={(value) => {
                //             setStatusFilter(value.trim());
                //             setCurrentPage(1);
                //         }}
                //     >
                //         <SelectTrigger className="input-class text-muted w-[150px]">
                //             <SelectValue placeholder="Select Status" />
                //         </SelectTrigger>
                //         <SelectContent>
                //             <SelectGroup>
                //                 <SelectItem value=" ">All</SelectItem>
                //                 <SelectItem value="1">Active</SelectItem>
                //                 <SelectItem value="2">Inactive</SelectItem>
                //             </SelectGroup>
                //         </SelectContent>
                //     </Select>
                // }
                headerActions={
                    <>
                        {([UserType.COMPANY].includes(adminData.userType) ||
                            ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("task_main_add"))) && (
                                <Button type="button" onClick={() => setTaskModal(true)}>
                                    <Plus className="mr-2 h-4 w-4" />
                                    {t("task.add_task")}
                                </Button>
                            )}
                    </>
                }
            />

            {taskModal && (
                <TaskModal open={taskModal} close={handleModalClose} editData={editData} t={t} viewMode={viewMode} />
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

export default TaskList;
