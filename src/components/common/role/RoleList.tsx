"use client"
import { Button } from "@/components/ui/button"
import { Edit, Plus, Trash2 } from "lucide-react"
import { useMemo, useState } from "react"
import { useQuery } from "react-query"
import Loading from "../loader"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { TooltipProvider } from "@/components/ui/tooltip"
import Swal from "sweetalert2"
import type { ColumnDef } from "@tanstack/react-table"
import { DataTable } from "../tables/DataTable"
import { Badge } from "@/components/ui/badge"
import { useRouter } from "next/navigation"
import { handleApiError } from "@/lib/validation"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { deleteRole, roleList, RolePayload, updateRoleStatus } from "@/actions/roleAction"

const RoleList = ({ t }: { t: (key: string) => string }) => {
    const [searchText, setSearchText] = useState("")
    const [currentPage, setCurrentPage] = useState(1)
    const [limit, setLimit] = useState(10)
    const [total, setTotal] = useState(0)
    const [filterOption, setFilterOption] = useState("");
    const router = useRouter();

    const { data: listData, isFetching, refetch } = useQuery(
        useMemo(() => ["role-list", currentPage, limit, searchText, filterOption], [currentPage, limit, searchText, filterOption]),
        async () => {
            const response = await roleList({
                search: searchText,
                page: currentPage,
                limit: limit,
                status: filterOption,
            })
            if (response?.status == 2) {
                handleApiError(response)
            }
            setTotal(response.meta.total)
            return response.data
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    // Handle search input
    const handleSearch = (value: string) => {
        setSearchText(value)
        setCurrentPage(1) // Reset to first page when searching
    }

    // Handle page change
    const handlePageChange = (page: number) => {
        setCurrentPage(page)
    }

    // Handle rows per page change
    const handleLimitChange = (newLimit: number) => {
        setLimit(newLimit)
        setCurrentPage(1) // Reset to first page when changing limit
    }

    const handleEditData = (data: RolePayload) => {
        router.push(`edit?id=${data?._id}`);
    }

    // update status
    const handleChangeStatus = async (data: RolePayload) => {
        const confirmed = await Swal.fire({
            title: "Are you sure?",
            text: `Are you sure, you want to ${data.status === 1 ? "inactive" : "active"} this role?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "Yes",
            cancelButtonText: "Cancel",
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await updateRoleStatus(data?._id);
                    if (response.status == 2) {
                        Swal.fire("Error", `${response.error.error}` || "Failed to update status", "error");
                        return false;
                    } else {
                        Swal.fire(
                            "Success",
                            `This role has been ${data.status === 1 ? "inactivated" : "activated"} successfully`,
                            "success"
                        );
                        return true;
                    }
                } catch (error: any) {
                    Swal.fire("Error", error.message || "Failed to update status", "error");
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
            title: "Are you sure?",
            text: `You want to delete this role?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "Yes",
            cancelButtonText: "Cancel",
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deleteRole(data?._id);
                    if (response.status == 2) {
                        Swal.fire("Error", `${response.error.error}` || "Failed to delete role", "error");
                        return false
                    } else {
                        Swal.fire(
                            "Success",
                            `This ${data.roleName} role has been deleted successfully`,
                            "success"
                        );
                        return true
                    }
                } catch (error: any) {
                    Swal.fire("Error", error.message || "Failed to delete role", "error")
                    return false
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });
        if (confirmed.isConfirmed) {
            refetch();
        }
    }

    // Define table columns
    const columns: ColumnDef<RolePayload>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => <div>{row.index + 1 + limit * (currentPage - 1)}</div>,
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
                return (
                    <button onClick={() => handleChangeStatus(data)} className="btn btn-link">
                        <Badge variant={data?.status === 1 ? "lightSuccess" : "lightDanger"}>
                            {data?.status === 1 ? "Active" : "Inactive"}
                        </Badge>
                    </button>
                );
            },
        },
        {
            id: "actions",
            header: t("general_module.action"),
            cell: ({ row }) => {
                return (
                    <TooltipProvider>
                        <div className="flex items-center gap-2">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button size="icon-sm" variant="lightPrimary" onClick={() => handleEditData(row.original)}>
                                        <Edit size={20} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>{t("general_module.edit")}</p>
                                </TooltipContent>
                            </Tooltip>

                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button size="icon-sm" variant="lightDanger" onClick={() => handleDelete(row.original)}>
                                        <Trash2 size={20} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>{t("general_module.delete")}</p>
                                </TooltipContent>
                            </Tooltip>
                        </div>
                    </TooltipProvider>
                )
            },
        },
    ]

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
                isLoading={isFetching}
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
                            <SelectValue placeholder="Select Status" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                <SelectItem value=" ">All</SelectItem>
                                <SelectItem value="1">Active</SelectItem>
                                <SelectItem value="2">Inactive</SelectItem>
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                }
                headerActions={
                    <Button type="button" onClick={() => router.push("add")}>
                        <Plus className="mr-2 h-4 w-4" />
                        {t("role.add_role")}
                    </Button>
                }
            />
        </>
    )
}

export default RoleList