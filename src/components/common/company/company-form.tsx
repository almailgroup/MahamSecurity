"use client";
import { Button } from "@/components/ui/button";
import { Edit, Globe, List, Plus, Trash2, KeyRound } from "lucide-react";
import { useMemo, useState, useCallback } from "react";
import { useQuery, useQueryClient } from "react-query";
import {
    getCompany,
    deleteCompanyApi,
    updateCompanyStatusApi,
    UpdateCompanyStatusPayload,
    DeleteCompanyPayload,
} from "@/actions/authAction";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import CompanyModal from "@/modals/CompanyModal";
import ChangePasswordModal from "../guard/ChangePasswordModal";
import Swal from "sweetalert2";
import Image from "next/image";
import ImagePreviewModal from "../ImagePreviewModal";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { handleApiError } from "@/lib/validation";
import { useRouter } from "next/navigation";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { buildS3ThumbnailKey, s3PublicUrl } from "@/helpers/s3ThumbnailHelper";

type Company = {
    _id: string;
    profileImage?: string;
    name: string;
    cmpName?: string;
    email: string;
    isActive?: number;
};

const DUMMY_AVATAR = "/assets/images/user-dummy.jpg";

/** List cell: S3 thumbnail derived from original key. */
const companyListThumbnailSrc = (company: Company) => {
    if (!company.profileImage) return DUMMY_AVATAR;
    const thumbKey = buildS3ThumbnailKey(company.profileImage);
    return s3PublicUrl(thumbKey) || s3PublicUrl(company.profileImage) || DUMMY_AVATAR;
};

/** Preview modal: original uploaded image. */
const companyOriginalImageSrc = (company: Company) => {
    if (!company.profileImage) return DUMMY_AVATAR;
    return s3PublicUrl(company.profileImage) || DUMMY_AVATAR;
};

