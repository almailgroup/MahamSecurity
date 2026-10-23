"use client";
import { Button } from "@/components/ui/button";
import { Edit, Plus, EyeIcon, Trash2, ArrowLeft, KeyRound } from "lucide-react";
import { useMemo, useState, useCallback } from "react";
import { useQuery, useQueryClient } from "react-query";
import { sitesList, updateSiteStatus, deleteSite } from "@/actions/siteAction";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import Swal from "sweetalert2";
import ChangePasswordModal from "../guard/ChangePasswordModal";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { Badge } from "@/components/ui/badge";
import { useRouter, useSearchParams } from "next/navigation";
import { handleApiError } from "@/lib/validation";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { useAppNavigation } from "@/hooks/useAppNavigation";

type Sites = {
    _id: string;
    profileImage?: string;
    name: string;
    email: string;
};

const SitesList = ({ t, lng }: { t: TranslationFunction; lng: string }) => {
    const { navigateTo } = useAppNavigation();
    const queryClient = useQueryClient();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string>("");
    const [changePasswordModal, setChangePasswordModal] = useState(false);
    const [selectedSite, setSelectedSite] = useState<{ id: string; name: string } | null>(null);
    const [filterOption, setFilterOption] = useState("");
    const router = useRouter();
    const [viewData, setViewData] = useState<Sites | null>(null);
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const companyId: any = searchParams.get("id");
    const { permissions } = permissionProvider();

    const {
        data: siteData,
        isLoading: isListLoading,
        refetch,
    } = useQuery(
        useMemo(
            () => ["SiteList", currentPage, limit, searchText, filterOption, companyId],
            [currentPage, limit, searchText, filterOption, companyId]
        ),
        async () => {
            const response = await sitesList({
                companyId: companyId,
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

    // Handle edit site
    const handleEditData = (data: any) => {
        router.push(`edit?id=${data?._id}`);
    };

    const handleViewData = (data: any) => {
        setViewData(data);
        router.push(`view?id=${data?._id}&companyId=${companyId}`);
    };

    // Handle image preview
    const handleClickImage = (imageUrl: string) => {
        setImagePreviewLink(imageUrl);
        setImagePreviewModal(true);
    };

    // Handle image modal close
    const handleImageModalClose = () => {
        setImagePreviewLink("");
        setImagePreviewModal(false);
    };

    // Handle change password modal
    const handleChangePassword = (site: Sites) => {
        setSelectedSite({ id: site._id, name: site.name });
        setChangePasswordModal(true);
    };

    const handleRefreshUserData = useCallback(() => {
        queryClient.invalidateQueries(["adminProfile"]);
    }, [queryClient]);

    const handleChangePasswordModalClose = () => {
        setSelectedSite(null);
        setChangePasswordModal(false);
    };

    const handleChangeStatus = async (data: any) => {
        const action = data.isActive === 1 ? t("common.inactive") : t("common.active");
        const status = data.isActive === 1 ? t("common.inactivated") : t("common.activated");
        const confirmed = await Swal.fire({
            title: t("site.statusConfirmTitle"),
            text: t("site.statusConfirmText", { action }),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await updateSiteStatus(data?._id);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), `${response.error.error}` || t("common.failedToUpdate"), "error");
                        return false;
                    } else {
                        Swal.fire(t("common.success"), t("site.statusSuccess", { status } as any), "success");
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

    // Handle delete
    const handleDelete = async (data: any) => {
        const confirmed = await Swal.fire({
            title: t("site.deleteConfirmTitle"),
            text: t("site.deleteConfirmText"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deleteSite(data?._id);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), `${response.error.error}` || t("common.failedToDelete"), "error");
                        return false;
                    } else {
                        Swal.fire(t("common.success"), t("site.deleteSuccess"), "success");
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
    const columns: ColumnDef<Sites>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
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
            header: t("general_module.name") || "Name",
            cell: ({ row }) => <TableTruncatedCell value={row.original.name} />,
        },
        {
            accessorKey: "email",
            header: t("company_module.email") || "Email",
            cell: ({ row }) => <TableTruncatedCell value={row.original.email} />,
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
                // const searchParams = useSearchParams();
                // const companyId = searchParams.get("id");

                const canUpdateStatus =
                    [UserType.COMPANY].includes(adminData.userType) ||
                    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("site_update"));

                const badgeElement = (
                    <Badge variant={data?.isActive === 1 ? "lightSuccess" : "lightDanger"}>
                        {data?.isActive === 1 ? t("common.actived") : t("common.inactived")}
                    </Badge>
                );

                // If companyId exists, return just the badge without button wrapper
                if (companyId) {
                    return badgeElement;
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
    ];
    const isAdmin = [UserType.ADMIN].includes(adminData.userType);
    const isSubAdmin = [UserType.SUB_ADMIN].includes(adminData.userType);
    const isSubAdminWithPermissions =
        isSubAdmin && permissions.includes("company_site_view");

    const isCompany = [UserType.COMPANY].includes(adminData.userType);
    const isSupervisorWithPermissions =
        [UserType.COMPANY_ROLE].includes(adminData.userType) &&
        (permissions.includes("site_view") || permissions.includes("site_update") || permissions.includes("site_delete"));
    {
        (isAdmin || isSubAdmin || isSubAdminWithPermissions || isCompany || isSupervisorWithPermissions) &&
            columns.push({
                id: "actions",
                header: t("company_module.actions"),
                cell: ({ row }) => {
                    return (
                        <TooltipProvider>
                            <div className="flex items-center gap-2">
                                {([UserType.ADMIN].includes(adminData.userType) ||
                                    ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                        permissions.includes("company_site_view")) ||
                                    [UserType.COMPANY].includes(adminData.userType) ||
                                    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                        permissions.includes("site_view"))) && (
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
                                
                                {/* Change Password button - show for COMPANY and SUPERVISOR with permission */}
                                {([UserType.COMPANY].includes(adminData.userType) ||
                                    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                        permissions.includes("supervisor_site_changes_password"))) && (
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
                                                <p>{t("site.change_password")}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    )}

                                {!companyId && (
                                    <>
                                        {([UserType.COMPANY].includes(adminData.userType) ||
                                            ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                                permissions.includes("site_update"))) && (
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

                                        {([UserType.COMPANY].includes(adminData.userType) ||
                                            ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                                permissions.includes("site_delete"))) && (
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
                                    </>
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
                // title={t("site.site_list")}
                tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
                columns={columns}
                data={siteData || []}
                searchKey="name, email, mobile"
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
                        value={filterOption}
                        onValueChange={(value) => {
                            setFilterOption(value.trim());
                            setCurrentPage(1);
                        }}
                    >
                        <SelectTrigger className="input-class text-muted w-[150px] border border-border bg-white dark:bg-card">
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
                    [UserType.ADMIN, UserType.SUB_ADMIN].includes(adminData?.userType) ? (
                        <Button className={"ps-2"} size={"sm"} onClick={() => navigateTo("company")}>
                            <ArrowLeft className="me-1" /> {t("general_module.back")}
                        </Button>
                    ) : (
                        ([UserType.COMPANY].includes(adminData.userType) ||
                            ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("site_add"))) && (
                            <Button type="button" onClick={() => router.push("add")}>
                                <Plus className="mr-2 h-4 w-4" />
                                {t("site.add_site")}
                            </Button>
                        )
                    )
                }
            />

            {/* {imagePreviewModal && (
                <ImagePreviewModal
                    modalOpen={imagePreviewModal}
                    modelClose={handleImageModalClose}
                    imagePreview={imagePreviewLink}
                />
            )} */}
            {changePasswordModal && selectedSite && (
                <ChangePasswordModal
                    isOpen={changePasswordModal}
                    onClose={handleChangePasswordModalClose}
                    userId={selectedSite.id}
                    userName={selectedSite.name}
                    userType="site"
                    userGoogle2faStatus={adminData?.google2faStatus || 2}
                    onRefreshUserData={handleRefreshUserData}
                    t={t}
                />
            )}
        </>
    );
};

export default SitesList;
