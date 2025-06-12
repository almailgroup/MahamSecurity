"use client"
import { Button } from "@/components/ui/button"
import { Edit, Trash2 } from "lucide-react"
import { useMemo, useState } from "react"
import { useQuery } from "react-query"
import { sitesList, updateSiteStatus, deleteSite } from "@/actions/siteAction"
import Loading from "../loader"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { TooltipProvider } from "@/components/ui/tooltip"
import Swal from "sweetalert2"
import type { ColumnDef } from "@tanstack/react-table"
import { DataTable } from "../tables/DataTable"
import { Badge } from "@/components/ui/badge"
import { useRouter } from "next/navigation"
import { handleApiError } from "@/lib/validation"

type Sites = {
    _id: string
    profileImage?: string
    name: string
    email: string
}

const SiteTable = ({ t }: { t: (key: string) => string }) => {
    const [searchText, setSearchText] = useState("")
    const [currentPage, setCurrentPage] = useState(1)
    const [limit, setLimit] = useState(10)
    const [total, setTotal] = useState(0)
    const router = useRouter();

    const { data: siteData, isFetching, refetch } = useQuery(
        useMemo(() => ["SiteList", currentPage, limit, searchText], [currentPage, limit, searchText]),
        async () => {
            const response = await sitesList({
                search: searchText,
                page: currentPage,
                limit: limit,
                isActive: 1,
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

    // Handle page change
    const handlePageChange = (page: number) => {
        setCurrentPage(page)
    }

    // Handle rows per page change
    const handleLimitChange = (newLimit: number) => {
        setLimit(newLimit)
        setCurrentPage(1) // Reset to first page when changing limit
    }

    // Handle edit site
    const handleEditData = (data: any) => {
        router.push(`edit?id=${data?._id}`);
    }

    const handleChangeStatus = async (data: any) => {
        const confirmed = await Swal.fire({
            title: "Are you sure?",
            text: `Are you sure, you want to ${data.isActive === 1 ? "inactive" : "active"} this site?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "Yes",
            cancelButtonText: "Cancel",
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await updateSiteStatus(data?._id);
                    if (response.status == 2) {
                        Swal.fire("Error", `${response.error.error}` || "Failed to update status", "error");
                        return false;
                    } else {
                        Swal.fire(
                            "Success",
                            `This site has been ${data.isActive === 1 ? "inactivated" : "activated"} successfully`,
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

    // Handle delete 
    const handleDelete = async (data: any) => {
        const confirmed = await Swal.fire({
            title: "Are you sure?",
            text: `You want to delete this site?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "Yes",
            cancelButtonText: "Cancel",
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deleteSite(data?._id);
                    if (response.status == 2) {
                        Swal.fire("Error", `${response.error.error}` || "Failed to delete guard type", "error");
                        return false
                    } else {
                        Swal.fire(
                            "Success",
                            `This ${data.title} site deleted successfully`,
                            "success"
                        );
                        return true
                    }
                } catch (error: any) {
                    Swal.fire("Error", error.message || "Failed to delete site", "error")
                    return false
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        })

        if (confirmed.isConfirmed) {
            refetch()
        }
    }

    // Define table columns
    const columns: ColumnDef<Sites>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => <div>{row.index + 1 + limit * (currentPage - 1)}</div>,
        },
        {
            accessorKey: "name",
            header: t("site.site_name"),
        },
        {
            accessorKey: "email",
            header: t("site.site_email"),
        },
        {
            accessorKey: "mobile",
            header: t("site.mobile_no"),
        },
        {
            accessorKey: "isActive",
            header: t("general_module.status"),
            cell: ({ row }) => {
                const data: any = row.original;
                return (
                    <button onClick={() => handleChangeStatus(data)} className="btn btn-link">
                        <Badge variant={data?.isActive === 1 ? "lightSuccess" : "lightDanger"}>
                            {data?.isActive === 1 ? "Active" : "Inactive"}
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
                title={t("site.site_list")}
                columns={columns}
                data={siteData || []}
                onPageChange={handlePageChange}
                handleLimitChange={handleLimitChange}
                showCheckbox={false}
                showPagination={false}
                isLoading={isFetching}
                loadingComponent={<Loading />}
            />
        </>
    )
}

export default SiteTable