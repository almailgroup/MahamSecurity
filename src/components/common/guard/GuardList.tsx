"use client";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { Edit, Plus, EyeIcon, Trash2, ArrowLeft, KeyRound, Loader, Camera, Bell, UserCheck } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { getGuardList, getGuardTypeList, deleteGuardApi, updateGuardStatusApi, sendManualNotificationApi } from "@/actions/authAction";
import { sendSelfieReminderApi } from "@/actions/selfieReminderAction";
import { getSelfieReminderSetting } from "@/actions/selfieReminderSettingAction";
import { getLeavePoliciesApi } from "@/actions/companyLeavePolicyAction";
import { LeavePolicyApplicableFor } from "@/components/common/company-leave-policy/companyLeavePolicyEnums";
import { sitesList } from "@/actions/siteAction";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import Swal from "sweetalert2";
import ImagePreviewModal from "../ImagePreviewModal";
import ChangePasswordModal from "./ChangePasswordModal";
import AssignPeerVerificationModal from "@/modals/AssignPeerVerificationModal";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { Badge } from "@/components/ui/badge";
import moment from "moment";
import { useRouter, useSearchParams } from "next/navigation";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { handleApiError } from "@/lib/validation";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { toast } from "react-toastify";
import { Checkbox } from "@/components/ui/checkbox";

type Guard = {
    _id: string;
    profileImage?: string;
    name: string;
    email: string;
    mobile?: string;
    isActive: boolean;
    joinDate: string;
    guardType: string;
    isDocumentExpired?: boolean;
    guard?: {
        joinDate?: string;
        guardNumber?: string;
    };
};

