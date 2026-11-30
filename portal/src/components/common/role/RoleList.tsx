"use client";
import { Button } from "@/components/ui/button";
import { Edit, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import Swal from "sweetalert2";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";
import { handleApiError } from "@/lib/validation";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { deleteRole, roleList, RolePayload, updateRoleStatus } from "@/actions/roleAction";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { UserType } from "@/actions/clientCommon";
import { formatTableRowIndex } from "@/utils/numeralUtils";

const RoleList = ({ t, lng }: { t: TranslationFunction; lng: string }) => {
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [filterOption, setFilterOption] = useState("");
    const router = useRouter();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();

    const {
        data: listData,
        isLoading: isListLoading,
        refetch,
    } = useQuery(
        useMemo(
            () => ["role-list", currentPage, limit, searchText, filterOption],
            [currentPage, limit, searchText, filterOption]
        ),
        async () => {
            const response = await roleList({
                search: searchText,
                page: currentPage,
                limit: limit,
                status: filterOption,
            });
            if (response?.status == 2) {
                handleApiError(response);
            }
            setTotal(response.meta.total);
            return response.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    // Handle search input
    const handleSearch = (value: string) => {
        setSearchText(value);
        setCurrentPage(1); // Reset to first page when searching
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

    const handleEditData = (data: RolePayload) => {
        router.push(`edit?id=${data?._id}`);
    };

    // update status
    const handleChangeStatus = async (data: RolePayload) => {
        const action = data.status === 1 ? t("common.inactive") : t("common.active");
        const status = data.status === 1 ? t("common.inactivated") : t("common.activated");

        const confirmed = await Swal.fire({
            title: t("role.statusConfirmTitle"),
            text: t("role.statusConfirmText", { action }),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await updateRoleStatus(data?._id);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), response.error?.error || t("common.failedToUpdate"), "error");
                        return false;
                    } else {
                        Swal.fire(t("common.success"), t("role.statusSuccess", { status }), "success");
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

    const handleDelete = async (data: RolePayload) => {
        const confirmed = await Swal.fire({
            title: t("role.deleteConfirmTitle"),
            text: t("role.deleteConfirmText"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deleteRole(data?._id);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), response.error?.error || t("common.failedToDelete"), "error");
                        return false;
                    } else {
                        Swal.fire(t("common.success"), t("role.deleteSuccess", { roleName: data.roleName }), "success");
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

    // Define table columns
    const columns: ColumnDef<RolePayload>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        {
            accessorKey: "roleName",
            header: t("role.role_name"),
        },
        {
            accessorKey: "status",
            header: t("general_module.status"),
            cell: ({ row }) => {
                const data: any = row.original;
                const canUpdateStatus =
                    [UserType.COMPANY].includes(adminData.userType) ||
                    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_role_update")) ||
                    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("supervisor_role_update"));
                return (
                    <button onClick={() => handleChangeStatus(data)} className="btn btn-link" disabled={!canUpdateStatus}>
                        <Badge variant={data?.status === 1 ? "lightSuccess" : "lightDanger"}>
                            {data?.status === 1 ? t("common.actived") : t("common.inactived")}
                        </Badge>
                    </button>
                );
            },
        },
    ];

    const isCompany = [UserType.COMPANY, UserType.ADMIN].includes(adminData.userType);
    const isSupervisorWithPermissions =
        [UserType.COMPANY_ROLE].includes(adminData.userType) &&
        (permissions.includes("supervisor_role_delete") || permissions.includes("supervisor_role_update"));
    const isSubAdminWithPermissions =
        [UserType.SUB_ADMIN].includes(adminData.userType) &&
        (permissions.includes("admin_role_delete") || permissions.includes("admin_role_update"));

    {
        (isCompany || isSupervisorWithPermissions || isSubAdminWithPermissions) &&
            columns.push({
                id: "actions",
                header: t("general_module.action"),
                cell: ({ row }) => {
                    return (
                        <TooltipProvider>
                            <div className="flex items-center gap-2">
                                {/* Edit button - hide if SUPERVISOR or SUB_ADMIN is trying to edit their own role */}
                                {([UserType.COMPANY, UserType.ADMIN].includes(adminData.userType) ||
                                    ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                        permissions.includes("admin_role_update") &&
                                        row.original._id !== adminData.roleId) ||
                                    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                        permissions.includes("supervisor_role_update") &&
                                        row.original._id !== adminData.roleId)) && (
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
                                {/* Delete button - hide if SUPERVISOR or SUB_ADMIN is trying to delete their own role */}
                                {([UserType.COMPANY, UserType.ADMIN].includes(adminData.userType) ||
                                    ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                        permissions.includes("admin_role_delete") &&
                                        row.original._id !== adminData.roleId) ||
                                    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                        permissions.includes("supervisor_role_delete") &&
                                        row.original._id !== adminData.roleId)) && (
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
                                                <p>{t("general_module.delete")}</p>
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
                columns={columns}
                data={listData || []}
                searchKey="roleName"
                searchPlaceholder={t("general_module.search")}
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
                        value={filterOption}
                        onValueChange={(value) => {
                            setFilterOption(value.trim());
                            setCurrentPage(1);
                        }}
                    >
                        <SelectTrigger className="input-class text-muted w-[150px]">
                            <SelectValue placeholder={t("common.select_status")} />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                <SelectItem value=" ">{t("common.all")}</SelectItem>
                                <SelectItem value="1">{t("common.actived")}</SelectItem>
                                <SelectItem value="2">{t("common.inactived")}</SelectItem>
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                }
                headerActions={
                    <>
                        {([/* UserType.COMPANY, */ UserType.ADMIN].includes(adminData.userType) ||
                            ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_role_add")) /* ||
                            ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                permissions.includes("supervisor_role_add")) */) && (
                                <Button type="button" onClick={() => router.push("add")}>
                                    <Plus className="mr-2 h-4 w-4" />
                                    {t("role.add_role")}
                                </Button>
                            )}
                    </>
                }
            />
        </>
    );
};

export default RoleList;
