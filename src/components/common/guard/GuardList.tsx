"use client"
import { Button } from "@/components/ui/button"
import { Edit, Plus, EyeIcon, Trash2, ArrowLeft } from "lucide-react"
import { useMemo, useState } from "react"
import { useQuery } from "react-query"
import { getGuardList, deleteGuardApi, updateGuardStatusApi } from "@/actions/authAction"
import Loading from "../loader"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { TooltipProvider } from "@/components/ui/tooltip"
import Swal from "sweetalert2"
import ImagePreviewModal from "../ImagePreviewModal"
import type { ColumnDef } from "@tanstack/react-table"
import { DataTable } from "../tables/DataTable"
import { Badge } from "@/components/ui/badge"
import moment from "moment"
import { useRouter, useSearchParams } from "next/navigation"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { handleApiError } from "@/lib/validation"
import { UserType } from "@/actions/clientCommon"
import { useAuthStore } from "@/hooks/useAuthStore"
import permissionProvider from "@/context/PermissionProvider"



type Guard = {
    _id: string
    profileImage?: string
    name: string
    email: string
    isActive: boolean
    joinDate: string
    guardType: string
}

const GuardList = ({ t }: { t: (key: string) => string }) => {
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
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const companyId: any = searchParams.get("id");
    const { permissions } = permissionProvider();

    const [statusFilter, setStatusFilter] = useState("");


    // Create query key for react-query
    const {
        data: guardData,
        isFetching,
        refetch,
    } = useQuery(
        useMemo(
            () => ["guardList", currentPage, limit, searchText, statusFilter, companyId],
            [currentPage, limit, searchText, statusFilter, companyId]
        ),
        async () => {

            let isActive;
            if (statusFilter === "active") isActive = 1;
            else if (statusFilter === "inactive") isActive = 2;

            const params = {
                companyId: companyId,
                search: searchText,
                page: currentPage,
                limit,
                isActive: statusFilter,
            };
            const response = await getGuardList(params);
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

    const handleChangeStatus = async (data: any) => {
        const confirmed = await Swal.fire({
            title: t("guard_module.statusConfirmTitle"),
            text: `${t("guard_module.statusConfirmText")} ${data.isActive === 1 ? t("common.inactive") : t("common.active")} ${data?.name} ?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await updateGuardStatusApi(data._id);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), `${response.error.error}` || t("common.failedToUpdate"), "error");
                    } else {
                        Swal.fire(
                            "Success",
                            `${data.name} ${data.isActive == 1 ? "inactive" : "active"
                            } successfully`,
                            "success"
                        );
                        refetch();
                    }
                } catch (error: any) {
                    Swal.fire(t("common.error"), error.message || t("common.failedToUpdate"), "error");
                    return false
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });
    };

    // Handle delete company
    const handleDelete = async (data: Guard) => {
        const confirmed = await Swal.fire({
            title: t("guard_module.deleteConfirmTitle"),
            text: t("guard_module.deleteConfirmText"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deleteGuardApi(data._id)
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), `${response.error.error}` || t("common.failedToDelete"), "error");
                        return false;
                    } else {
                        Swal.fire("Success", `${data.name} guard deleted successfully`, "success")
                        return true
                    }
                } catch (error: any) {
                    Swal.fire(t("common.error"), error.message || t("common.failedToDelete"), "error")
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
    const baseColumns: ColumnDef<Guard>[] = [
        {
            accessorKey: "id",
            header: t("guard_module.id"),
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
            accessorKey: "name",
            header: t("guard_module.name"),
        },
        {
            accessorKey: "email",
            header: t("guard_module.email"),
        },
        {
            accessorKey: "guardType.title",
            header: t("guard_module.guard_type"),
        },
        {
            accessorKey: "guard.joinDate",
            header: t("guard_module.join_date"),
            cell: ({ getValue }) => {
                const value = getValue();
                return value ? moment(value).format("DD-MM-YYYY") : "-";
            },
        },
        {
            accessorKey: "isActive",
            header: t("guard_module.status"),
            cell: ({ row }) => {
                const data: any = row.original;
                // const searchParams = useSearchParams();
                // const companyId = searchParams.get("id");

                const canUpdateStatus =
                    [UserType.COMPANY].includes(adminData.userType) ||
                    ([UserType.SUPERVISOR].includes(adminData.userType) &&
                        permissions.includes("guard_update"));

                // Create the badge element that's used in both cases
                const badgeElement = (
                    <Badge variant={data?.isActive === 1 ? "lightSuccess" : "lightDanger"}>
                        {data?.isActive === 1 ? t("common.actived") : t("common.inactived")}
                    </Badge>
                );

                // If user type is SITES, return just the badge
                if (adminData?.userType === UserType.SITES) {
                    return badgeElement;
                }

                // If companyId exists, return disabled button
                if (companyId) {
                    return (
                        <button className="btn btn-link opacity-60 cursor-not-allowed">
                            {badgeElement}
                        </button>
                    );
                }

                return canUpdateStatus ? (
                    <button onClick={() => handleChangeStatus(data)} className="btn btn-link">
                        {badgeElement}
                    </button>
                ) : (
                    <Badge variant={data?.isActive === 1 ? "lightSuccess" : "lightDanger"}>
                        {data?.isActive === 1 ? t("common.actived") : t("common.inactived")}
                    </Badge>
                );
            },
        },

    ]

    // Actions column
    const actionsColumn: ColumnDef<Guard> = {
        id: "actions",
        header: t("company_module.actions"),
        cell: ({ row }) => {
            return (
                <TooltipProvider>
                    <div className="flex items-center gap-2">
                        {(
                            [UserType.ADMIN].includes(adminData.userType) ||
                            ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("company_guard_view")) ||
                            [UserType.COMPANY].includes(adminData.userType) ||
                            ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("guard_view")) ||
                            adminData.userType === UserType.SITES
                        ) && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightSecondary"
                                            onClick={() => handleViewData(row.original)}
                                        >
                                            <EyeIcon size={20} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("guard_module.view")}</p>
                                    </TooltipContent>
                                </Tooltip>
                            )}

                        {adminData?.userType !== UserType.SITES && (
                            <>
                                {!companyId && (
                                    <>
                                        {([UserType.COMPANY].includes(adminData.userType) ||
                                            ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("guard_update"))) && (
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
                                                        <p>{t("guard_module.edit")}</p>
                                                    </TooltipContent>
                                                </Tooltip>
                                            )}

                                        {([UserType.COMPANY].includes(adminData.userType) ||
                                            ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("guard_delete"))) && (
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
                                                        <p>{t("guard_module.delete")}</p>
                                                    </TooltipContent>
                                                </Tooltip>
                                            )}
                                    </>
                                )}
                            </>
                        )}
                    </div>
                </TooltipProvider>
            )
        },
    };

    // Combine columns conditionally
    // Check if user has any action permissions
    const hasActionPermissions = useMemo(() => {
        if (adminData.userType === UserType.SITES) {
            return true;
        }

        const isAdmin = [UserType.ADMIN].includes(adminData.userType);
        const isSubAdminWithPermissions =
            [UserType.SUB_ADMIN].includes(adminData.userType) &&
            (permissions.includes("company_guard_view"));

        const isCompany = [UserType.COMPANY].includes(adminData.userType);
        const isSupervisorWithPermissions = [UserType.SUPERVISOR].includes(adminData.userType) && (
            permissions.includes("guard_view") ||
            permissions.includes("guard_update") ||
            permissions.includes("guard_delete")
        );
        return isAdmin || isSubAdminWithPermissions || isCompany || isSupervisorWithPermissions;
    }, [adminData.userType, permissions]);
    const columns = useMemo(() => {
        return hasActionPermissions ? [...baseColumns, actionsColumn] : baseColumns;
    }, [hasActionPermissions, baseColumns, actionsColumn]);

    return (
        <>
            <DataTable
                // title={t("guard_module.guard_list")}
                columns={columns}
                data={guardData || []}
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
                                <SelectItem value=" ">{t("common.all")}</SelectItem>
                                <SelectItem value="active">{t("common.actived")}</SelectItem>
                                <SelectItem value="inactive">{t("common.inactived")}</SelectItem>
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                }
                headerActions={
                    ![UserType.COMPANY, UserType.SUPERVISOR].includes(adminData?.userType) ? (
                        <Button className={"ps-2"} size={"sm"} onClick={() => router.back()}>
                            <ArrowLeft className="me-1" /> {t("general_module.back")}
                        </Button>
                    ) : (
                        ([UserType.COMPANY].includes(adminData.userType) ||
                            ([UserType.SUPERVISOR].includes(adminData.userType) &&
                                permissions.includes("guard_add"))) && (
                            <Button type="button" onClick={() => router.push("add")}>
                                <Plus className="mr-2 h-4 w-4" />
                                {t("guard_module.add_guard")}
                            </Button>
                        )
                    )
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

export default GuardList