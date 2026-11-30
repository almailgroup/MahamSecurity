"use client";

import { Button } from "@/components/ui/button";
import { Edit, EyeIcon, KeyRound, Loader, Plus, Trash2 } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import Swal from "sweetalert2";
import { toast } from "react-toastify";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import Loading from "../loader";
import ChangePasswordModal from "../guard/ChangePasswordModal";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UserType } from "@/actions/clientCommon";
import {
    deleteSiteSupervisor,
    siteSupervisorList,
    updateSiteSupervisorStatus,
} from "@/actions/siteSupervisorAction";
import { sitesList } from "@/actions/siteAction";
import { getLeavePoliciesApi } from "@/actions/companyLeavePolicyAction";
import { LeavePolicyApplicableFor } from "@/components/common/company-leave-policy/companyLeavePolicyEnums";
import { handleApiError } from "@/lib/validation";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { useAppNavigation } from "@/hooks/useAppNavigation";

type SiteSupervisor = {
    _id: string;
    name: string;
    email?: string;
    mobile?: string;
    supervisorNumber?: string;
    isActive: number;
    sites?: { _id: string; name: string }[];
};

const SiteSupervisorList = ({ t, lng }: { t: TranslationFunction; lng: string }) => {
    const { navigateTo } = useAppNavigation();
    const queryClient = useQueryClient();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const [searchText, setSearchText] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [siteFilterId, setSiteFilterId] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [selectedSupervisor, setSelectedSupervisor] = useState<{ id: string; name: string } | null>(null);
    const [isAddBtnLoading, setIsAddBtnLoading] = useState(false);

    const isCompany = adminData?.userType === UserType.COMPANY;
    const isCompanyRole = adminData?.userType === UserType.COMPANY_ROLE;
    const isSiteManagement = adminData?.userType === UserType.SITE_MANAGEMENT;
    const can = (permission: string) => isCompany || (isCompanyRole && permissions.includes(permission));
    // Site management: list + view only (no add/edit/delete/status/password)
    const canView = can("site_supervisor_view") || isSiteManagement;
    const canAdd = !isSiteManagement && can("site_supervisor_add");
    const canUpdate = !isSiteManagement && can("site_supervisor_update");
    const canDelete = !isSiteManagement && can("site_supervisor_delete");
    const canChangePassword = !isSiteManagement && can("site_supervisor_changes_password");
    const canFilterBySite =
        !isSiteManagement &&
        (isCompany || (isCompanyRole && permissions.includes("site_list")));

    const { data: siteOptions } = useQuery(
        useMemo(() => ["siteSupervisorSiteFilterList"], []),
        async () => {
            const response = await sitesList({ isActive: "1" });
            if (response?.status == 2) {
                handleApiError(response);
                return [];
            }
            return (response?.data ?? []) as { _id: string; name: string }[];
        },
        { enabled: canFilterBySite, refetchOnWindowFocus: false }
    );

    const { data: supervisors, isLoading: isListLoading, refetch } = useQuery(
        useMemo(
            () => ["SiteSupervisorList", currentPage, limit, searchText, statusFilter, siteFilterId],
            [currentPage, limit, searchText, statusFilter, siteFilterId]
        ),
        async () => {
            const response = await siteSupervisorList({
                search: searchText,
                page: currentPage,
                limit,
                isActive: statusFilter,
                siteId: siteFilterId || undefined,
            });
            if (response?.status == 2) {
                handleApiError(response);
                return [];
            }
            setTotal(response?.meta?.total ?? 0);
            return (response?.data ?? []) as SiteSupervisor[];
        },
        { refetchOnWindowFocus: false }
    );

    const handleSearch = (value: string) => {
        setSearchText(value);
        setCurrentPage(1);
    };

    const handleLimitChange = (newLimit: number) => {
        setLimit(newLimit);
        setCurrentPage(1);
    };

    const handleRefreshUserData = useCallback(() => {
        queryClient.invalidateQueries(["adminProfile"]);
    }, [queryClient]);

    const handleAddSiteSupervisor = async () => {
        setIsAddBtnLoading(true);
        try {
            const [siteRes, leavePolicyRes] = await Promise.all([
                sitesList({ page: 1, limit: 500, isPermission: true }),
                getLeavePoliciesApi({
                    page: 1,
                    limit: 500,
                    usableFor: LeavePolicyApplicableFor.SITE,
                    isPermission: true,
                }),
            ]);

            if (siteRes?.status === 2) {
                toast.error(
                    (typeof siteRes?.error === "string" && siteRes.error) ||
                        siteRes?.error?.error ||
                        t("site.prerequisites_missing_site")
                );
                return;
            }
            if (leavePolicyRes?.status === 2) {
                toast.error(
                    (typeof leavePolicyRes?.error === "string" && leavePolicyRes.error) ||
                        leavePolicyRes?.error?.error ||
                        t("site.prerequisites_missing_leave_policy")
                );
                return;
            }

            const sites = ((siteRes?.data ?? []) as { isActive?: number }[]).filter(
                (item) => item.isActive !== 0
            );
            const leavePolicies = leavePolicyRes?.data ?? [];

            const missingMessages: string[] = [];
            if (sites.length === 0) {
                missingMessages.push(t("site.prerequisites_missing_site"));
            }
            if (leavePolicies.length === 0) {
                missingMessages.push(t("site.prerequisites_missing_leave_policy"));
            }

            if (missingMessages.length > 0) {
                await Swal.fire({
                    title: t("site.prerequisites_missing_title"),
                    icon: "warning",
                    html: `<ul style="text-align:left;margin:0;padding-left:1.25rem;">${missingMessages
                        .map((msg) => `<li>${msg}</li>`)
                        .join("")}</ul>`,
                });
                return;
            }

            navigateTo("site-supervisor/add");
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : t("cms.something_went_wrong");
            Swal.fire(t("common.error"), message, "error");
        } finally {
            setIsAddBtnLoading(false);
        }
    };

    const handleChangeStatus = async (supervisor: SiteSupervisor) => {
        const action = supervisor.isActive === 1 ? t("common.inactive") : t("common.active");
        const status = supervisor.isActive === 1 ? t("common.inactivated") : t("common.activated");
        const confirmed = await Swal.fire({
            title: t("site.statusConfirmTitle"),
            text: t("site.supervisor_status_confirm_text", { action }),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                const response = await updateSiteSupervisorStatus(supervisor._id);
                if (response.status == 2) {
                    Swal.fire(t("common.error"), response.error?.error || t("common.failedToUpdate"), "error");
                    return false;
                }
                Swal.fire(t("common.success"), t("site.supervisor_status_success", { status } as any), "success");
                return true;
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });
        if (confirmed.isConfirmed) refetch();
    };

    const handleDelete = async (supervisor: SiteSupervisor) => {
        const confirmed = await Swal.fire({
            title: t("site.deleteConfirmTitle"),
            text: t("site.supervisor_delete_confirm_text"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                const response = await deleteSiteSupervisor(supervisor._id);
                if (response.status == 2) {
                    Swal.fire(t("common.error"), response.error?.error || t("common.failedToDelete"), "error");
                    return false;
                }
                Swal.fire(t("common.success"), t("site.supervisor_delete_success"), "success");
                return true;
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });
        if (confirmed.isConfirmed) refetch();
    };

    const columns: ColumnDef<SiteSupervisor>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>,
        },
        {
            accessorKey: "name",
            header: t("general_module.name"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.name} />,
        },
        {
            accessorKey: "supervisorNumber",
            header: t("site.site_supervisor_id"),
            cell: ({ row }) => row.original.supervisorNumber || "-",
        },
        {
            accessorKey: "email",
            header: t("guard_module.email"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.email || "-"} />,
        },
        {
            accessorKey: "mobile",
            header: t("site.mobile_no"),
            cell: ({ row }) => row.original.mobile || "-",
        },
        {
            accessorKey: "sites",
            header: t("site.assigned_sites"),
            cell: ({ row }) => (
                <TableTruncatedCell value={(row.original.sites ?? []).map((site) => site.name).join(", ") || "-"} />
            ),
        },
        {
            accessorKey: "isActive",
            header: t("general_module.status"),
            cell: ({ row }) => {
                const badge = (
                    <Badge variant={row.original.isActive === 1 ? "lightSuccess" : "lightDanger"}>
                        {row.original.isActive === 1 ? t("common.actived") : t("common.inactived")}
                    </Badge>
                );
                return canUpdate ? (
                    <button onClick={() => handleChangeStatus(row.original)} className="btn btn-link">
                        {badge}
                    </button>
                ) : (
                    badge
                );
            },
        },
    ];

    if (canView || canUpdate || canDelete || canChangePassword) {
        columns.push({
            id: "actions",
            header: t("company_module.actions"),
            cell: ({ row }) => (
                <TooltipProvider>
                    <div className="flex items-center gap-2">
                        {canView && (
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        size="icon-sm"
                                        variant="lightSecondary"
                                        onClick={() => navigateTo(`site-supervisor/view?id=${row.original._id}`)}
                                    >
                                        <EyeIcon size={20} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>{t("guard_module.view")}</p>
                                </TooltipContent>
                            </Tooltip>
                        )}
                        {canChangePassword && (
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        size="icon-sm"
                                        variant="lightWarning"
                                        onClick={() =>
                                            setSelectedSupervisor({ id: row.original._id, name: row.original.name })
                                        }
                                    >
                                        <KeyRound size={20} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>{t("site.change_password")}</p>
                                </TooltipContent>
                            </Tooltip>
                        )}
                        {canUpdate && (
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        size="icon-sm"
                                        variant="lightPrimary"
                                        onClick={() => navigateTo(`site-supervisor/edit?id=${row.original._id}`)}
                                    >
                                        <Edit size={20} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>{t("general_module.edit")}</p>
                                </TooltipContent>
                            </Tooltip>
                        )}
                        {canDelete && (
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
                        )}
                    </div>
                </TooltipProvider>
            ),
        });
    }

    return (
        <>
            <DataTable
                tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
                columns={columns}
                data={supervisors || []}
                searchKey="name, email, mobile"
                searchPlaceholder={t("common.search")}
                onSearch={handleSearch}
                totalCount={total}
                currentPage={currentPage}
                limit={limit}
                totalPages={Math.ceil(total / limit)}
                onPageChange={setCurrentPage}
                handleLimitChange={handleLimitChange}
                showCheckbox={false}
                showPagination={true}
                isLoading={isListLoading}
                loadingComponent={<Loading />}
                headerFilters={
                    <>
                        <Select
                            value={statusFilter}
                            onValueChange={(value) => {
                                setStatusFilter(value.trim());
                                setCurrentPage(1);
                            }}
                        >
                            <SelectTrigger className="input-class text-muted h-10 w-[150px] shrink-0 border border-border bg-white dark:bg-card">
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
                        {canFilterBySite && (
                            <Select
                                value={siteFilterId}
                                onValueChange={(value) => {
                                    setSiteFilterId(value === "all" || value === " " ? "" : value);
                                    setCurrentPage(1);
                                }}
                            >
                                <SelectTrigger
                                    className="input-class text-muted h-10 w-[220px] shrink-0 border border-border bg-white dark:bg-card"
                                    title={
                                        t("shifting.select_site") ||
                                        t("site.site_management") ||
                                        "Select Site Management"
                                    }
                                >
                                    <SelectValue
                                        placeholder={
                                            t("shifting.select_site") ||
                                            t("site.site_management") ||
                                            "Select Site Management"
                                        }
                                    />
                                </SelectTrigger>
                                <SelectContent
                                    showSearch={true}
                                    searchPlaceholder={
                                        t("shifting.search_site") ||
                                        "Search Site Management"
                                    }
                                >
                                    <SelectGroup>
                                        <SelectItem value="all">{t("common.all") || "All"}</SelectItem>
                                        {(siteOptions || []).map((site) => (
                                            <SelectItem key={site._id} value={site._id} className="text-sm">
                                                {site.name}
                                            </SelectItem>
                                        ))}
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        )}
                    </>
                }
                headerActions={
                    canAdd && (
                        <Button
                            type="button"
                            onClick={handleAddSiteSupervisor}
                            disabled={isAddBtnLoading}
                            aria-label={t("site.add_site_supervisor")}
                        >
                            {isAddBtnLoading ? (
                                <Loader className="h-4 w-4 animate-spin" />
                            ) : (
                                <>
                                    <Plus className="mr-2 h-4 w-4" />
                                    {t("site.add_site_supervisor")}
                                </>
                            )}
                        </Button>
                    )
                }
            />

            {selectedSupervisor && (
                <ChangePasswordModal
                    isOpen={!!selectedSupervisor}
                    onClose={() => setSelectedSupervisor(null)}
                    userId={selectedSupervisor.id}
                    userName={selectedSupervisor.name}
                    userType="site"
                    userGoogle2faStatus={adminData?.google2faStatus || 2}
                    onRefreshUserData={handleRefreshUserData}
                    t={t}
                />
            )}
        </>
    );
};

export default SiteSupervisorList;
