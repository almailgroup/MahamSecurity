"use client";
import { Button } from "@/components/ui/button";
import { Edit, Trash2, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import {
    getGuardTypeList,
    deleteGuardTypeApi,
    updateGuardTypeStatusApi,
    UpdateGuardTypeStatusPayload,
    DeleteGuardTypePayload,
} from "@/actions/authAction";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import GuardTypeModal from "@/modals/GuardTypeModal";
import Swal from "sweetalert2";
import ImagePreviewModal from "../ImagePreviewModal";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { handleApiError } from "@/lib/validation";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { UserType } from "@/actions/clientCommon";
import { formatTableRowIndex } from "@/utils/numeralUtils";

type guardType = {
    _id: string;
    title: string;
    isActive: boolean;
};

const GuardTypeList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const [searchText, setSearchText] = useState("");

    const [guardTypeModal, setGuardTypeModal] = useState(false);
    const [editGuardTypeData, setEditGuardTypeData] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string | undefined>("");
    const [statusFilter, setStatusFilter] = useState("");
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();

    // 👇 Memoize the query key

    const {
        data: guardTypeData,
        isLoading: isListLoading,
        refetch,
    } = useQuery(
        useMemo(
            () => ["guardTypeList", searchText, currentPage, limit, statusFilter],
            [searchText, currentPage, limit, statusFilter]
        ),
        async () => {
            let isActive;
            if (statusFilter === "active") isActive = 1;
            else if (statusFilter === "inactive") isActive = 2;

            const params = {
                search: searchText,
                page: currentPage,
                limit,
                isActive: statusFilter,
            };

            const response = await getGuardTypeList(params);
            if (response?.status == 2) {
                handleApiError(response);
            }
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
        setGuardTypeModal(false);
        setEditGuardTypeData(null);
    };

    const handleEditData = (data: any) => {
        setGuardTypeModal(true);
        setEditGuardTypeData(data);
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

    const handleChangeStatus = async (data: UpdateGuardTypeStatusPayload) => {
        const confirmed = await Swal.fire({
            title: t("guard_type_module.statusConfirmTitle"),
            text: `${t("guard_type_module.statusConfirmText")} ${data.isActive === 1 ? t("common.inactive") : t("common.active")
                } ${data?.title} ?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await updateGuardTypeStatusApi({
                        _id: data._id,
                        title: data.title,
                        isActive: data.isActive,
                    });
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), `${response.error.error}` || t("common.failedToUpdate"), "error");
                        return false;
                    } else {
                        Swal.fire(
                            "Success",
                            `${data.title} ${data.isActive == 1 ? "inactive" : "active"} successfully`,
                            "success"
                        );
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

    const handleDelete = async (data: DeleteGuardTypePayload) => {
        const confirmed = await Swal.fire({
            title: t("guard_type_module.deleteConfirmTitle"),
            text: t("guard_type_module.deleteConfirmText"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deleteGuardTypeApi(data);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), `${response.error.error}` || t("common.failedToDelete"), "error");
                        return false;
                    } else {
                        Swal.fire("Success", `${data.title} Guard type deleted successfully`, "success");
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

    const columns: ColumnDef<guardType>[] = [
        {
            accessorKey: "id",
            header: t("guard_type_module.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        {
            accessorKey: "title",
            header: t("guard_type_module.name"),
        },
        {
            accessorKey: "isActive",
            header: t("guard_type_module.status"),
            cell: ({ row }) => {
                const data: any = row.original;
                const canUpdateStatus =
                    [UserType.COMPANY].includes(adminData.userType) ||
                    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("employee_type_update"));

                return canUpdateStatus ? (
                    <button onClick={() => handleChangeStatus(data)} className="btn btn-link">
                        <Badge variant={data?.isActive === 1 ? "lightSuccess" : "lightDanger"}>
                            {data?.isActive === 1 ? t("common.actived") : t("common.inactived")}
                        </Badge>
                    </button>
                ) : (
                    <Badge variant={data?.isActive === 1 ? "lightSuccess" : "lightDanger"}>
                        {data?.isActive === 1 ? t("common.actived") : t("common.inactived")}
                    </Badge>
                );
            },
        },
    ];
    const isCompany = [UserType.COMPANY].includes(adminData.userType);
    const isSupervisorWithPermissions =
        [UserType.COMPANY_ROLE].includes(adminData.userType) &&
        (permissions.includes("employee_type_update") || permissions.includes("employee_type_delete"));
    {
        (isCompany || isSupervisorWithPermissions) &&
            columns.push({
                id: "actions",
                header: t("company_module.actions"),
                cell: ({ row }) => {
                    return (
                        <TooltipProvider>
                            <div className="flex items-center gap-2">
                                {([UserType.COMPANY].includes(adminData.userType) ||
                                    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                        permissions.includes("employee_type_update"))) && (
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon-sm"
                                                    variant="lightPrimary"
                                                    onClick={() =>
                                                        handleEditData({
                                                            guardTypeId: String(row.original._id),
                                                            title: row.original.title,
                                                            isActive: row.original.isActive,
                                                        })
                                                    }
                                                >
                                                    <Edit size={20} />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                <p>{t("guard_type_module.edit")}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    )}
                                {([UserType.COMPANY].includes(adminData.userType) ||
                                    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                        permissions.includes("employee_type_delete"))) && (
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon-sm"
                                                    variant="lightDanger"
                                                    onClick={() =>
                                                        handleDelete({ _id: String(row.original._id), title: row.original.title })
                                                    }
                                                >
                                                    <Trash2 size={20} />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                <p>{t("guard_type_module.delete")}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    )}
                            </div>
                        </TooltipProvider>
                    );
                },
            });
    }

    return (
        <>
            <DataTable
                // title={t("guard_type_module.guard_type_list")}
                columns={columns}
                data={guardTypeData?.data || []}
                searchKey="name, title"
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
                isLoading={isListLoading}
                loadingComponent={<Loading />}
                headerFilters={
                    <Select
                        value={statusFilter}
                        onValueChange={(value) => {
                            setStatusFilter(value.trim());
                            setCurrentPage(1);
                        }}
                    >
                        <SelectTrigger className="input-class text-muted w-[150px]">
                            <SelectValue placeholder={t("common.select_status")} />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                <SelectItem value="all">{t("common.all")}</SelectItem>
                                <SelectItem value="1">{t("common.actived")}</SelectItem>
                                <SelectItem value="2">{t("common.inactived")}</SelectItem>
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                }
                headerActions={
                    ([UserType.COMPANY].includes(adminData.userType) ||
                        ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("employee_type_add"))) && (
                        <Button type="button" onClick={() => setGuardTypeModal(true)}>
                            <Plus className="mr-2 h-4 w-4" />
                            {t("guard_type_module.add_guard_type")}
                        </Button>
                    )
                }
            />

            {GuardTypeModal && (
                <GuardTypeModal
                    open={guardTypeModal}
                    close={handleModalClose}
                    editGuardTypeData={editGuardTypeData}
                    t={t}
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

export default GuardTypeList;
