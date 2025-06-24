"use client"
import { Button } from "@/components/ui/button"
import { Edit, Plus, EyeIcon, Trash2 } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { useQuery } from "react-query"
import { getPayrollList } from "@/actions/payrollAction"
import Loading from "../loader"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { TooltipProvider } from "@/components/ui/tooltip"
import CompanyModal from "@/models/CompanyModal"
import Swal from "sweetalert2"
import Image from "next/image"
import ImagePreviewModal from "../ImagePreviewModal"
import type { ColumnDef } from "@tanstack/react-table"
import { DataTable } from "../tables/DataTable"
import { Badge } from "@/components/ui/badge"
import moment from "moment"
import { useRouter } from "next/navigation"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { handleApiError } from "@/lib/validation"
import PaySlipIcon from "@/components/icons/PaySlipIcon"
import PayslipPage from "./PaySlipPage"



type Guard = {
    _id: string
    profileImage?: string
    name: string
    email: string
    isActive: boolean
    joinDate: string
    guardType: string
    guard: string
}

const PayRollList = ({ t }: { t: (key: string) => string }) => {
    const [searchText, setSearchText] = useState("")
    const [currentPage, setCurrentPage] = useState(1)
    const [limit, setLimit] = useState(10)
    const [total, setTotal] = useState(0)

    const [companyModal, setCompanyModal] = useState(false)
    const [editDeviceData, setEditDeviceData] = useState<Guard | null>(null)
    const [imagePreviewModal, setImagePreviewModal] = useState(false)
    const [imagePreviewLink, setImagePreviewLink] = useState<string>("")
    const router = useRouter();
    const [editData, setEditData] = useState<Guard | null>(null);
    const [viewData, setViewData] = useState<Guard | null>(null);
    const [paySlipData, setPaySlipData] = useState<Guard | null>(null);

    const [statusFilter, setStatusFilter] = useState("");


    // Create query key for react-query
    const {
        data: payrollData,
        isFetching,
        refetch,
    } = useQuery(
        useMemo(
            () => ["payrollList", currentPage, limit, searchText],
            [currentPage, limit, searchText]
        ),
        async () => {

            const params = {
                search: searchText,
                page: currentPage,
                limit,
            };
            const response = await getPayrollList(params);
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

    // Handle edit Guard
    const handleEditData = (data: Guard) => {
        setEditData(data)
        router.push(`edit?id=${data?._id}`);
    }

    // Handle pay slip
    const handlePaySlip = (data: Guard) => {
        setPaySlipData(data)
        router.push(`payslip?id=${data?.guard}`);
    }

    // Handle edit Guard
    const handleViewData = (data: Guard) => {
        setViewData(data)
        router.push(`view?id=${data?._id}`);
    }

    // Handle modal close
    const handleModalClose = () => {
        setCompanyModal(false)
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

    // const handleChangeStatus = async (data: any) => {
    //     const confirmed = await Swal.fire({
    //         title: "Are you sure?",
    //         text: `Are you sure, you want to ${data.isActive === 1 ? "Inactive" : "Active"
    //             } ${data.name} ?`,
    //         icon: "warning",
    //         showCancelButton: true,
    //         confirmButtonColor: "#3085d6",
    //         cancelButtonColor: "#d33",
    //         confirmButtonText: "Yes",
    //         cancelButtonText: "Cancel",
    //         showLoaderOnConfirm: true,
    //         preConfirm: async () => {
    //             try {
    //                 const response = await updateGuardStatusApi(data._id);
    //                 if (response.status == 2) {
    //                     Swal.fire("Error", `${response.error.error}` || "Failed to update status", "error");
    //                 } else {
    //                     Swal.fire(
    //                         "Success",
    //                         `${data.name} ${data.isActive == 1 ? "inactive" : "active"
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

    // Handle delete company
    // const handleDelete = async (data: Guard) => {
    //     const confirmed = await Swal.fire({
    //         title: "Are you sure?",
    //         text: `Do you want to delete "${data.name}" guard?`,
    //         icon: "warning",
    //         showCancelButton: true,
    //         confirmButtonColor: "#3085d6",
    //         cancelButtonColor: "#d33",
    //         confirmButtonText: "Yes",
    //         cancelButtonText: "Cancel",
    //         showLoaderOnConfirm: true,
    //         preConfirm: async () => {
    //             try {
    //                 const response = await deleteGuardApi(data._id)
    //                 if (response.status == 2) {
    //                     Swal.fire("Error", `${response.error.error}` || "Failed to update status", "error");
    //                     return false;
    //                 } else {
    //                     Swal.fire("Success", `${data.name} guard deleted successfully`, "success")
    //                     return true
    //                 }
    //             } catch (error: any) {
    //                 Swal.fire("Error", error.message || "Failed to delete guard", "error")
    //                 return false
    //             }
    //         },
    //         allowOutsideClick: () => !Swal.isLoading(),
    //     })

    //     if (confirmed.isConfirmed) {
    //         refetch() // Refresh data after deletion
    //     }
    // }

    // Define table columns
    const columns: ColumnDef<Guard>[] = [
        {
            accessorKey: "id",
            header: t("payroll.id"),
            cell: ({ row }) => <div>{row.index + 1 + limit * (currentPage - 1)}</div>,
        },
        // {
        //     accessorKey: "profileImage",
        //     header: t("guard_module.profile_image"),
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
            accessorKey: "guardDetails.name",
            header: t("payroll.name"),
        },
        {
            accessorKey: "guardDetails.email",
            header: t("payroll.email"),
        },
        {
            accessorKey: "basicWage",
            header: t("payroll.basicwage"),
            cell: ({ getValue }) => `$${getValue()}`,
        },
        {
            accessorKey: "grossWage",
            header: t("payroll.grosswage"),
            cell: ({ getValue }) => `$${getValue()}`,
        },
        {
            accessorKey: "netWage",
            header: t("payroll.netwage"),
            cell: ({ getValue }) => `$${getValue()}`,
        },

        {
            accessorKey: "hourlyWage",
            header: t("payroll.hourlywage"),
            cell: ({ getValue }) => `$${getValue()}`,
        },

        {
            id: "actions",
            header: t("payroll.actions"),
            cell: ({ row }) => {
                return (
                    <TooltipProvider>
                        <div className="flex items-center gap-2">
                            {/* <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button size="icon-sm" variant="lightSecondary" onClick={() => handleViewData(row.original)}>
                                        <EyeIcon size={20} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>{t("guard_module.view")}</p>
                                </TooltipContent>
                            </Tooltip> */}
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button size="icon-sm" variant="lightPrimary" onClick={() => handleEditData(row.original)}>
                                        <Edit size={20} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>{t("guard_module.edit")}</p>
                                </TooltipContent>
                            </Tooltip>

                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button size="icon-sm" variant="default" onClick={() => handlePaySlip(row.original)}>
                                        <PaySlipIcon className={'size-5'} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>PaySlip</p>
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
                // title={t("guard_module.guard_list")}
                columns={columns}
                data={payrollData || []}
                searchKey="name, email"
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
                //     <Select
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
                    <div className="flex items-center gap-3">
                        <Button type="button" onClick={() => router.push("add")}>
                            {/* <Plus className="mr-2 h-4 w-4" /> */}
                            Run Payroll
                        </Button>
                        <Button type="button" onClick={() => router.push("add")}>
                            <Plus className="mr-2 h-4 w-4" />
                            {t("payroll.add_payroll")}
                        </Button>
                    </div>
                }

            />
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

export default PayRollList