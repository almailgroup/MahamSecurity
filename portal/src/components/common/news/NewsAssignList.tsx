"use client";

/**
 * NewsAssignList
 *
 * Company / Supervisor → /news/assign : card grid, edit/delete allowed
 * Site                 → /news/assign : card grid, view only (no add/edit/delete)
 */

import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { Edit, Trash2, EyeIcon, FileText, Calendar, Newspaper } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { getNewsList, deleteNewsApi } from "@/actions/newsAction";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import NewsModal from "@/modals/NewsModal";
import { NewsViewModal } from "@/modals/NewsViewModal";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { handleApiError } from "@/lib/validation";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import Swal from "sweetalert2";

type NewsItem = {
    _id: string;
    title: any; // can be { en, hi, ar, ur } object or plain string
    description: any;
    targetType?: string | number;
    roleCode?: string;
    roleCodes?: string[];
    isAll?: number;
    document?: any[];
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

// ─── Card ─────────────────────────────────────────────────────────────────────
const NewsCard = ({
    news, t, companyTimezone, onView, onEdit, onDelete, canEdit, canDelete, lng,
}: {
    news: NewsItem; t: (k: string) => string; companyTimezone: string; lng?: string;
    onView: (n: NewsItem) => void; onEdit: (n: NewsItem) => void; onDelete: (n: NewsItem) => void;
    canEdit: boolean; canDelete: boolean;
}) => {
    const createdAt = news.createdAt || news.date || news.updatedAt || "";

    return (
        <div className="bg-card border border-border rounded-xl p-4 space-y-3 hover:shadow-md transition-shadow h-full flex flex-col">
            <div className="flex items-start gap-2 min-w-0">
                <span className="flex-shrink-0 w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center mt-0.5">
                    <Newspaper className="w-4 h-4 text-primary" />
                </span>
                <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-foreground leading-5 break-words line-clamp-2">
                        {getDisplayText(news.title, "-", lng)}
                    </h3>
                </div>
            </div>
            <p className="text-sm text-muted-foreground leading-6 break-words whitespace-pre-wrap line-clamp-4 flex-1">
                {getDisplayText(news.description, "-", lng)}
            </p>
            {news.document && news.document.length > 0 && (
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span>{news.document.length} {t("incident_report.documents_attachments") || "Attachment(s)"}</span>
                </div>
            )}
            <div className="flex flex-wrap items-center justify-between border-t border-border pt-3 gap-2 mt-auto">
                {createdAt ? (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span className="break-words">{formatDateInTimezone(createdAt, companyTimezone, "DD MMM YYYY, hh:mm A")}</span>
                    </div>
                ) : <span />}
                <TooltipProvider>
                    <div className="flex items-center gap-1 ml-auto">
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button size="icon-sm" variant="lightPrimary" onClick={() => onView(news)}>
                                    <EyeIcon size={15} />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent><p>{t("task.view")}</p></TooltipContent>
                        </Tooltip>
                        {canEdit && (
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button size="icon-sm" variant="lightPrimary" onClick={() => onEdit(news)}>
                                        <Edit size={15} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent><p>{t("news.edit")}</p></TooltipContent>
                            </Tooltip>
                        )}
                        {canDelete && (
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button size="icon-sm" variant="lightDanger" onClick={() => onDelete(news)}>
                                        <Trash2 size={15} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent><p>{t("common.delete")}</p></TooltipContent>
                            </Tooltip>
                        )}
                    </div>
                </TooltipProvider>
            </div>
        </div>
    );
};

// ─── Card Grid ────────────────────────────────────────────────────────────────
const NewsCardGrid = ({
    news, t, companyTimezone, onView, onEdit, onDelete, canEdit, canDelete, isLoading, lng,
}: {
    news: NewsItem[]; t: (k: string) => string; companyTimezone: string; isLoading: boolean; lng?: string;
    onView: (n: NewsItem) => void; onEdit: (n: NewsItem) => void; onDelete: (n: NewsItem) => void;
    canEdit: boolean; canDelete: boolean;
}) => {
    if (isLoading) return <div className="flex justify-center items-center py-16"><Loading /></div>;
    if (!news.length) return (
        <div className="flex justify-center items-center py-16 text-muted-foreground text-sm">
            {t("common.data_not_found") || "No news found"}
        </div>
    );
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
            {news.map((item) => (
                <NewsCard
                    key={item._id} news={item} t={t} companyTimezone={companyTimezone} lng={lng}
                    onView={onView} onEdit={onEdit} onDelete={onDelete}
                    canEdit={canEdit} canDelete={canDelete}
                />
            ))}
        </div>
    );
};

