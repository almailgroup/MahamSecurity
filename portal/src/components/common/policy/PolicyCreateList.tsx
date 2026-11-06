"use client";

/**
 * PolicyCreateList
 *
 * Admin / SubAdmin / Company → management listing (create/edit/delete, filters, status)
 * Other roles              → view-only assigned policy listing
 */

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Edit, Plus, Trash2, EyeIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { getPolicyList, deletePolicyApi, updatePolicyStatusApi } from "@/actions/policyAction";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PolicyModal from "@/modals/PolicyModal";
import { PolicyViewModal } from "@/modals/PolicyViewModal";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import { DATA_TABLE_TRUNCATABLE_CLASS, TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { handleApiError } from "@/lib/validation";
import Swal from "sweetalert2";
import { toast } from "react-toastify";

type PolicyItem = {
    _id: string;
    title: any;
    description: any;
    targetType?: string | number;
    roleCodes?: string[];
    targetOwner?: boolean;
    isAll?: number;
    isActive?: number;
    status?: number;
    document?: any[];
    createdAt?: string;
    date?: string;
    updatedAt?: string;
};

const stripHtml = (html: string): string =>
    html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();

const getDisplayText = (val: any, fallback = "-", lang?: string): string => {
    if (!val) return fallback;
    if (typeof val === "string") return stripHtml(val) || fallback;
    if (typeof val === "object") {
        const normalizedLang = lang && ["en", "hi", "ar", "ur"].includes(lang) ? lang : "en";
        const raw = val[normalizedLang] || val.en || val.hi || val.ar || val.ur || "";
        return stripHtml(raw) || fallback;
    }
    return fallback;
};

const PolicyCreateList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const [searchText, setSearchText] = useState("");
    const [visibleToFilter, setVisibleToFilter] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [policyModal, setPolicyModal] = useState(false);
    const [viewModal, setViewModal] = useState(false);
    const [viewData, setViewData] = useState<PolicyItem | null>(null);
    const [editData, setEditData] = useState<PolicyItem | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const queryClient = useQueryClient();
    const userType = adminData?.userType;

    const isAdmin = [UserType.ADMIN].includes(userType);
    const isSubAdmin = [UserType.SUB_ADMIN].includes(userType);
    const isCompany = userType === UserType.COMPANY;
    const isSupervisor = userType === UserType.COMPANY_ROLE;

    const isManagementUser =
        isAdmin ||
        (isSubAdmin && (
            permissions.includes("admin_policy_create_list") ||
            permissions.includes("admin_policy_list") ||
            permissions.includes("admin_policy_List") ||
            permissions.includes("admin_add_policy") ||
            permissions.includes("admin_edit_policy") ||
            permissions.includes("admin_delete_policy") ||
            permissions.includes("admin_policy_status") ||
            permissions.includes("admin_status_policy")
        )) ||
        isCompany ||
        (isSupervisor && (
            permissions.includes("policy_create_list") ||
            permissions.includes("policy_list") ||
            permissions.includes("policy_List") ||
            permissions.includes("add_policy") ||
            permissions.includes("edit_policy") ||
            permissions.includes("delete_policy") ||
            permissions.includes("policy_status") ||
            permissions.includes("status_policy")
        ));
    const isViewOnly = !isManagementUser;

    const listType = isViewOnly ? "assigned" : "created";

    const { data: policyData, isLoading: isListLoading } = useQuery(
        useMemo(
            () => ["policy-create-list", searchText, currentPage, limit, listType, visibleToFilter, statusFilter],
            [searchText, currentPage, limit, listType, visibleToFilter, statusFilter]
        ),
        async () => {
            const params: Record<string, string | number> = {
                search: searchText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
                page: currentPage,
                limit,
                type: listType,
            };
            if (isManagementUser && visibleToFilter) {
                params.visibleTo = visibleToFilter;
            }
            if (statusFilter !== "") {
                params.status = statusFilter;
            }
            const response = await getPolicyList(params);
            if (response?.status == 2) handleApiError(response);
            setTotal(response.meta?.total ?? 0);
            return response;
        },
        { enabled: true, refetchOnWindowFocus: false, keepPreviousData: true }
    );

    const handleModalClose = () => { setPolicyModal(false); setEditData(null); };
    const handleViewModalClose = () => { setViewModal(false); setViewData(null); };
    const handleEditData = (data: PolicyItem) => { setPolicyModal(true); setEditData(data); };
    const handleViewData = (data: PolicyItem) => { setViewModal(true); setViewData(data); };
    const handlePageChange = (page: number) => setCurrentPage(page);
    const handleLimitChange = (newLimit: number) => setLimit(newLimit);
    const handleSearch = (value: string) => { setSearchText(value); setCurrentPage(1); };
    const handleVisibleToFilterChange = (value: string) => {
        setVisibleToFilter(value === "all" ? "" : value);
        setCurrentPage(1);
    };
    const handleStatusFilterChange = (value: string) => {
        setStatusFilter(value === "all" ? "" : value);
        setCurrentPage(1);
    };

    const handleDelete = async (data: PolicyItem) => {
        await Swal.fire({
            title: t("policy.delete_confirm_title"),
            text: `"${getDisplayText(data.title, "-", lng)}"`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deletePolicyApi(data._id);
                    if (response?.status == 2) {
                        Swal.fire(t("common.error"), response?.error?.error || t("common.failedToDelete"), "error");
                        return false;
                    }
                    Swal.fire(t("common.success"), t("policy.delete_success"), "success");
                    queryClient.invalidateQueries(["policy-create-list"]);
                    queryClient.invalidateQueries(["policy-assign-list"]);
                    return true;
                } catch (error: any) {
                    Swal.fire(t("common.error"), error.message || t("common.failedToDelete"), "error");
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });
    };

    const handleStatusChange = async (data: PolicyItem) => {
        const isCurrentlyActive = data.status === 1;
        const confirmText = isCurrentlyActive
            ? t("policy.deactivate_confirm")
            : t("policy.activate_confirm");

        const result = await Swal.fire({
            title: t("policy.delete_confirm_title"),
            text: confirmText,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
        });

        if (!result.isConfirmed) return;

        try {
            const response = await updatePolicyStatusApi(data._id);
            if (response?.status == 2) {
                toast.error(response?.error?.error || t("policy.status_update_error"));
                return;
            }
            toast.success(t("policy.status_update_success"));
            queryClient.invalidateQueries(["policy-create-list"]);
        } catch (error: any) {
            toast.error(error?.message || t("policy.status_update_error"));
        }
    };

    const hasPolicyListPermission =
        isAdmin ||
        isCompany ||
        (isSubAdmin && (
            permissions.includes("admin_policy_create_list") ||
            permissions.includes("admin_policy_list") ||
            permissions.includes("admin_policy_List")
        )) ||
        (isSupervisor && (
            permissions.includes("policy_create_list") ||
            permissions.includes("policy_list") ||
            permissions.includes("policy_List")
        ));

    const canAdd =
        hasPolicyListPermission &&
        (isAdmin ||
            (isSubAdmin && permissions.includes("admin_add_policy")) ||
            isCompany ||
            (isSupervisor && permissions.includes("add_policy")));

    const canEdit =
        isManagementUser &&
        (isAdmin ||
            (isSubAdmin && permissions.includes("admin_edit_policy")) ||
            isCompany ||
            (isSupervisor && permissions.includes("edit_policy")));

    const canDelete =
        isManagementUser &&
        (isAdmin ||
            (isSubAdmin && permissions.includes("admin_delete_policy")) ||
            isCompany ||
            (isSupervisor && permissions.includes("delete_policy")));

    const canUpdateStatus =
        isManagementUser &&
        (isAdmin ||
            (isSubAdmin && (permissions.includes("admin_policy_status") || permissions.includes("admin_status_policy"))) ||
            isCompany ||
            (isSupervisor && (permissions.includes("policy_status") || permissions.includes("status_policy"))));

    const typeMap: Record<number | string, string> = {
        [UserType.COMPANY]: t("policy.target_company"),
        [UserType.SITE_MANAGEMENT]: t("policy.target_site_management") || t("policy.target_site"),
        [UserType.SITE_SUPERVISOR]: t("policy.target_site_supervisor"),
        [UserType.GUARD]: t("policy.target_guard"),
        company: t("policy.target_company"),
        site: t("policy.target_site_management") || t("policy.target_site"),
        site_management: t("policy.target_site_management") || t("policy.target_site"),
        site_supervisor: t("policy.target_site_supervisor"),
        guard: t("policy.target_guard"),
    };

    const getTargetAudience = (item: PolicyItem): string => {
        const isCompanyTarget =
            item.targetType === UserType.COMPANY || item.targetType === "company";
        if (!isCompanyTarget) return "-";

        const parts: string[] = [];
        if (item.targetOwner) {
            parts.push(t("policy.company_owner"));
        }
        if (item.isAll === 1 || item.roleCodes?.includes("all")) {
            parts.push(t("policy.all"));
        } else if (item.roleCodes?.length) {
            parts.push(...item.roleCodes);
        }
        return parts.length ? parts.join(", ") : "-";
    };

    const columns: ColumnDef<PolicyItem>[] = [
        {
            accessorKey: "id",
            header: t("policy.id"),
            cell: ({ row }) => <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>,
        },
        {
            accessorKey: "title",
            header: t("policy.title"),
            cell: ({ row }) => <TableTruncatedCell value={getDisplayText(row.original.title, "-", lng)} />,
        },
        {
            accessorKey: "description",
            header: t("policy.description"),
            cell: ({ row }) => <TableTruncatedCell value={getDisplayText(row.original.description, "-", lng)} />,
        },
        ...(isManagementUser
            ? [
                {
                    id: "source",
                    header: t("policy.source"),
                    cell: ({ row }: { row: { original: PolicyItem } }) => (
                        <span>{typeMap[row.original.targetType as string | number] || "-"}</span>
                    ),
                } as ColumnDef<PolicyItem>,
                {
                    id: "role",
                    header: t("policy.role"),
                    cell: ({ row }: { row: { original: PolicyItem } }) => {
                        const item = row.original;
                        return <span>{getTargetAudience(item)}</span>;
                    },
                } as ColumnDef<PolicyItem>,
            ]
            : []),
        {
            id: "status",
            header: t("policy.status"),
            cell: ({ row }: { row: { original: PolicyItem } }) => {
                const item = row.original;
                const isActive = item.status === 1;
                return (
                    <button
                        type="button"
                        onClick={() => canUpdateStatus && handleStatusChange(item)}
                        className="btn btn-link"
                        disabled={!canUpdateStatus}
                    >
                        <Badge variant={isActive ? "lightSuccess" : "lightDanger"}>
                            {isActive ? t("common.actived") : t("common.inactived")}
                        </Badge>
                    </button>
                );
            },
        } as ColumnDef<PolicyItem>,
        {
            id: "actions",
            header: t("policy.actions"),
            cell: ({ row }) => (
                <TooltipProvider>
                    <div className="flex items-center gap-2">
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button size="icon-sm" variant="lightPrimary" onClick={() => handleViewData(row.original)}>
                                    <EyeIcon size={20} />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent><p>{t("task.view")}</p></TooltipContent>
                        </Tooltip>
                        {canEdit && (
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button size="icon-sm" variant="lightPrimary" onClick={() => handleEditData(row.original)}>
                                        <Edit size={20} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent><p>{t("policy.edit_policy")}</p></TooltipContent>
                            </Tooltip>
                        )}
                        {canDelete && (
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button size="icon-sm" variant="lightDanger" onClick={() => handleDelete(row.original)}>
                                        <Trash2 size={20} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent><p>{t("common.delete")}</p></TooltipContent>
                            </Tooltip>
                        )}
                    </div>
                </TooltipProvider>
            ),
        },
    ];

    return (
        <>
            <DataTable
                tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
                columns={columns}
                data={policyData?.data || []}
                searchKey="title description"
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
                    isManagementUser ? (
                        <>
                            <Select
                                value={visibleToFilter || undefined}
                                onValueChange={handleVisibleToFilterChange}
                            >
                                <SelectTrigger className="input-class text-muted w-[160px] h-10 text-sm">
                                    <SelectValue placeholder={t("policy.select_source")} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectItem value="all">{t("policy.all")}</SelectItem>
                                        <SelectItem value={String(UserType.COMPANY)}>{t("policy.target_company")}</SelectItem>
                                        <SelectItem value={String(UserType.SITE_MANAGEMENT)}>{t("policy.target_site_management") || t("policy.target_site")}</SelectItem>
                                        <SelectItem value={String(UserType.SITE_SUPERVISOR)}>{t("policy.target_site_supervisor")}</SelectItem>
                                        <SelectItem value={String(UserType.GUARD)}>{t("policy.target_guard")}</SelectItem>
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                            <Select
                                value={statusFilter || undefined}
                                onValueChange={handleStatusFilterChange}
                            >
                                <SelectTrigger className="input-class text-muted w-[160px] h-10 text-sm">
                                    <SelectValue placeholder={t("common.select_status")} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectItem value="all">{t("policy.all")}</SelectItem>
                                        <SelectItem value="1">{t("common.actived")}</SelectItem>
                                        <SelectItem value="2">{t("common.inactived")}</SelectItem>
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        </>
                    ) : undefined
                }
                headerActions={
                    canAdd ? (
                        <Button type="button" onClick={() => setPolicyModal(true)}>
                            <Plus className="mr-2 h-4 w-4" />
                            {t("policy.add_policy")}
                        </Button>
                    ) : null
                }
            />
            {policyModal && (
                <PolicyModal
                    open={policyModal}
                    close={handleModalClose}
                    editData={editData}
                    t={t}
                />
            )}
            {viewModal && (
                <PolicyViewModal
                    open={viewModal}
                    close={handleViewModalClose}
                    announcement={viewData}
                    t={t}
                    showAllLanguages={true}
                />
            )}
        </>
    );
};

export default PolicyCreateList;
