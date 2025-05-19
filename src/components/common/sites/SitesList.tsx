"use client"
import { Button } from "@/components/ui/button"
import { Edit, Plus, Trash2 } from "lucide-react"
import { useMemo, useState } from "react"
import { useMutation, useQuery } from "react-query"
import { sitesList, deleteCompanyApi, updateSiteStatus, deleteSite } from "@/actions/authAction"
import Loading from "../loader"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { TooltipProvider } from "@/components/ui/tooltip"
// import { siteList } from "@/modals/SiteModal"
import Swal from "sweetalert2"
import Image from "next/image"
import ImagePreviewModal from "../ImagePreviewModal"
import type { ColumnDef } from "@tanstack/react-table"
import { DataTable } from "../tables/DataTable"
import { Badge } from "@/components/ui/badge"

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

    const [siteModal, setSiteModal] = useState(false)
    const [editData, setEditData] = useState<Sites | null>(null)
    const [imagePreviewModal, setImagePreviewModal] = useState(false)
    const [imagePreviewLink, setImagePreviewLink] = useState<string>("")

    // Create query key for react-query
    const queryKey = useMemo(
        () => ["SiteList", currentPage, limit, searchText],
        [currentPage, limit, searchText]
    )

    // Fetch data using react-query
    const {
        data: siteData,
        isFetching,
        refetch,
    } = useQuery(
        queryKey,
        async () => {
            const response = await sitesList({
                search: searchText,
                page: currentPage,
                limit: limit,
            })
            console.log(response, "pooja");

            setTotal(response.meta.total)
            return response.data
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    )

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
    const handleEditData = (data: Sites) => {
        setEditData(data)
        setSiteModal(true)
    }

    // Handle modal close
    const handleModalClose = () => {
        setSiteModal(false)
        setEditData(null)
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
            text: `Are you sure, you want to ${data.isActive === 1 ? "Inactive" : "Active"
                } ${data.name} ?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "Yes",
        });

        if (confirmed.isConfirmed) {
            try {
                await updateSiteStatusApi(data);
                Swal.fire(
                    "Success",
                    `${data.name} ${data.isActive === 1 ? "inactive" : "active"
                    } successfully`,
                    "success"
                );
            } catch (error: any) {
                Swal.fire("Error", error.message || "Failed to update status", "error");
            }
        }
    };
    const { mutateAsync: updateSiteStatusApi } = useMutation(
        async (data: any) => {
            return await updateSiteStatus(data?._id);
        },
        {
            onSuccess: (res: any) => {
                refetch();
            },
            onError: (error: any) => { },
        }
    );
    // const handleChangeStatus = async (data: any) => {
    //     const confirmed = await Swal.fire({
    //         title: "Are you sure?",
    //         text: `Are you sure you want to ${data.isActive === 1 ? "deactivate" : "activate"} "${data.name}"?`,
    //         icon: "warning",
    //         showCancelButton: true,
    //         confirmButtonColor: "#3085d6",
    //         cancelButtonColor: "#d33",
    //         confirmButtonText: "Yes",
    //         cancelButtonText: "Cancel",
    //         showLoaderOnConfirm: true,
    //         preConfirm: async () => {
    //             try {
    //                 await updateSiteStatusApi(data);
    //                 Swal.fire(
    //                     "Success",
    //                     `${data.name} ${data.isActive === 1 ? "deactivated" : "activated"} successfully`,
    //                     "success"
    //                 );
    //                 return true;
    //             } catch (error: any) {
    //                 Swal.fire("Error", error.message || "Failed to update status", "error");
    //                 return false;
    //             }
    //         },
    //         allowOutsideClick: () => !Swal.isLoading(),
    //     });

    //     if (confirmed.isConfirmed) {
    //         refetch();
    //     }
    // };


    // Handle delete company
    const handleDelete = async (data: Sites) => {
        const confirmed = await Swal.fire({
            title: "Are you sure?",
            text: `Do you want to delete "${data.name}" site?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "Yes",
            cancelButtonText: "Cancel",
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    await deleteSite(data._id)
                    Swal.fire("Success", `${data.name} site deleted successfully`, "success")
                    return true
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
            accessorKey: "profileImage",
            header: t("general_module.profile_image"),
            cell: ({ row }) => (
                <div>
                    <Image
                        src={
                            row.original.profileImage
                                ? `${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${row.original.profileImage}`
                                : "/assets/images/user-dummy.jpg"
                        }
                        width={200}
                        height={200}
                        className="size-11 object-contain rounded-full cursor-pointer"
                        alt=""
                        onClick={() =>
                            handleClickImage(
                                row.original.profileImage
                                    ? `${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${row.original.profileImage}`
                                    : "/assets/images/user-dummy.jpg",
                            )
                        }
                    />
                </div>
            ),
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
                const isActive = data?.isActive === 1;
                return (
                    <button onClick={() => handleChangeStatus(data)} className="btn btn-link">
                        <Badge variant={isActive ? "lightSuccess" : "lightDanger"}>
                            {isActive ? "Active" : "Inactive"}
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
                searchKey="name, email"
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
                headerActions={
                    <Button type="button" onClick={() => setSiteModal(true)}>
                        <Plus className="mr-2 h-4 w-4" />
                        {t("site.add_site")}
                    </Button>
                }
            />

            {/* {siteModal && (
                <siteList
                    open={siteModal}
                    close={handleModalClose}
                    editData={editData}
                />
            )} */}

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

export default SitesList