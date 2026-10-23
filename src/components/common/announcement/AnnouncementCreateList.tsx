"use client";

/**
 * AnnouncementCreateList
 *
 * Admin / SubAdmin / Company → management listing (create/edit/delete, filters, status)
 * Other roles              → view-only assigned announcement listing
 */

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Edit, Plus, Trash2, EyeIcon } from "lucide-react";
import { useContext, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { getAnnouncementList, deleteAnnouncementApi, updateAnnouncementStatusApi } from "@/actions/announcementAction";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import AnnouncementModal from "@/modals/AnnouncementModal";
import { AnnouncementViewModal } from "@/modals/AnnouncementViewModal";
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
import { SocketContext } from "@/context/SocketProvider";

type AnnouncementItem = {
    _id: string;
    title: any;
    description: any;
    targetType?: string | number;
    // roleCode?: string;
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

const AnnouncementCreateList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const [searchText, setSearchText] = useState("");
    const [visibleToFilter, setVisibleToFilter] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [announcementModal, setAnnouncementModal] = useState(false);
    const [viewModal, setViewModal] = useState(false);
    const [viewData, setViewData] = useState<AnnouncementItem | null>(null);
    const [editData, setEditData] = useState<AnnouncementItem | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const queryClient = useQueryClient();
    const userType = adminData?.userType;
    const { chatClient, connected } = useContext(SocketContext);

    // ── Real-time socket updates ─────────────────────────────────────────────
    useEffect(() => {
        if (!connected || !chatClient) return;
        const handleAnnouncementUpdate = () => {
            queryClient.invalidateQueries(["announcement-create-list"]);
        };
        chatClient.on("announcementUpdate", handleAnnouncementUpdate);
        return () => {
            chatClient.off("announcementUpdate", handleAnnouncementUpdate);
        };
    }, [connected, chatClient, queryClient]);

    const isAdmin = [UserType.ADMIN].includes(userType);
    const isSubAdmin = [UserType.SUB_ADMIN].includes(userType);
    const isCompany = userType === UserType.COMPANY;
    const isSupervisor = userType === UserType.COMPANY_ROLE;

    const isManagementUser =
        isAdmin ||
        (isSubAdmin && (
            permissions.includes("admin_announcement_create_list") ||
            permissions.includes("admin_add_announcement") ||
            permissions.includes("admin_edit_announcement") ||
            permissions.includes("admin_delete_announcement") ||
            permissions.includes("admin_status_announcement")
        )) ||
        isCompany ||
        (isSupervisor && (
            permissions.includes("announcement_create_list") ||
            permissions.includes("add_announcement") ||
            permissions.includes("edit_announcement") ||
            permissions.includes("delete_announcement") ||
            permissions.includes("status_announcement")
        ));
    const isViewOnly = !isManagementUser;

    const listType = isViewOnly ? "assigned" : "created";

    const { data: announcementData, isLoading: isListLoading } = useQuery(
        useMemo(
            () => ["announcement-create-list", searchText, currentPage, limit, listType, visibleToFilter, statusFilter],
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
            const response = await getAnnouncementList(params);
            if (response?.status == 2) handleApiError(response);
            setTotal(response.meta?.total ?? 0);
            return response;
        },
        { enabled: true, refetchOnWindowFocus: false, keepPreviousData: true }
    );


    const handleModalClose = () => { setAnnouncementModal(false); setEditData(null); };
    const handleViewModalClose = () => { setViewModal(false); setViewData(null); };
    const handleEditData = (data: AnnouncementItem) => { setAnnouncementModal(true); setEditData(data); };
    const handleViewData = (data: AnnouncementItem) => { setViewModal(true); setViewData(data); };
    const handlePageChange = (page: number) => setCurrentPage(page);
    const handleLimitChange = (newLimit: number) => setLimit(newLimit);
    const handleSearch = (value: string) => { setSearchText(value); setCurrentPage(1); };
    const handleVisibleToFilterChange = (value: string) => {
        setVisibleToFilter(value === "all" ? "" : value);
        setCurrentPage(1);
    };
    const handleStatusFilterChange = (value: string) => {
        console.log("value", value);
        
        setStatusFilter(value === "all" ? "" : value);
        setCurrentPage(1);
    };

    const handleDelete = async (data: AnnouncementItem) => {
        await Swal.fire({
            title: t("announcement.delete_confirm_title"),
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
                    const response = await deleteAnnouncementApi(data._id);
                    if (response?.status == 2) {
                        Swal.fire(t("common.error"), response?.error?.error || t("common.failedToDelete"), "error");
                        return false;
                    }
                    Swal.fire(t("common.success"), t("announcement.delete_success"), "success");
                    queryClient.invalidateQueries(["announcement-create-list"]);
                    queryClient.invalidateQueries(["announcement-assign-list"]);
                    return true;
                } catch (error: any) {
                    Swal.fire(t("common.error"), error.message || t("common.failedToDelete"), "error");
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });
    };

    const handleStatusChange = async (data: AnnouncementItem) => {
        const isCurrentlyActive = data.status === 1;
        const confirmText = isCurrentlyActive
            ? t("announcement.deactivate_confirm")
            : t("announcement.activate_confirm");

        const result = await Swal.fire({
            title: t("announcement.delete_confirm_title"),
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
            const response = await updateAnnouncementStatusApi(data._id);
            if (response?.status == 2) {
                toast.error(response?.error?.error || t("announcement.status_update_error"));
                return;
            }
            toast.success(t("announcement.status_update_success"));
            queryClient.invalidateQueries(["announcement-create-list"]);
        } catch (error: any) {
            toast.error(error?.message || t("announcement.status_update_error"));
        }
    };

    const canAdd =
        isManagementUser &&
        (isAdmin ||
            (isSubAdmin && permissions.includes("admin_add_announcement")) ||
            isCompany ||
            (isSupervisor && permissions.includes("add_announcement")));

    const canEdit =
        isManagementUser &&
        (isAdmin ||
            (isSubAdmin && permissions.includes("admin_edit_announcement")) ||
            isCompany ||
            (isSupervisor && permissions.includes("edit_announcement")));

    const canDelete =
        isManagementUser &&
        (isAdmin ||
            (isSubAdmin && permissions.includes("admin_delete_announcement")) ||
            isCompany ||
            (isSupervisor && permissions.includes("delete_announcement")));

    const canUpdateStatus =
        isManagementUser &&
        (isAdmin ||
            (isSubAdmin && permissions.includes("admin_status_announcement")) ||
            isCompany ||
            (isSupervisor && permissions.includes("status_announcement")));

    const typeMap: Record<number | string, string> = {
        [UserType.COMPANY]: t("announcement.target_company"),
        [UserType.SITE_MANAGEMENT]: t("announcement.target_site_management") || t("announcement.target_site"),
        [UserType.SITE_SUPERVISOR]: t("announcement.target_site_supervisor"),
        [UserType.GUARD]: t("announcement.target_guard"),
        company: t("announcement.target_company"),
        site: t("announcement.target_site_management") || t("announcement.target_site"),
        site_management: t("announcement.target_site_management") || t("announcement.target_site"),
        site_supervisor: t("announcement.target_site_supervisor"),
        guard: t("announcement.target_guard"),
    };

    const getTargetAudience = (item: AnnouncementItem): string => {
        const isCompanyTarget =
            item.targetType === UserType.COMPANY || item.targetType === "company";
        if (!isCompanyTarget) return "-";

        const parts: string[] = [];
        if (item.targetOwner) {
            parts.push(t("announcement.company_owner"));
        }
        if (item.isAll === 1 || item.roleCodes?.includes("all")) {
            parts.push(t("announcement.all"));
        } else if (item.roleCodes?.length) {
            parts.push(...item.roleCodes);
        }
        return parts.length ? parts.join(", ") : "-";
    };

    const columns: ColumnDef<AnnouncementItem>[] = [
        {
            accessorKey: "id",
            header: t("announcement.id"),
            cell: ({ row }) => <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>,
        },
        {
            accessorKey: "title",
            header: t("announcement.title"),
            cell: ({ row }) => <TableTruncatedCell value={getDisplayText(row.original.title, "-", lng)} />,
        },
        {
            accessorKey: "description",
            header: t("announcement.description"),
            cell: ({ row }) => <TableTruncatedCell value={getDisplayText(row.original.description, "-", lng)} />,
        },
        ...(isManagementUser
            ? [
                {
                    id: "source",
                    header: t("announcement.source"),
                    cell: ({ row }: { row: { original: AnnouncementItem } }) => (
                        <span>{typeMap[row.original.targetType as string | number] || "-"}</span>
                    ),
                } as ColumnDef<AnnouncementItem>,
                {
                    id: "role",
                    header: t("announcement.target_audience"),
                    cell: ({ row }: { row: { original: AnnouncementItem } }) => {
                        const item = row.original;
                        return <span>{getTargetAudience(item)}</span>;
                    },
                } as ColumnDef<AnnouncementItem>,
            ]
            : []),
        {
            id: "status",
            header: t("announcement.status"),
            cell: ({ row }: { row: { original: AnnouncementItem } }) => {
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
        } as ColumnDef<AnnouncementItem>,
        {
            id: "actions",
            header: t("announcement.actions"),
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
                                <TooltipContent><p>{t("announcement.edit")}</p></TooltipContent>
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
                data={announcementData?.data || []}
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
                                    <SelectValue placeholder={t("announcement.select_source")} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectItem value="all">{t("announcement.all")}</SelectItem>
                                        <SelectItem value={String(UserType.COMPANY)}>{t("announcement.target_company")}</SelectItem>
                                        <SelectItem value={String(UserType.SITE_MANAGEMENT)}>{t("announcement.target_site_management") || t("announcement.target_site")}</SelectItem>
                                        <SelectItem value={String(UserType.SITE_SUPERVISOR)}>{t("announcement.target_site_supervisor")}</SelectItem>
                                        <SelectItem value={String(UserType.GUARD)}>{t("announcement.target_guard")}</SelectItem>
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
                                        <SelectItem value="all">{t("announcement.all")}</SelectItem>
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
                        <Button type="button" onClick={() => setAnnouncementModal(true)}>
                            <Plus className="mr-2 h-4 w-4" />
                            {t("announcement.add_announcement")}
                        </Button>
                    ) : null
                }
            />
            {announcementModal && (
                <AnnouncementModal
                    open={announcementModal}
                    close={handleModalClose}
                    editData={editData}
                    t={t}
                />
            )}
            {viewModal && (
                <AnnouncementViewModal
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

export default AnnouncementCreateList;
