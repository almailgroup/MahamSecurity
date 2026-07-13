"use client";

/**
 * NewsCreateList
 *
 * Admin / SubAdmin  → /news          : DataTable with company filter + Add/Edit/Delete
 * Company / Supervisor → /news/create: Card grid with Add/Edit/Delete
 */

import { Button } from "@/components/ui/button";
import { Edit, Plus, Trash2, EyeIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { getNewsList, deleteNewsApi } from "@/actions/newsAction";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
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

type NewsItem = {
    _id: string;
    title: any; // can be { en, hi, ar, ur } object or plain string (legacy)
    description: any;
    targetType?: string | number;
    roleCode?: string;
    roleCodes?: string[];
    isAll?: number;
    documents?: any[];
    createdAt?: string;
    date?: string;
    updatedAt?: string;
};

// Strip HTML tags to get plain text (for ReactQuill content)
const stripHtml = (html: string): string =>
    html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();

// Helper to get display text from multilingual field using the active UI language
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

// ─── Main ─────────────────────────────────────────────────────────────────────
const NewsCreateList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const [searchText, setSearchText] = useState("");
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

    const isAdmin = [UserType.ADMIN, UserType.SUB_ADMIN].includes(userType);
    const isCompany = userType === UserType.COMPANY;
    const isSupervisor = userType === UserType.SUPERVISOR;

    const { data: newsData, isFetching } = useQuery(
        useMemo(
            () => ["news-create-list", searchText, currentPage, limit],
            [searchText, currentPage, limit]
        ),
        async () => {
            const params: any = { search: searchText, page: currentPage, limit, type: "created" };
            const response = await getNewsList(params);
            if (response?.status == 2) handleApiError(response);
            setTotal(response.meta?.total ?? 0);
            return response;
        },
        { enabled: true, refetchOnWindowFocus: false, keepPreviousData: true }
    );

    const handleModalClose = () => { setNewsModal(false); setEditData(null); };
    const handleViewModalClose = () => { setViewModal(false); setViewData(null); };
    const handleEditData = (data: NewsItem) => { setNewsModal(true); setEditData(data); };
    const handleViewData = (data: NewsItem) => { setViewModal(true); setViewData(data); };
    const handlePageChange = (page: number) => setCurrentPage(page);
    const handleLimitChange = (newLimit: number) => setLimit(newLimit);
    const handleSearch = (value: string) => { setSearchText(value); setCurrentPage(1); };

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

    const canAdd =
        [UserType.ADMIN].includes(userType) ||
        ([UserType.SUB_ADMIN].includes(userType) && permissions.includes("admin_news_add")) ||
        isCompany ||
        (isSupervisor && permissions.includes("news_add"));

    const canEdit =
        [UserType.ADMIN].includes(userType) ||
        ([UserType.SUB_ADMIN].includes(userType) && permissions.includes("admin_news_update")) ||
        isCompany ||
        (isSupervisor && permissions.includes("news_update"));

    const canDelete =
        [UserType.ADMIN].includes(userType) ||
        ([UserType.SUB_ADMIN].includes(userType) && permissions.includes("admin_news_delete")) ||
        isCompany ||
        (isSupervisor && permissions.includes("news_delete"));

    const typeMap: Record<number | string, string> = {
        [UserType.COMPANY]: t("news.target_company"),
        [UserType.SITES]: t("news.target_site"),
        [UserType.GUARD]: t("news.target_guard"),
        company: t("news.target_company"),
        site: t("news.target_site"),
        guard: t("news.target_guard"),
    };

    // ── Admin: DataTable ──────────────────────────────────────────────────────
    if (isAdmin) {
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
            {
                id: "source",
                header: t("news.source"),
                cell: ({ row }) => <span>{typeMap[row.original.targetType as any] || "-"}</span>,
            },
            {
                id: "role",
                header: t("news.role"),
                cell: ({ row }) => {
                    const item = row.original;
                    if (item.isAll == 1) return <span>{t("news.all") || "All"}</span>;
                    if (item.roleCodes?.length) return <span>{item.roleCodes.join(", ")}</span>;
                    if (item.roleCode) return <span>{item.roleCode}</span>;
                    return <span>-</span>;
                },
            },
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
                {viewModal && <NewsViewModal open={viewModal} close={handleViewModalClose} news={viewData} t={t} />}
            </>
        );
    }

    // ── Company / Supervisor: DataTable ──────────────────────────────────────
    const companyColumns: ColumnDef<NewsItem>[] = [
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
        {
            id: "source",
            header: t("news.source"),
            cell: ({ row }) => <span>{typeMap[row.original.targetType as any] || "-"}</span>,
        },
        {
            id: "role",
            header: t("news.role"),
            cell: ({ row }) => {
                const item = row.original;
                if (item.isAll == 1) return <span>{t("news.all") || "All"}</span>;
                if (item.roleCodes?.length) return <span>{item.roleCodes.join(", ")}</span>;
                if (item.roleCode) return <span>{item.roleCode}</span>;
                return <span>-</span>;
            },
        },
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
                columns={companyColumns}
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
            {viewModal && <NewsViewModal open={viewModal} close={handleViewModalClose} news={viewData} t={t} />}
        </>
    );
};

export default NewsCreateList;