// ─── Main ─────────────────────────────────────────────────────────────────────
const NewsAssignList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const [searchText, setSearchText] = useState("");
    const [committedSearch, setCommittedSearch] = useState("");
    const [newsModal, setNewsModal] = useState(false);
    const [viewModal, setViewModal] = useState(false);
    const [viewData, setViewData] = useState<NewsItem | null>(null);
    const [editData, setEditData] = useState<NewsItem | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [limit] = useState(12);
    const [total, setTotal] = useState(0);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const queryClient = useQueryClient();
    const companyTimezone = adminData?.attendanceTimezone || "";
    const userType = adminData?.userType;

    const isSite = userType === UserType.SITE_MANAGEMENT;
    const isCompany = userType === UserType.COMPANY;
    const isSupervisor = userType === UserType.COMPANY_ROLE;



    const { data: newsData, isLoading: isListLoading } = useQuery(
        useMemo(
            () => ["news-assign-list", committedSearch, currentPage, limit],
            [committedSearch, currentPage, limit]
        ),
        async () => {
            const params: any = {
                search: committedSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
                page: currentPage,
                limit,
                type: "assigned",
            };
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
    // onChange: only update the visible input value — no API call yet
    const handleInputChange = (value: string) => { setSearchText(value); };
    // onSearch (Enter / button click): commit the value → triggers API
    const handleCommitSearch = (value: string) => { setCommittedSearch(value); setCurrentPage(1); };
    // onClear: reset both states → triggers API with empty string
    const handleClearSearch = () => { setSearchText(""); setCommittedSearch(""); setCurrentPage(1); };

    const handleDelete = async (data: NewsItem) => {
        await Swal.fire({
            title: t("news.delete_confirm_title"),
            text: `"${getDisplayText(data.title)}"`,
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

    // Assign list should show view only; no edit/delete controls
    const canEdit = false;
    const canDelete = false;

    return (
        <>
            <div className="bg-background rounded-xl border border-border overflow-hidden">
                <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
                    <SearchInput
                        placeholder={t("common.search")}
                        value={searchText}
                        onChange={handleInputChange}
                        onSearch={handleCommitSearch}
                        onClear={handleClearSearch}
                        className="w-full max-w-xs"
                    />
                </div>
                <NewsCardGrid
                    news={newsData?.data || []}
                    t={t}
                    companyTimezone={companyTimezone}
                    onView={handleViewData}
                    onEdit={handleEditData}
                    onDelete={handleDelete}
                    canEdit={canEdit}
                    canDelete={canDelete}
                    isLoading={isListLoading}
                    lng={lng}
                />
                {total > limit && (
                    <div className="flex items-center justify-between px-4 py-3 border-t border-border text-sm text-muted-foreground">
                        <span>{t("common.total") || "Total"}: {total}</span>
                        <div className="flex gap-2">
                            <Button variant="outline" size="sm" disabled={currentPage === 1} onClick={() => handlePageChange(currentPage - 1)}>
                                {t("common.previous") || "Previous"}
                            </Button>
                            <span className="flex items-center px-2">{currentPage} / {Math.ceil(total / limit)}</span>
                            <Button variant="outline" size="sm" disabled={currentPage >= Math.ceil(total / limit)} onClick={() => handlePageChange(currentPage + 1)}>
                                {t("common.next") || "Next"}
                            </Button>
                        </div>
                    </div>
                )}
            </div>
            {newsModal && <NewsModal open={newsModal} close={handleModalClose} editData={editData} t={t} />}
            {viewModal && <NewsViewModal open={viewModal} close={handleViewModalClose} news={viewData} t={t} />}
        </>
    );
};

export default NewsAssignList;
