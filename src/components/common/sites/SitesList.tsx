"use client"
import { Button } from "@/components/ui/button"
import { Edit, Plus, Trash2 } from "lucide-react"
import { useMemo, useState } from "react"
import { useQuery } from "react-query"
import { sitesList, updateSiteStatus, deleteSite } from "@/actions/siteAction"
import Loading from "../loader"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { TooltipProvider } from "@/components/ui/tooltip"
import Swal from "sweetalert2"
import Image from "next/image"
import ImagePreviewModal from "../ImagePreviewModal"
import type { ColumnDef } from "@tanstack/react-table"
import { DataTable } from "../tables/DataTable"
import { Badge } from "@/components/ui/badge"
import { useRouter } from "next/navigation"
import { handleApiError } from "@/lib/validation"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";

type Sites = {
    _id: string
    profileImage?: string
    name: string
    email: string
}

const SitesList = ({ t }: { t: (key: string) => string }) => {
    const [searchText, setSearchText] = useState("")
    const [currentPage, setCurrentPage] = useState(1)
    const [limit, setLimit] = useState(10)
    const [total, setTotal] = useState(0)
    const [imagePreviewModal, setImagePreviewModal] = useState(false)
    const [imagePreviewLink, setImagePreviewLink] = useState<string>("")
    const [filterOption, setFilterOption] = useState("");
    const router = useRouter();

    const { data: siteData, isFetching, refetch } = useQuery(
        useMemo(() => ["SiteList", currentPage, limit, searchText, filterOption], [currentPage, limit, searchText, filterOption]),
        async () => {
            const response = await sitesList({
                search: searchText,
                page: currentPage,
                limit: limit,
                isActive: filterOption,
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

    // Handle edit site
    const handleEditData = (data: any) => {
        router.push(`edit?id=${data?._id}`);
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
        // {
        //     accessorKey: "profileImage",
        //     header: t("general_module.profile_image"),
        //     cell: ({ row }) => (
        //         <div>
        //             <Image
        //                 src={
        //                     row.original.profileImage
        //                         ? `${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${row.original.profileImage}`
        //                         : "/assets/images/user-dummy.jpg"
        //                 }
        //                 width={200}
        //                 height={200}
        //                 className="size-11 object-contain rounded-full cursor-pointer"
        //                 alt=""
        //                 onClick={() =>
        //                     handleClickImage(
        //                         row.original.profileImage
        //                             ? `${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${row.original.profileImage}`
        //                             : "/assets/images/user-dummy.jpg",
        //                     )
        //                 }
        //             />
        //         </div>
        //     ),
        // },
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
                // title={t("site.site_list")}
                columns={columns}
                data={siteData || []}
                searchKey="name, email, mobile"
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
                        {t("site.add_site")}
                    </Button>
                }
            />

            {/* {imagePreviewModal && (
                <ImagePreviewModal
                    modalOpen={imagePreviewModal}
                    modelClose={handleImageModalClose}
                    imagePreview={imagePreviewLink}
                />
            )} */}
        </>
    )
}

export default SitesList