const GuardList = ({
    t,
    lng,
}: {
    t: (key: string, options?: Record<string, unknown>) => string;
    lng: string;
}) => {
    const { navigateTo } = useAppNavigation();
    const queryClient = useQueryClient();
    const [searchText, setSearchText] = useState("");
    const [searchInputValue, setSearchInputValue] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string>("");
    const [changePasswordModal, setChangePasswordModal] = useState(false);
    const [isAddBtnLoading, setIsAddBtnLoading] = useState(false);
    const [selectedGuard, setSelectedGuard] = useState<{ id: string; name: string } | null>(null);
    const [peerGuard, setPeerGuard] = useState<{ id: string; name: string } | null>(null);
    const router = useRouter();
    const [editData, setEditData] = useState<Guard | null>(null);
    const [viewData, setViewData] = useState<Guard | null>(null);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const companyId: any = searchParams.get("id");
    const { permissions } = permissionProvider();
    const [isExpire, setIsExpire] = useState(false);
    const [sendingNotificationId, setSendingNotificationId] = useState<string | null>(null);

    const isActiveFromUrl = searchParams?.get("isActive")?.trim();
    const [statusFilter, setStatusFilter] = useState(
        isActiveFromUrl === "1" || isActiveFromUrl === "2" ? isActiveFromUrl : ""
    );
    const [guardTypeFilter, setGuardTypeFilter] = useState("");
    const [siteFilter, setSiteFilter] = useState("");

    const userType = Number(adminData?.userType);
    const isAuthReady = Boolean(adminData && typeof adminData === "object");

    const showSiteFilter =
        userType !== UserType.SITE_MANAGEMENT &&
        (![UserType.ADMIN, UserType.SUB_ADMIN].includes(userType) || !!companyId);
    const showGuardTypeFilter = userType !== UserType.SITE_MANAGEMENT;

    const { data: guardTypeOptions = [] } = useQuery(
        useMemo(
            () => ["guardTypesForGuardListFilter", companyId, userType],
            [companyId, userType]
        ),
        async () => {
            const params: Record<string, string | number | boolean> = {
                page: 1,
                limit: 500,
                // Filter dropdown only — do not require employee_type_list for employee list access
                isPermission: true,
            };
            if (companyId && [UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
                params.companyId = companyId;
            }
            const response = await getGuardTypeList(params);
            if (response?.status === 2) {
                // Avoid redirecting to permission_denied for optional filter data
                return [];
            }
            return (response.data as { _id: string; title: string }[]) ?? [];
        },
        {
            enabled:
                isAuthReady &&
                showGuardTypeFilter &&
                [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType),
            staleTime: 0,
            refetchOnMount: "always",
            refetchOnWindowFocus: true,
        }
    );

    const { data: siteOptions = [], isLoading: isSiteOptionsLoading } = useQuery(
        useMemo(
            () => ["sitesForGuardListFilter", companyId, userType],
            [companyId, userType]
        ),
        async () => {
            const params: Record<string, string | number | boolean> = {
                page: 1,
                limit: 500,
                // Filter dropdown only — do not require site_list for employee list access
                isPermission: true,
            };
            if (companyId && [UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
                params.companyId = companyId;
            }
            const response = await sitesList(params);
            if (response?.status === 2) {
                return [];
            }
            return (response.data as { _id: string; name: string }[]) ?? [];
        },
        {
            enabled:
                isAuthReady &&
                showSiteFilter &&
                [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType),
            staleTime: 60_000,
            refetchOnWindowFocus: false,
        }
    );

    const { data: selfieReminderSettings } = useQuery(
        useMemo(() => ["selfieReminderSettingsForGuardList"], []),
        async () => {
            const response = await getSelfieReminderSetting();
            if (response?.status === 2) return null;
            return response?.data as {
                companyDefaults: { selfieReminderEnabled: boolean };
                siteOverrides: { siteId: string; selfieReminderEnabled?: boolean | null }[];
            } | null;
        },
        {
            enabled: isAuthReady && [UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType),
            staleTime: 60_000,
            refetchOnWindowFocus: false,
        }
    );

    const isSelfieReminderEnabledForGuard = useCallback(
        (guard: Guard) => {
            if (!selfieReminderSettings) return false;
            const siteId =
                (guard as any).guard?.siteManagementId || (guard as any).siteDetails?._id;
            if (siteId) {
                const siteOverride = selfieReminderSettings.siteOverrides?.find(
                    (o) => String(o.siteId) === String(siteId)
                );
                if (siteOverride && siteOverride.selfieReminderEnabled !== null && siteOverride.selfieReminderEnabled !== undefined) {
                    return siteOverride.selfieReminderEnabled;
                }
            }
            return selfieReminderSettings.companyDefaults?.selfieReminderEnabled ?? false;
        },
        [selfieReminderSettings]
    );

    // Create query key for react-query
    const {
        data: guardData,
        isLoading,
        refetch,
    } = useQuery(
        useMemo(
            () => [
                "guardList",
                currentPage,
                limit,
                searchText,
                statusFilter,
                guardTypeFilter,
                siteFilter,
                companyId,
                isExpire
            ],
            [currentPage, limit, searchText, statusFilter, guardTypeFilter, siteFilter, companyId, isExpire]
        ),
        async () => {
            const params: Record<string, string | number | undefined | boolean> = {
                companyId: companyId ?? undefined,
                search: searchText,
                page: currentPage,
                limit,
            };
            if (isExpire) {
                params.isExpire = 1;
            }
            const trimmedStatus = statusFilter.trim();
            if (trimmedStatus) {
                params.isActive = trimmedStatus;
            }
            const trimmedGuardType = guardTypeFilter.trim();
            if (trimmedGuardType) {
                params.guardTypeId = trimmedGuardType;
            }
            const trimmedSite = siteFilter.trim();
            if (trimmedSite && showSiteFilter) {
                params.siteId = trimmedSite;
            }
            const response = await getGuardList(params);
            if (response?.status == 2) {
                handleApiError(response);
                setTotal(0);
                return [];
            }
            setTotal(response?.meta?.total ?? 0);
            return response?.data ?? [];
        },
        {
            enabled: isAuthReady,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    const showAddEmployeeButton =
        [UserType.ADMIN, UserType.SUB_ADMIN].includes(adminData?.userType) ||
        [UserType.COMPANY].includes(userType) ||
        ([UserType.COMPANY_ROLE].includes(userType) && permissions.includes("employee_add"));

    // Handle search input
    const handleSearch = (value: string) => {
        setSearchText(value);
        setCurrentPage(1); // Reset to first page when searching
    };

    const submitSearch = () => {
        handleSearch(searchInputValue);
    };

    const handleClearSearch = () => {
        setSearchInputValue("");
        handleSearch("");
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

    // Handle edit Guard
    const handleEditData = (data: Guard) => {
        setEditData(data);
        router.push(`edit?id=${data?._id}`);
    };

    // Handle edit Guard
    const handleViewData = (data: Guard) => {
        setViewData(data);
        // Pass both guardId and companyId
        router.push(`view?id=${data._id}&companyId=${companyId}`);
    };

    const { mutateAsync: sendSelfieReminder } = useMutation(
        async (guardId: string) => sendSelfieReminderApi({ guardId }),
        {
            onSuccess: (response) => {
                if (response?.status == 2) {
                    handleApiError(response);
                } else {
                    toast.success(response?.message || t("guard_module.send_selfie_reminder"));
                }
            },
        }
    );

    const handleSendSelfieReminder = async (data: Guard) => {
        const guardUserId = (data as any).user || data._id;
        if (!guardUserId) return;

        const confirmed = await Swal.fire({
            title: t("guard_module.send_selfie_reminder_confirm_title"),
            text: t("guard_module.send_selfie_reminder_confirm_text", {
                name: data.name || "",
            }),
            icon: "question",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
        });

        if (!confirmed.isConfirmed) return;
        await sendSelfieReminder(String(guardUserId));
    };

    // Handle image modal close
    const handleImageModalClose = () => {
        setImagePreviewLink("");
        setImagePreviewModal(false);
    };

    // Handle change password modal
    const handleChangePassword = (guard: Guard) => {
        setSelectedGuard({ id: guard._id, name: guard.name });
        setChangePasswordModal(true);
    };

    const handleRefreshUserData = useCallback(() => {
        queryClient.invalidateQueries(["adminProfile"]);
    }, [queryClient]);

    const handleChangePasswordModalClose = () => {
        setSelectedGuard(null);
        setChangePasswordModal(false);
    };

    const handleAddEmployee = async () => {
        setIsAddBtnLoading(true);
        try {
            const [guardTypeRes, siteRes, leavePolicyRes] = await Promise.all([
                getGuardTypeList({ page: 1, limit: 500, isPermission: true }),
                sitesList({ page: 1, limit: 500, isPermission: true }),
                getLeavePoliciesApi({
                    page: 1,
                    limit: 500,
                    usableFor: LeavePolicyApplicableFor.GUARD,
                    isPermission: true,
                }),
            ]);

            if (guardTypeRes?.status === 2) {
                toast.error(
                    (typeof guardTypeRes?.error === "string" && guardTypeRes.error) ||
                        guardTypeRes?.error?.error ||
                        t("guard_module.prerequisites_missing_employee_type")
                );
                return;
            }
            if (siteRes?.status === 2) {
                toast.error(
                    (typeof siteRes?.error === "string" && siteRes.error) ||
                        siteRes?.error?.error ||
                        t("guard_module.prerequisites_missing_site")
                );
                return;
            }
            if (leavePolicyRes?.status === 2) {
                toast.error(
                    (typeof leavePolicyRes?.error === "string" && leavePolicyRes.error) ||
                        leavePolicyRes?.error?.error ||
                        t("guard_module.prerequisites_missing_leave_policy")
                );
                return;
            }

            const guardTypes = ((guardTypeRes?.data ?? []) as { isActive?: number }[]).filter(
                (item) => item.isActive == 1
            );
            const sites = ((siteRes?.data ?? []) as { isActive?: number }[]).filter(
                (item) => item.isActive !== 0
            );
            const leavePolicies = leavePolicyRes?.data ?? [];

            const missingMessages: string[] = [];
            if (guardTypes.length === 0) {
                missingMessages.push(t("guard_module.prerequisites_missing_employee_type"));
            }
            if (sites.length === 0) {
                missingMessages.push(t("guard_module.prerequisites_missing_site"));
            }
            if (leavePolicies.length === 0) {
                missingMessages.push(t("guard_module.prerequisites_missing_leave_policy"));
            }

            if (missingMessages.length > 0) {
                await Swal.fire({
                    title: t("guard_module.prerequisites_missing_title"),
                    icon: "warning",
                    html: `<ul style="text-align:left;margin:0;padding-left:1.25rem;">${missingMessages
                        .map((msg) => `<li>${msg}</li>`)
                        .join("")}</ul>`,
                });
                return;
            }

            router.push("add");
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : t("cms.something_went_wrong");
            Swal.fire(t("common.error"), message, "error");
        } finally {
            setIsAddBtnLoading(false);
        }
    };

    const handleChangeStatus = async (data: any) => {
        const confirmed = await Swal.fire({
            title: t("guard_module.statusConfirmTitle"),
            text: `${t("guard_module.statusConfirmText")} ${data.isActive === 1 ? t("common.inactive") : t("common.active")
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
                    const response = await updateGuardStatusApi(data._id);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), `${response.error.error}` || t("common.failedToUpdate"), "error");
                    } else {
                        Swal.fire(
                            "Success",
                            `${data.name} ${data.isActive == 1 ? "inactive" : "active"} successfully`,
                            "success"
                        );
                        refetch();
                    }
                } catch (error: any) {
                    Swal.fire(t("common.error"), error.message || t("common.failedToUpdate"), "error");
                    return false;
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
                    const response = await deleteGuardApi(data._id);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), `${response.error.error}` || t("common.failedToDelete"), "error");
                        return false;
                    } else {
                        Swal.fire("Success", `${data.name} guard deleted successfully`, "success");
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

    const getNotificationDetails = useCallback(
        (guard: Guard) => {
            const today = moment().startOf("day");
            const guardDetails = (guard as any).guard;
            const civilIdExpiry = guardDetails?.civilIdExpiryDate;
            const passportExpiry = guardDetails?.passportExpiryDate;
            const drivingLicenceExpiry = guardDetails?.drivingLicenceExpiryDate;

            let hasExpired = false;
            let hasExpiring = false;

            const checkExpiry = (dateVal: any) => {
                if (!dateVal) return;
                const expiryDate = moment(dateVal).startOf("day");
                if (expiryDate.isBefore(today)) {
                    hasExpired = true;
                } else if (expiryDate.isSameOrBefore(today.clone().add(30, "days"))) {
                    hasExpiring = true;
                }
            };

            checkExpiry(civilIdExpiry);
            checkExpiry(passportExpiry);
            checkExpiry(drivingLicenceExpiry);

            if (hasExpired) {
                return {
                    tooltip: t("guard_module.expired_document_notification") || "Expired Document Notification",
                    confirmTitle: t("guard_module.expired_document_notification_confirm_title") || "Send Expired Document Notification",
                    confirmText: `${t("guard_module.expired_document_notification_confirm_text") || "Are you sure you want to send an expired document notification to"} ${guard.name}?`,
                };
            } else if (hasExpiring) {
                return {
                    tooltip: t("guard_module.expiring_document_notification") || "Expiring Document Notification",
                    confirmTitle: t("guard_module.expiring_document_notification_confirm_title") || "Send Expiring Document Notification",
                    confirmText: `${t("guard_module.expiring_document_notification_confirm_text") || "Are you sure you want to send a document expiring soon notification to"} ${guard.name}?`,
                };
            }

            return {
                tooltip: t("guard_module.manual_notification") || "Manual Notification",
                confirmTitle: t("guard_module.manual_notification_confirm_title") || "Send Notification",
                confirmText: `${t("guard_module.manual_notification_confirm_text") || "Are you sure you want to send an Expire Document Reminder to"} ${guard.name}?`,
            };
        },
        [t]
    );

    // Handle manual notification for expired guards
    const handleManualNotification = async (data: any) => {
        const details = getNotificationDetails(data);
        const confirmed = await Swal.fire({
            title: details.confirmTitle,
            text: details.confirmText,
            icon: "question",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
        });

        if (!confirmed.isConfirmed) return;

        setSendingNotificationId(data._id);
        try {
            const response = await sendManualNotificationApi(data._id);
            if (response?.status === 2) {
                handleApiError(response);
            } else {
                toast.success(response?.message || t("guard_module.manual_notification_sent") || "Notification sent successfully");
            }
        } catch (error: any) {
            toast.error(error?.message || t("cms.something_went_wrong"));
        } finally {
            setSendingNotificationId(null);
        }
    };

    // Define table columns
    const columns: ColumnDef<Guard>[] = [
        {
            accessorKey: "id",
            header: t("guard_module.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        {
            accessorKey: "guard.guardNumber",
            header: t("guard_module.guard_number"),
            cell: ({ row }) => <div>{row.original.guard?.guardNumber ?? "-"}</div>,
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
            cell: ({ row }) => <TableTruncatedCell value={row.original.name} />,
        },
        {
            accessorKey: "email",
            header: t("guard_module.email"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.email} wide />,
        },
        {
            accessorKey: "mobile",
            header: t("guard_module.mobile"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.mobile} wide />,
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
                const timezone = adminData?.attendanceTimezone;
                return formatDateInTimezone(value as string, timezone, "DD-MM-YYYY");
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
                    [UserType.COMPANY].includes(userType) ||
                    ([UserType.COMPANY_ROLE].includes(userType) && permissions.includes("employee_update"));

                // Create the badge element that's used in both cases
                const badgeElement = (
                    <Badge variant={data?.isActive === 1 ? "lightSuccess" : "lightDanger"}>
                        {data?.isActive === 1 ? t("common.actived") : t("common.inactived")}
                    </Badge>
                );

                // If user type is SITES, return just the badge
                if (adminData?.userType === UserType.SITE_MANAGEMENT) {
                    return badgeElement;
                }

                // If companyId exists, return disabled button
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

    const isSite = [UserType.SITE_MANAGEMENT].includes(userType);
    const isAdmin = [UserType.ADMIN].includes(userType);
    const isSubAdminWithPermissions =
        [UserType.SUB_ADMIN].includes(userType) && permissions.includes("company_guard_view");

    const isCompany = [UserType.COMPANY].includes(userType);
    const isSupervisorWithPermissions =
        [UserType.COMPANY_ROLE].includes(userType) &&
        (permissions.includes("employee_view") ||
            permissions.includes("employee_update") ||
            permissions.includes("employee_delete"));
    {
        (isSite || isAdmin || isSubAdminWithPermissions || isCompany || isSupervisorWithPermissions) &&
            columns.push({
                id: "actions",
                header: t("company_module.actions"),
                cell: ({ row }) => {
                    return (
                        <TooltipProvider>
                            <div className="flex items-center gap-2">
                                {([UserType.ADMIN].includes(userType) ||
                                    ([UserType.SUB_ADMIN].includes(userType) &&
                                        permissions.includes("company_guard_view")) ||
                                    [UserType.COMPANY].includes(userType) ||
                                    ([UserType.COMPANY_ROLE].includes(userType) && permissions.includes("employee_view")) ||
                                    userType === UserType.SITE_MANAGEMENT) && (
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

                                {([UserType.COMPANY].includes(userType) ||
                                    ([UserType.COMPANY_ROLE].includes(userType) &&
                                        permissions.includes("peer_verification_add"))) && (
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon-sm"
                                                    variant="lightPrimary"
                                                    onClick={() =>
                                                        setPeerGuard({
                                                            id: String((row.original as { user?: string }).user || row.original._id),
                                                            name: row.original.name,
                                                        })
                                                    }
                                                >
                                                    <UserCheck size={20} />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                <p>{t("peer_verification.assign")}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    )}

                                {isSelfieReminderEnabledForGuard(row.original) &&
                                    ([UserType.COMPANY].includes(userType) ||
                                        ([UserType.COMPANY_ROLE].includes(userType) &&
                                            (permissions.includes("employee_view") ||
                                                permissions.includes("attendance_list")))) && (
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon-sm"
                                                    variant="lightWarning"
                                                    onClick={() => handleSendSelfieReminder(row.original)}
                                                >
                                                    <Camera size={20} />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                <p>{t("guard_module.send_selfie_reminder")}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    )}

                                {/* Change Password button - available for COMPANY and SUPERVISOR with permission */}
                                {([UserType.COMPANY].includes(userType) ||
                                    ([UserType.COMPANY_ROLE].includes(userType) &&
                                        permissions.includes("supervisor_employee_changes_password"))) && (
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

                                {adminData?.userType !== UserType.SITE_MANAGEMENT && (
                                    <>
                                        {!companyId && (
                                            <>
                                                {([UserType.COMPANY].includes(userType) ||
                                                    ([UserType.COMPANY_ROLE].includes(userType) &&
                                                        permissions.includes("employee_update"))) && (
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

                                                {([UserType.COMPANY].includes(userType) ||
                                                    ([UserType.COMPANY_ROLE].includes(userType) &&
                                                        permissions.includes("employee_delete"))) && (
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

                                                {/* Manual Notification button - when isExpire filter is active OR guard has expired documents, and user has permission */}
                                                {(isExpire || row.original.isDocumentExpired) &&
                                                    ([UserType.COMPANY].includes(userType) ||
                                                        ([UserType.COMPANY_ROLE].includes(userType) &&
                                                            permissions.includes("expire_document_notification"))) && (
                                                    <Tooltip>
                                                        <TooltipTrigger asChild>
                                                            <Button
                                                                size="icon-sm"
                                                                variant="lightWarning"
                                                                onClick={() => handleManualNotification(row.original)}
                                                                disabled={sendingNotificationId === row.original._id}
                                                            >
                                                                {sendingNotificationId === row.original._id ? (
                                                                    <Loader className="w-4 h-4 animate-spin" />
                                                                ) : (
                                                                    <Bell size={20} />
                                                                )}
                                                            </Button>
                                                        </TooltipTrigger>
                                                        <TooltipContent>
                                                            <p>{getNotificationDetails(row.original).tooltip}</p>
                                                        </TooltipContent>
                                                    </Tooltip>
                                                )}
                                            </>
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
                // title={t("guard_module.guard_list")}
                tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
                columns={columns}
                data={guardData || []}
                totalCount={total}
                currentPage={currentPage}
                limit={limit}
                totalPages={Math.ceil(total / limit)}
                onPageChange={handlePageChange}
                handleLimitChange={handleLimitChange}
                showCheckbox={false}
                showPagination={true}
                isLoading={isLoading}
                loadingComponent={<Loading />}
                headerDatePicker={
                    <SearchInput
                        placeholder={t("common.search")}
                        value={searchInputValue}
                        onChange={setSearchInputValue}
                        onSearch={submitSearch}
                        onClear={handleClearSearch}
                        className="w-[260px]"
                    />
                }
                headerFilters={
                    <div className="flex flex-wrap items-center gap-2">
                        <Select
                            value={statusFilter}
                            onValueChange={(value) => {
                                setStatusFilter(value.trim());
                                setCurrentPage(1);
                            }}
                        >
                            <SelectTrigger className="input-class text-muted h-10 w-[180px]">
                                <SelectValue placeholder={t("common.select_status")} />
                            </SelectTrigger>
                            <SelectContent className="z-50">
                                <SelectGroup>
                                    <SelectItem value=" ">{t("common.all")}</SelectItem>
                                    <SelectItem value="1">{t("common.actived")}</SelectItem>
                                    <SelectItem value="2">{t("common.inactived")}</SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>

                        {showGuardTypeFilter && (
                            <Select
                                value={guardTypeFilter}
                                onValueChange={(value) => {
                                    setGuardTypeFilter(value.trim());
                                    setCurrentPage(1);
                                }}
                            >
                                <SelectTrigger className="input-class text-muted h-10 w-[200px]">
                                    <SelectValue placeholder={t("guard_module.select_guard_type")} />
                                </SelectTrigger>
                                <SelectContent className="z-50" showSearch={true} searchPlaceholder={t("guard_module.search_guard_type") || "Search employee type..."}>
                                    <SelectGroup>
                                        <SelectItem value=" ">{t("attendance.all_guards") || "All"}</SelectItem>
                                        {guardTypeOptions.map((gt) => (
                                            <SelectItem key={gt._id} value={gt._id}>
                                                {gt.title}
                                            </SelectItem>
                                        ))}
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        )}

                        {showSiteFilter && (
                            <Select
                                value={siteFilter}
                                onValueChange={(value) => {
                                    setSiteFilter(value === " " ? "" : value);
                                    setCurrentPage(1);
                                }}
                                disabled={isSiteOptionsLoading}
                            >
                                <SelectTrigger
                                    className="input-class text-muted h-10 w-[220px] shrink-0"
                                    title={t("guard_module.select_site")}
                                >
                                    <SelectValue placeholder={t("guard_module.select_site")} />
                                </SelectTrigger>
                                <SelectContent
                                    className="z-50"
                                    showSearch={true}
                                    searchPlaceholder={
                                        t("guard_module.search_site") || "Search Site Management..."
                                    }
                                >
                                    <SelectGroup>
                                        <SelectItem value=" ">{t("attendance.all_sites") || "All"}</SelectItem>
                                        {siteOptions.map((site) => (
                                            <SelectItem key={site._id} value={site._id}>
                                                {site.name}
                                            </SelectItem>
                                        ))}
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        )}
                        <div className="flex items-center gap-2">
                            <Checkbox
                                id="isExpire"
                                checked={isExpire}
                                onCheckedChange={(checked) => {
                                    setIsExpire(checked === true);
                                    setCurrentPage(1);
                                }}
                            />
                            <label htmlFor="isExpire" className="text-sm">
                                {t("visitor.expired")}
                            </label>
                        </div>
                    </div>
                }
                headerActions={
                    showAddEmployeeButton ? (
                        <TooltipProvider>
                            {[UserType.ADMIN, UserType.SUB_ADMIN].includes(adminData?.userType) ? (
                                <Button className="ps-2" size="sm" onClick={() => navigateTo("company")}>
                                    <ArrowLeft className="me-1" /> {t("general_module.back")}
                                </Button>
                            ) : (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            type="button"
                                            onClick={handleAddEmployee}
                                            aria-label={t("guard_module.add_guard")}
                                            className="shrink-0"
                                            disabled={isAddBtnLoading}
                                        >
                                            {isAddBtnLoading ? (
                                                <Loader className="w-4 h-4 animate-spin" />
                                            ) : (
                                                <>
                                                    <Plus className="h-4 w-4 sm:mr-2" />
                                                    <span className="hidden sm:inline">{t("guard_module.add_guard")}</span>
                                                </>
                                            )}
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent className="sm:hidden">
                                        <p>{t("guard_module.add_guard")}</p>
                                    </TooltipContent>
                                </Tooltip>
                            )}
                        </TooltipProvider>
                    ) : null
                }
            />
            {imagePreviewModal && (
                <ImagePreviewModal
                    modalOpen={imagePreviewModal}
                    modelClose={handleImageModalClose}
                    imagePreview={imagePreviewLink}
                />
            )}
            {peerGuard && (
                <AssignPeerVerificationModal
                    open={!!peerGuard}
                    onClose={() => setPeerGuard(null)}
                    t={t}
                    presetGuard={peerGuard}
                />
            )}
            {changePasswordModal && selectedGuard && (
                <ChangePasswordModal
                    isOpen={changePasswordModal}
                    onClose={handleChangePasswordModalClose}
                    userId={selectedGuard.id}
                    userName={selectedGuard.name}
                    userType="guard"
                    userGoogle2faStatus={adminData?.google2faStatus || 2}
                    onRefreshUserData={handleRefreshUserData}
                    t={t}
                />
            )}
        </>
    );
};

export default GuardList;
