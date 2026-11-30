"use client";

/**
 * AnnouncementAssignList
 *
 * Company / Supervisor → /announcement/assign : card grid, view only
 * Site                 → /announcement/assign : card grid, view only
 */

import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { EyeIcon, FileText, Calendar, Megaphone } from "lucide-react";
import { useContext, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { getAnnouncementList } from "@/actions/announcementAction";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { AnnouncementViewModal } from "@/modals/AnnouncementViewModal";
import { useAuthStore } from "@/hooks/useAuthStore";
import { handleApiError } from "@/lib/validation";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { SocketContext } from "@/context/SocketProvider";

type AnnouncementItem = {
    _id: string;
    title: any;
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

// ─── Card ─────────────────────────────────────────────────────────────────────
const AnnouncementCard = ({
    announcement, t, companyTimezone, onView, lng,
}: {
    announcement: AnnouncementItem; t: (k: string) => string; companyTimezone: string; lng?: string;
    onView: (n: AnnouncementItem) => void;
}) => {
    const createdAt = announcement.createdAt || announcement.date || announcement.updatedAt || "";

    return (
        <div className="bg-card border border-border rounded-xl p-4 space-y-3 hover:shadow-md transition-shadow h-full flex flex-col">
            <div className="flex items-start gap-2 min-w-0">
                <span className="flex-shrink-0 w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center mt-0.5">
                    <Megaphone className="w-4 h-4 text-primary" />
                </span>
                <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-foreground leading-5 break-words line-clamp-2">
                        {getDisplayText(announcement.title, "-", lng)}
                    </h3>
                </div>
            </div>
            <p className="text-sm text-muted-foreground leading-6 break-words whitespace-pre-wrap line-clamp-4 flex-1">
                {getDisplayText(announcement.description, "-", lng)}
            </p>
            {announcement.document && announcement.document.length > 0 && (
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span>{announcement.document.length} {t("incident_report.documents_attachments") || "Attachment(s)"}</span>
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
                                <Button size="icon-sm" variant="lightPrimary" onClick={() => onView(announcement)}>
                                    <EyeIcon size={15} />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent><p>{t("task.view")}</p></TooltipContent>
                        </Tooltip>
                    </div>
                </TooltipProvider>
            </div>
        </div>
    );
};

// ─── Card Grid ────────────────────────────────────────────────────────────────
const AnnouncementCardGrid = ({
    announcements, t, companyTimezone, onView, isLoading, lng,
}: {
    announcements: AnnouncementItem[]; t: (k: string) => string; companyTimezone: string; isLoading: boolean; lng?: string;
    onView: (n: AnnouncementItem) => void;
}) => {
    if (isLoading) return <div className="flex justify-center items-center py-16"><Loading /></div>;
    if (!announcements.length) return (
        <div className="flex justify-center items-center py-16 text-muted-foreground text-sm">
            {t("common.data_not_found") || "No announcements found"}
        </div>
    );
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
            {announcements.map((item) => (
                <AnnouncementCard
                    key={item._id} announcement={item} t={t} companyTimezone={companyTimezone} lng={lng}
                    onView={onView}
                />
            ))}
        </div>
    );
};

// ─── Main ─────────────────────────────────────────────────────────────────────
const AnnouncementAssignList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const [searchText, setSearchText] = useState("");
    const [committedSearch, setCommittedSearch] = useState("");
    const [viewModal, setViewModal] = useState(false);
    const [viewData, setViewData] = useState<AnnouncementItem | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [limit] = useState(12);
    const [total, setTotal] = useState(0);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone || "";
    const queryClient = useQueryClient();
    const { chatClient, connected } = useContext(SocketContext);

    // ── Real-time socket updates ─────────────────────────────────────────────
    useEffect(() => {
        if (!connected || !chatClient) return;
        const handleAnnouncementUpdate = (payload: any) => {
            const { action } = payload;
            if (action === "deleted") {
                // Remove deleted item from cache immediately
                queryClient.invalidateQueries(["announcement-assign-list"]);
            } else {
                // created or updated — refetch list
                queryClient.invalidateQueries(["announcement-assign-list"]);
            }
        };
        chatClient.on("announcementUpdate", handleAnnouncementUpdate);
        return () => {
            chatClient.off("announcementUpdate", handleAnnouncementUpdate);
        };
    }, [connected, chatClient, queryClient]);

    const { data: announcementData, isLoading: isListLoading } = useQuery(
        useMemo(
            () => ["announcement-assign-list", committedSearch, currentPage, limit],
            [committedSearch, currentPage, limit]
        ),
        async () => {
            const params: any = {
                search: committedSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
                page: currentPage,
                limit,
                type: "assigned",
            };
            const response = await getAnnouncementList(params);
            if (response?.status == 2) handleApiError(response);
            setTotal(response.meta?.total ?? 0);
            return response;
        },
        { enabled: true, refetchOnWindowFocus: false, keepPreviousData: true }
    );

    const handleViewModalClose = () => { setViewModal(false); setViewData(null); };
    const handleViewData = (data: AnnouncementItem) => { setViewModal(true); setViewData(data); };
    const handlePageChange = (page: number) => setCurrentPage(page);
    // onChange: only update the visible input value — no API call yet
    const handleInputChange = (value: string) => { setSearchText(value); };
    // onSearch (Enter / button click): commit the value → triggers API
    const handleCommitSearch = (value: string) => { setCommittedSearch(value); setCurrentPage(1); };
    // onClear: reset both states → triggers API with empty string
    const handleClearSearch = () => { setSearchText(""); setCommittedSearch(""); setCurrentPage(1); };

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
                <AnnouncementCardGrid
                    announcements={announcementData?.data || []}
                    t={t}
                    companyTimezone={companyTimezone}
                    onView={handleViewData}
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
            {viewModal && (
                <AnnouncementViewModal
                    open={viewModal}
                    close={handleViewModalClose}
                    announcement={viewData}
                    t={t}
                />
            )}
        </>
    );
};

export default AnnouncementAssignList;
