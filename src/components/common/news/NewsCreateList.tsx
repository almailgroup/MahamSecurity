"use client";

/**
 * NewsCreateList
 *
 * Admin / SubAdmin / Company → management listing (create/edit/delete, filters, status)
 * Other roles              → view-only assigned news listing
 */

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Edit, Plus, Trash2, EyeIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { getNewsList, deleteNewsApi, updateNewsStatusApi } from "@/actions/newsAction";
import { roleTemplateList } from "@/actions/roleAction";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import NewsModal from "@/modals/NewsModal";
import { NewsViewModal } from "@/modals/NewsViewModal";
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

type NewsItem = {
    _id: string;
    title: any;
    description: any;
    targetType?: string | number;
    roleCode?: string;
    roleCodes?: string[];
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

const NewsCreateList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const [searchText, setSearchText] = useState("");
    const [visibleToFilter, setVisibleToFilter] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [newsModal, setNewsModal] = useState(false);
    const [viewModal, setViewModal] = useState(false);
    const [viewData, setViewData] = useState<NewsItem | null>(null);
    const [editData, setEditData] = useState<NewsItem | null>(null);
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
    const isSupervisor = userType === UserType.SUPERVISOR;

    const isManagementUser =
        isAdmin ||
        (isSubAdmin && (
            permissions.includes("admin_news_create_list") ||
            permissions.includes("admin_add_news") ||
            permissions.includes("admin_edit_news") ||
            permissions.includes("admin_delete_news") ||
            permissions.includes("admin_status_news")
        )) ||
        isCompany ||
        (isSupervisor && (
            permissions.includes("news_create_list") ||
            permissions.includes("add_news") ||
            permissions.includes("edit_news") ||
            permissions.includes("delete_news") ||
            permissions.includes("status_news")
        ));
    const isViewOnly = !isManagementUser;

    const listType = isViewOnly ? "assigned" : "created";

    const { data: newsData, isFetching } = useQuery(
        useMemo(
            () => ["news-create-list", searchText, currentPage, limit, listType, visibleToFilter, statusFilter],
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
            const response = await getNewsList(params);
            if (response?.status == 2) handleApiError(response);
            setTotal(response.meta?.total ?? 0);
            return response;
        },
        { enabled: true, refetchOnWindowFocus: false, keepPreviousData: true }
    );

    const { data: rolesResponse } = useQuery(
        ["role-templates"],
        async () => {
            const response = await roleTemplateList();
            if (response?.status === 2) return [];
            return response?.data || [];
        },
        { enabled: true, refetchOnWindowFocus: false }
    );
    const roles = rolesResponse || [];

    const handleModalClose = () => { setNewsModal(false); setEditData(null); };
    const handleViewModalClose = () => { setViewModal(false); setViewData(null); };
    const handleEditData = (data: NewsItem) => { setNewsModal(true); setEditData(data); };
    const handleViewData = (data: NewsItem) => { setViewModal(true); setViewData(data); };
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

    const handleDelete = async (data: NewsItem) => {
        await Swal.fire({
            title: t("news.delete_confirm_title"),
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
                    const response = await deleteNewsApi(data._id);
                    if (response?.status == 2) {
                        Swal.fire(t("common.error"), response?.error?.error || t("common.failedToDelete"), "error");
                        return false;
                    }
                    Swal.fire(t("common.success"), t("news.delete_success"), "success");
                    queryClient.invalidateQueries(["news-create-list"]);
                    queryClient.invalidateQueries(["news-assign-list"]);
                    return true;
                } catch (error: any) {
                    Swal.fire(t("common.error"), error.message || t("common.failedToDelete"), "error");
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });
    };

    const handleStatusChange = async (data: NewsItem) => {
        const isCurrentlyActive = data.status === 1;
        const confirmText = isCurrentlyActive
            ? t("news.deactivate_confirm")
            : t("news.activate_confirm");

        const result = await Swal.fire({
            title: t("news.delete_confirm_title"),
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
            const response = await updateNewsStatusApi(data._id);
            if (response?.status == 2) {
                toast.error(response?.error?.error || t("news.status_update_error"));
                return;
            }
            toast.success(t("news.status_update_success"));
            queryClient.invalidateQueries(["news-create-list"]);
        } catch (error: any) {
            toast.error(error?.message || t("news.status_update_error"));
        }
    };

    const canAdd =
        isManagementUser &&
        (isAdmin ||
            (isSubAdmin && permissions.includes("admin_add_news")) ||
            isCompany ||
            (isSupervisor && permissions.includes("add_news")));

    const canEdit =
        isManagementUser &&
        (isAdmin ||
            (isSubAdmin && permissions.includes("admin_edit_news")) ||
            isCompany ||
            (isSupervisor && permissions.includes("edit_news")));

    const canDelete =
        isManagementUser &&
        (isAdmin ||
            (isSubAdmin && permissions.includes("admin_delete_news")) ||
            isCompany ||
            (isSupervisor && permissions.includes("delete_news")));

    const canUpdateStatus =
        isManagementUser &&
        (isAdmin ||
            (isSubAdmin && permissions.includes("admin_status_news")) ||
            isCompany ||
            (isSupervisor && permissions.includes("status_news")));

    const typeMap: Record<number | string, string> = {
        [UserType.COMPANY]: t("news.target_company"),
        [UserType.SITES]: t("news.target_site"),
        [UserType.GUARD]: t("news.target_guard"),
        company: t("news.target_company"),
        site: t("news.target_site"),
        guard: t("news.target_guard"),
    };

    const getRoleNames = (roleCodes: string[] | undefined): string => {
        if (!roleCodes?.length) return "-";
        const names = roleCodes.map((code: string) => {
            const role = roles.find((r: any) => r.roleCode === code);
            return role?.roleCodesWithDefaultName || role?.defaultName || code.toUpperCase();
        });
        return names.join(", ");
    };

    const columns: ColumnDef<NewsItem>[] = [
        {
            accessorKey: "id",
            header: t("news.id"),
            cell: ({ row }) => <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>,
        },
        {
            accessorKey: "title",
            header: t("news.title"),
            cell: ({ row }) => <TableTruncatedCell value={getDisplayText(row.original.title, "-", lng)} />,
        },
        {
            accessorKey: "description",
            header: t("news.description"),
            cell: ({ row }) => <TableTruncatedCell value={getDisplayText(row.original.description, "-", lng)} />,
        },
        ...(isManagementUser
            ? [
                {
                    id: "source",
                    header: t("news.source"),
                    cell: ({ row }: { row: { original: NewsItem } }) => (
                        <span>{typeMap[row.original.targetType as string | number] || "-"}</span>
                    ),
                } as ColumnDef<NewsItem>,
                {
                    id: "role",
                    header: t("news.role"),
                    cell: ({ row }: { row: { original: NewsItem } }) => {
                        const item = row.original;
                        return <span>{getRoleNames(item.roleCodes)}</span>;
                    },
                } as ColumnDef<NewsItem>,
            ]
            : []),
        {
            id: "status",
            header: t("news.status"),
            cell: ({ row }: { row: { original: NewsItem } }) => {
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
        } as ColumnDef<NewsItem>,
        {
            id: "actions",
            header: t("news.actions"),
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
                                <TooltipContent><p>{t("news.edit")}</p></TooltipContent>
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
                data={newsData?.data || []}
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
                isLoading={isFetching}
                loadingComponent={<Loading />}
                headerFilters={
                    isManagementUser ? (
                        <>
                            <Select
                                value={visibleToFilter || undefined}
                                onValueChange={handleVisibleToFilterChange}
                            >
                                <SelectTrigger className="input-class text-muted w-[160px] h-10 text-sm">
                                    <SelectValue placeholder={t("news.select_source")} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectItem value="all">{t("news.all")}</SelectItem>
                                        <SelectItem value={String(UserType.COMPANY)}>{t("news.target_company")}</SelectItem>
                                        <SelectItem value={String(UserType.SITES)}>{t("news.target_site")}</SelectItem>
                                        <SelectItem value={String(UserType.GUARD)}>{t("news.target_guard")}</SelectItem>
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
                                        <SelectItem value="all">{t("news.all")}</SelectItem>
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
                        <Button type="button" onClick={() => setNewsModal(true)}>
                            <Plus className="mr-2 h-4 w-4" />
                            {t("news.add_news")}
                        </Button>
                    ) : null
                }
            />
            {newsModal && <NewsModal open={newsModal} close={handleModalClose} editData={editData} t={t} />}
            {viewModal && <NewsViewModal open={viewModal} close={handleViewModalClose} news={viewData} t={t} showAllLanguages={true} />}
        </>
    );
};

export default NewsCreateList;