const CompanyList = ({ t, webUser, lng }: { t: (key: string) => string; webUser: string; lng: string }) => {
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [statusFilter, setStatusFilter] = useState<string>("");
    const [companyModal, setCompanyModal] = useState(false);
    const [editDeviceData, setEditDeviceData] = useState<Company | null>(null);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string>("");
    const [changePasswordModal, setChangePasswordModal] = useState(false);
    const [selectedCompany, setSelectedCompany] = useState<{ id: string; name: string } | null>(null);
    const router = useRouter();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const queryClient = useQueryClient();

    // Create query key for react-query
    const {
        data: companyData,
        isLoading: isListLoading,
        refetch,
    } = useQuery(
        useMemo(
            () => ["companyList", currentPage, limit, searchText, statusFilter],
            [currentPage, limit, searchText, statusFilter]
        ),
        async () => {
            let isActive;
            if (statusFilter === "active") isActive = 1;
            else if (statusFilter === "inactive") isActive = 2;

            const params: any = {
                search: searchText,
                page: currentPage,
                limit: limit,
                ...(isActive !== undefined && { isActive }),
            };

            const response = await getCompany(params);
            if (response?.status == 2) {
                handleApiError(response);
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

    console.log(companyData);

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

    // Handle edit company
    const handleEditData = (data: Company) => {
        setEditDeviceData(data);
        setCompanyModal(true);
    };

    const handleGuardData = (data: Company) => {
        const id = data._id;
        const queryString = id ? `?id=${id}` : "";
        router.push(`guard/list${queryString}`);
    };

    const handleSiteData = (data: Company) => {
        const id = data._id;
        const queryString = id ? `?id=${id}` : "";
        router.push(`site/list${queryString}`);
    };

    // Handle modal close
    const handleModalClose = () => {
        setCompanyModal(false);
        setEditDeviceData(null);
        // refetch() // Refresh data after modal closes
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

    // Handle change password
    const handleChangePassword = (company: Company) => {
        setSelectedCompany({ id: company._id, name: company.name });
        setChangePasswordModal(true);
    };

    // Handle refresh user data
    const handleRefreshUserData = useCallback(() => {
        refetch();
    }, [queryClient]);

    const handleChangePasswordModalClose = () => {
        setSelectedCompany(null);
        setChangePasswordModal(false);
    };

    const handleChangeStatus = async (data: UpdateCompanyStatusPayload) => {
        const confirmed = await Swal.fire({
            title: t("company_module.statusConfirmTitle"),
            text: `${t("company_module.statusConfirmText")} ${data.isActive === 1 ? t("common.inactive") : t("common.active")
                } ${data?.name} ?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const newStatus = data.isActive === 1 ? 2 : 1;
                    const response = await updateCompanyStatusApi(data);

                    if (response.status === 2) {
                        Swal.fire(t("common.error"), `${response.error.error}` || t("common.failedToUpdate"), "error");
                    }

                    return newStatus; // Return something to resolve preConfirm
                } catch (error: any) {
                    Swal.fire(t("common.error"), error.message || t("common.failedToUpdate"), "error");
                    throw error;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            const newStatus = data.isActive === 1 ? 2 : 1;
            Swal.fire(
                "Success",
                `${data?.name} ${newStatus === 1 ? "has been activated" : "has been deactivated"} successfully.`,
                "success"
            );
            refetch();
        }
    };

    // Handle delete company
    const handleDelete = async (data: DeleteCompanyPayload) => {
        const confirmed = await Swal.fire({
            title: t("company_module.deleteConfirmTitle"),
            text: t("company_module.deleteConfirmText"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deleteCompanyApi(data);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), `${response.error.error}` || t("common.failedToDelete"), "error");
                        return false;
                    } else {
                        // Swal.fire("Success", `${data.name} company deleted successfully`, "success")
                        Swal.fire(t("common.success"), t("company_module.deleteSuccess"), "success");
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
            refetch(); // Refresh data after deletion
        }
    };

    // Define table columns
    const columns: ColumnDef<Company>[] = [
        {
            accessorKey: "id",
            header: t("company_module.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        {
            accessorKey: "profileImage",
            header: t("company_module.profile_image"),
            cell: ({ row }) => (
                <div>
                    <Image
                        src={companyListThumbnailSrc(row.original)}
                        width={200}
                        height={200}
                        className="size-11 object-contain rounded-full cursor-pointer"
                        alt=""
                        onClick={() => handleClickImage(companyOriginalImageSrc(row.original))}
                    />
                </div>
            ),
        },
        {
            accessorKey: "name",
            header: t("company_module.name"),
            cell: ({ row }) => (
                <TableTruncatedCell value={row.original.name} />
            ),
        },
        {
            accessorKey: "cmpName",
            header: t("company_module.company_name"),
            cell: ({ row }) => (
                <TableTruncatedCell value={row.original.cmpName} fallback="--" />
            ),
        },
        {
            accessorKey: "email",
            header: t("company_module.company_email"),
            cell: ({ row }) => (
                <TableTruncatedCell value={row.original.email} className="normal-case" />
            ),
        },
        {
            accessorKey: "isActive",
            header: t("company_module.status"),
            cell: ({ row }) => {
                const data: any = row.original;

                const canUpdateStatus =
                    [UserType.ADMIN].includes(adminData.userType) ||
                    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("company_update"));

                return canUpdateStatus ? (
                    <button onClick={() => handleChangeStatus(data)} className="btn btn-link">
                        <Badge variant={data?.isActive === 1 ? "lightSuccess" : "lightDanger"}>
                            {data?.isActive === 1 ? t("common.actived") : t("common.inactived")}
                        </Badge>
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
        isSubAdmin &&
        (permissions.includes("company_update") ||
            permissions.includes("company_delete") ||
            permissions.includes("company_guard_list") ||
            permissions.includes("company_site_list"));
    
    // Always show actions column for admin or any sub-admin
    {
        (isAdmin || isSubAdmin) &&
            columns.push({
                id: "actions",
                header: t("company_module.actions"),
                cell: ({ row }) => {
                    return (
                        <TooltipProvider>
                            <div className="flex items-center gap-2">
                                {([UserType.ADMIN].includes(adminData.userType) ||
                                    ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                        permissions.includes("company_update"))) && (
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
                                                <p>{t("company_module.edit")}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    )}

                                {([UserType.ADMIN].includes(adminData.userType) ||
                                    ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                        permissions.includes("company_delete"))) && (
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon-sm"
                                                    variant="lightPrimary"
                                                    onClick={() => handleDelete(row.original)}
                                                >
                                                    <Trash2 size={20} />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                <p>{t("company_module.delete")}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    )}
                                {([UserType.ADMIN].includes(adminData.userType) ||
                                    ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                        permissions.includes("company_guard_list"))) && (
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon-sm"
                                                    variant="lightPrimary"
                                                    onClick={() => handleGuardData(row.original)}
                                                >
                                                    <List size={20} />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                <p>{t("company_module.guard_list")}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    )}

                                {([UserType.ADMIN].includes(adminData.userType) ||
                                    ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                        permissions.includes("company_site_list"))) && (
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon-sm"
                                                    variant="lightPrimary"
                                                    onClick={() => handleSiteData(row.original)}
                                                >
                                                    <Globe size={20} />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                <p>{t("company_module.site_list")}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    )}

                                {/* Change Password button - show for ADMIN and SUB_ADMIN with permission */}
                                {([UserType.ADMIN].includes(adminData.userType) ||
                                    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("company_changes_password"))) && (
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
                                                <p>{t("guard_module.change_password")}</p>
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
                tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
                // title={t("company_module.company_list")}
                columns={columns}
                data={companyData || []}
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
                isLoading={isListLoading}
                loadingComponent={<Loading />}
                headerFilters={
                    <Select
                        value={statusFilter}
                        onValueChange={(value) => {
                            setStatusFilter(value);
                        }}
                    >
                        <SelectTrigger className="input-class text-muted w-[150px]">
                            <SelectValue placeholder={t("common.select_status")} />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                {/* <SelectItem value="all">All</SelectItem> */}
                                <SelectItem value="all">{t("common.all")}</SelectItem>
                                <SelectItem value="active">{t("common.actived")}</SelectItem>
                                <SelectItem value="inactive">{t("common.inactived")}</SelectItem>
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                }
                headerActions={
                    ([UserType.ADMIN].includes(adminData.userType) ||
                        ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("company_add"))) && (
                        <Button
                            type="button"
                            onClick={() => {
                                setEditDeviceData(null);
                                setCompanyModal(true);
                            }}
                        >
                            <Plus className="mr-2 h-4 w-4" />
                            {t("company_module.add_company")}
                        </Button>
                    )
                }
            />

            {companyModal && (
                <CompanyModal open={companyModal} close={handleModalClose} editDeviceData={editDeviceData} t={t} />
            )}

            {imagePreviewModal && (
                <ImagePreviewModal
                    modalOpen={imagePreviewModal}
                    modelClose={handleImageModalClose}
                    imagePreview={imagePreviewLink}
                />
            )}

            {changePasswordModal && selectedCompany && (
                <ChangePasswordModal
                    isOpen={changePasswordModal}
                    onClose={handleChangePasswordModalClose}
                    userId={selectedCompany.id}
                    userName={selectedCompany.name}
                    userType="guard"
                    userGoogle2faStatus={adminData?.google2faStatus || 2}
                    onRefreshUserData={handleRefreshUserData}
                    t={t}
                />
            )}
        </>
    );
};

export default CompanyList;
