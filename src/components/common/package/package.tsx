"use client"
import { Button } from "@/components/ui/button"
import { Edit, Plus, Trash2 } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { useQuery } from "react-query"
import { getPackageList, deletePackageAPi } from "@/actions/package"
import Loading from "../loader"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { TooltipProvider } from "@/components/ui/tooltip"
import PackageModal from "@/modals/PackageModal"
import Swal from "sweetalert2"
import Image from "next/image"
import ImagePreviewModal from "../ImagePreviewModal"
import type { ColumnDef } from "@tanstack/react-table"
import { DataTable } from "../tables/DataTable"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { handleApiError } from "@/lib/validation"
import { useRouter } from "next/navigation"
import GuardIcon from "../../icons/sidebar/GuardIcon";
import SitesIcon from "../../icons/sidebar/SitesIcon";





type Package = {
    _id: string
    title: string
    amount: string
    guardLimit: string
    siteLimit: string
}

const PackageList = ({ t }: { t: (key: string) => string }) => {
    const [searchText, setSearchText] = useState("")
    const [currentPage, setCurrentPage] = useState(1)
    const [limit, setLimit] = useState(10)
    const [total, setTotal] = useState(0)
    const [statusFilter, setStatusFilter] = useState<string>("all");

    const [packageModal, setPackageModal] = useState(false)
    const [editDeviceData, setEditDeviceData] = useState<Package | null>(null)
    const [imagePreviewModal, setImagePreviewModal] = useState(false)
    const [imagePreviewLink, setImagePreviewLink] = useState<string>("")
    const router = useRouter();


    // Create query key for react-query
    const {
        data: packageData,
        isFetching,
        refetch,
    } = useQuery(
        useMemo(
            () => ["packageList", currentPage, limit, searchText, statusFilter],
            [currentPage, limit, searchText, statusFilter]
        ),
        async () => {
            const params: any = {
                search: searchText,
                page: currentPage,
                limit: limit,
            };

            const response = await getPackageList(params);
            if (response?.status == 2) {
                handleApiError(response)
            }
            setTotal(response.meta.total);
            return response.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    console.log("packageData",packageData);
    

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

    // Handle edit company
    const handleEditData = (data: Package) => {
        setEditDeviceData(data)
        setPackageModal(true)
    }

    // Handle modal close
    const handleModalClose = () => {
        setPackageModal(false)
        setEditDeviceData(null)
        // refetch() // Refresh data after modal closes
    }

    // Handle image preview
    const handleClickImage = (imageUrl: string) => {
        setImagePreviewLink(imageUrl)
        setImagePreviewModal(true)
    }

    // Handle image modal close
    const handleImageModalClose = () => {
        setImagePreviewLink("")
        setImagePreviewModal(false)
    }

    // Handle delete package
    const handleDelete = async (data: any) => {
        const confirmed = await Swal.fire({
            title: "Are you sure?",
            text: `Do you want to delete "${data.title}" package?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "Yes",
            cancelButtonText: "Cancel",
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deletePackageAPi(data._id);
                    if (response.status == 2) {
                        Swal.fire("Error", `${response.error.error}` || "Failed to update status", "error");
                        return false;
                    } else {
                        Swal.fire("Success", `${data.title} package deleted successfully`, "success")
                        return true
                    }
                } catch (error: any) {
                    Swal.fire("Error", error.message || "Failed to delete package", "error")
                    return false
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        })

        if (confirmed.isConfirmed) {
            refetch() // Refresh data after deletion
        }
    }

    // Define table columns
    const columns: ColumnDef<Package>[] = [
        {
            accessorKey: "id",
            header: t("package.id"),
            cell: ({ row }) => <div>{row.index + 1 + limit * (currentPage - 1)}</div>,
        },
        {
            accessorKey: "title",
            header: t("package.title"),
        },
        {
            accessorKey: "amount",
            header: t("package.amount"),
            cell: ({ row }) => `$${Number(row.original.amount).toFixed(2)}`,
        },
        {
            accessorKey: "guardLimit",
            header: t("package.guardLimit"),
        },
        {
            accessorKey: "siteLimit",
            header: t("package.siteLimit"),
        },
        
        {
            id: "actions",
            header: t("package.actions"),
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
                                    <p>{t("package.edit")}</p>
                                </TooltipContent>
                            </Tooltip>

                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button size="icon-sm" variant="lightPrimary" onClick={() => handleDelete(row.original)}>
                                        <Trash2 size={20} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>{t("package.delete")}</p>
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
                // title={t("package.company_list")}
                columns={columns}
                data={packageData || []}
                searchKey="title"
                searchPlaceholder="Search"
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
                //     <Select
                //         value={statusFilter}
                //         onValueChange={(value) => {
                //             setStatusFilter(value);
                //         }}
                //     >
                //         <SelectTrigger className="input-class text-muted w-[150px]">
                //             <SelectValue placeholder="Select Status" />
                //         </SelectTrigger>
                //         <SelectContent>
                //             <SelectGroup>
                //                 <SelectItem value="all">All</SelectItem>
                //                 <SelectItem value="active">Active</SelectItem>
                //                 <SelectItem value="inactive">Inactive</SelectItem>
                //             </SelectGroup>
                //         </SelectContent>
                //     </Select>
                // }
                headerActions={
                    <Button type="button" onClick={() => setPackageModal(true)}>
                        <Plus className="mr-2 h-4 w-4" />
                        {t("package.add_package")}
                    </Button>
                }
            />

            {packageModal && (
                <PackageModal
                    open={packageModal}
                    close={handleModalClose}
                    editDeviceData={editDeviceData}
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
    )
}

export default PackageList