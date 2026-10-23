"use client";
import { Button } from "@/components/ui/button";
import { Edit, Plus, Trash2, KeyRound } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import Swal from "sweetalert2";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { Badge } from "@/components/ui/badge";
import { handleApiError } from "@/lib/validation";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import SubadminModal from "@/modals/SubadminModal";
import ChangePasswordModal from "../guard/ChangePasswordModal";
import { deleteSubadmin, subadminList, SubadminPayload, updateSubadminStatus } from "@/actions/subadminAction";
import permissionProvider from "@/context/PermissionProvider";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";
import { formatTableRowIndex } from "@/utils/numeralUtils";

const SupervisorList = ({ t, lng }: { t: TranslationFunction; lng: string }) => {
    const queryClient = useQueryClient();
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [openModal, setOpenModal] = useState(false);
    const [editData, setEditData] = useState<SubadminPayload | null>(null);
    const [changePasswordModal, setChangePasswordModal] = useState(false);
    const [selectedSupervisor, setSelectedSupervisor] = useState<{ id: string; name: string } | null>(null);
    const [filterOption, setFilterOption] = useState("");
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();

    const {
        data: listData,
        isLoading: isListLoading,
        refetch,
    } = useQuery(
        useMemo(
            () => ["supervisor-list", currentPage, limit, searchText, filterOption],
            [currentPage, limit, searchText, filterOption]
        ),
        async () => {
            const response = await subadminList({
                search: searchText,
                page: currentPage,
                limit: limit,
                isActive: filterOption,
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

    const handleEditData = (data: SubadminPayload) => {
        setEditData(data);
        setOpenModal(true);
    };

    // Handle modal close
    const handleModalClose = () => {
        setOpenModal(false);
        setEditData(null);
    };

    const handleChangePassword = (supervisor: SubadminPayload) => {
        setSelectedSupervisor({ id: supervisor._id, name: supervisor.name });
        setChangePasswordModal(true);
    };

    const handleRefreshUserData = useCallback(() => {
        queryClient.invalidateQueries(["adminProfile"]);
    }, [queryClient]);

    const handleChangePasswordModalClose = () => {
        setSelectedSupervisor(null);
        setChangePasswordModal(false);
    };

    // update status
    const handleChangeStatus = async (data: SubadminPayload) => {
        const action = data.isActive === 1 ? t("common.inactive") : t("common.active");
        const status = data.isActive === 1 ? t("common.inactivated") : t("common.activated");

        const confirmed = await Swal.fire({
            title: t("supervisor.statusConfirmTitle"),
            text: t("supervisor.statusConfirmText", { action }),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await updateSubadminStatus(data?._id);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), `${response.error.error}` || t("common.failedToUpdate"), "error");
                        return false;
                    } else {
                        Swal.fire(t("common.success"), t("supervisor.statusSuccess", { status }), "success");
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

    const handleDelete = async (data: SubadminPayload) => {
        const confirmed = await Swal.fire({
            title: t("supervisor.deleteConfirmTitle"),
            text: t("supervisor.deleteConfirmText"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deleteSubadmin(data?._id);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), `${response.error.error}` || t("common.failedToDelete"), "error");
                        return false;
                    } else {
                        Swal.fire(t("common.success"), t("supervisor.deleteSuccess"), "success");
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
    const columns: ColumnDef<SubadminPayload>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        {
            accessorKey: "name",
            header: t("subadmin.supervisor_name"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.name} />,
        },
        {
            accessorKey: "email",
            header: t("subadmin.email"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.email} />,
        },
        {
            accessorKey: "mobile",
            header: t("subadmin.mobile"),
        },
        {
            accessorKey: "roleId.roleName",
            header: t("role.role_name"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.roleId?.roleName} />,
        },
        {
            accessorKey: "isActive",
            header: t("general_module.status"),
            cell: ({ row }) => {
                const data: any = row.original;
                const canUpdateStatus =
                    [UserType.COMPANY].includes(adminData.userType) ||
                    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("supervisor_update"));
                return (
                    <button onClick={() => handleChangeStatus(data)} className="btn btn-link" disabled={!canUpdateStatus}>
                        <Badge variant={data?.isActive === 1 ? "lightSuccess" : "lightDanger"}>
                            {data?.isActive === 1 ? t("common.actived") : t("common.inactived")}
                        </Badge>
                    </button>
                );
            },
        },
    ];
    const isAdmin = [UserType.ADMIN].includes(adminData.userType);
    const isSubAdmin = [UserType.SUB_ADMIN].includes(adminData.userType);
    const isCompany = [UserType.COMPANY].includes(adminData.userType);
    const isSupervisorWithPermissions =
        [UserType.COMPANY_ROLE].includes(adminData.userType) &&
        (permissions.includes("supervisor_update") || permissions.includes("supervisor_delete") || permissions.includes("supervisor_changes_password"));

    {
        (isAdmin || isSubAdmin || isCompany || isSupervisorWithPermissions) &&
            columns.push({
                id: "actions",
                header: t("general_module.action"),
                cell: ({ row }) => {
                    return (
                        <TooltipProvider>
                            <div className="flex items-center gap-2">
                                {([UserType.ADMIN, UserType.COMPANY].includes(adminData.userType) ||
                                    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                        permissions.includes("supervisor_update")) ||
                                    ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                        permissions.includes("supervisor_update"))) && (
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
                                {/* Change Password button - show for COMPANY and SUPERVISOR with permission, but not for own account */}
                                {([UserType.COMPANY].includes(adminData.userType) ||
                                    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                        row.original._id !== adminData._id &&
                                        permissions.includes("supervisor_supervisor_changes_password"))) && (
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon-sm"
                                                    variant="lightWarning"
                                                    onClick={() => handleChangePassword(row.original)}
                                                >
                                                    <KeyRound size={20} />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                <p>{t("supervisor.change_password")}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    )}
                                {([UserType.ADMIN, UserType.COMPANY].includes(adminData.userType) ||
                                    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                        permissions.includes("supervisor_delete")) ||
                                    ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                        permissions.includes("supervisor_delete"))) && (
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
                searchKey="name email mobile"
                tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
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
                        {([UserType.COMPANY].includes(adminData.userType) ||
                            ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                permissions.includes("supervisor_add"))) && (
                                <Button type="button" onClick={() => setOpenModal(true)}>
                                    <Plus className="mr-2 h-4 w-4" />
                                    {t("subadmin.add_supervisor")}
                                </Button>
                            )}
                    </>
                }
            />

            {openModal && <SubadminModal open={openModal} close={handleModalClose} editData={editData} t={t} />}
            {changePasswordModal && selectedSupervisor && (
                <ChangePasswordModal
                    isOpen={changePasswordModal}
                    onClose={handleChangePasswordModalClose}
                    userId={selectedSupervisor.id}
                    userName={selectedSupervisor.name}
                    userType="supervisor"
                    userGoogle2faStatus={adminData?.google2faStatus || 2}
                    onRefreshUserData={handleRefreshUserData}
                    t={t}
                />
            )}
        </>
    );
};

export default SupervisorList;
