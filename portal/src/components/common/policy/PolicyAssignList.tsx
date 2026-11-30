"use client";

/**
 * PolicyAssignList
 *
 * Company / Supervisor → /policy/assign : card grid, view only
 * Site                 → /policy/assign : card grid, view only
 */

import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { EyeIcon, FileText, Calendar, User } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { getPolicyList } from "@/actions/policyAction";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { PolicyViewModal } from "@/modals/PolicyViewModal";
import { useAuthStore } from "@/hooks/useAuthStore";
import { handleApiError } from "@/lib/validation";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import LeavePolicyIcon from "../../icons/sidebar/LeavePolicyIcon";

type PolicyItem = {
    _id: string;
    title: any;
    description: any;
    targetType?: string | number;
    roleCode?: string;
    roleCodes?: string[];
    isAll?: number;
    documents?: any[];
    createdAt?: string;
    date?: string;
    updatedAt?: string;
    createdBy?: any;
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
const PolicyCard = ({
    policy, t, companyTimezone, onView, lng,
}: {
    policy: PolicyItem; t: (k: string) => string; companyTimezone: string; lng?: string;
    onView: (n: PolicyItem) => void;
}) => {
    const createdAt = policy.createdAt || policy.date || policy.updatedAt || "";
    const creatorName =
        policy.createdBy?.name ||
        policy.createdBy?.companyName ||
        policy.createdBy?.companyDetails?.companyName ||
        (typeof policy.createdBy === "string" ? policy.createdBy : null) ||
        null;

    return (
        <div className="bg-card border border-border rounded-xl p-4 space-y-3 hover:shadow-md transition-shadow h-full flex flex-col">
            <div className="flex items-start gap-2 min-w-0">
                <span className="flex-shrink-0 w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center mt-0.5">
                    <LeavePolicyIcon className="w-4 h-4 text-primary" />
                </span>
                <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-foreground leading-5 break-words line-clamp-2">
                        {getDisplayText(policy.title, "-", lng)}
                    </h3>
                    {creatorName && (
                        <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
                            <User className="w-3 h-3 shrink-0" />
                            <span className="truncate">{creatorName}</span>
                        </div>
                    )}
                </div>
            </div>
            <p className="text-sm text-muted-foreground leading-6 break-words whitespace-pre-wrap line-clamp-4 flex-1">
                {getDisplayText(policy.description, "-", lng)}
            </p>
            {policy.documents && policy.documents.length > 0 && (
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span>{policy.documents.length} {t("incident_report.documents_attachments") || "Attachment(s)"}</span>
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
                                <Button size="icon-sm" variant="lightPrimary" onClick={() => onView(policy)}>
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
const PolicyCardGrid = ({
    policies, t, companyTimezone, onView, isLoading, lng,
}: {
    policies: PolicyItem[]; t: (k: string) => string; companyTimezone: string; isLoading: boolean; lng?: string;
    onView: (n: PolicyItem) => void;
}) => {
    if (isLoading) return <div className="flex justify-center items-center py-16"><Loading /></div>;
    if (!policies.length) return (
        <div className="flex justify-center items-center py-16 text-muted-foreground text-sm">
            {t("common.data_not_found") || "No policies found"}
        </div>
    );
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
            {policies.map((item) => (
                <PolicyCard
                    key={item._id} policy={item} t={t} companyTimezone={companyTimezone} lng={lng}
                    onView={onView}
                />
            ))}
        </div>
    );
};

// ─── Main ─────────────────────────────────────────────────────────────────────
const PolicyAssignList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const [searchText, setSearchText] = useState("");
    const [committedSearch, setCommittedSearch] = useState("");
    const [viewModal, setViewModal] = useState(false);
    const [viewData, setViewData] = useState<PolicyItem | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [limit] = useState(12);
    const [total, setTotal] = useState(0);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone || "";

    const { data: policyData, isLoading: isListLoading } = useQuery(
        useMemo(
            () => ["policy-assign-list", committedSearch, currentPage, limit],
            [committedSearch, currentPage, limit]
        ),
        async () => {
            const params: any = {
                search: committedSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
                page: currentPage,
                limit,
                type: "assigned",
            };
            const response = await getPolicyList(params);
            if (response?.status == 2) handleApiError(response);
            setTotal(response.meta?.total ?? 0);
            return response;
        },
        { enabled: true, refetchOnWindowFocus: false, keepPreviousData: true }
    );

    const handleViewModalClose = () => { setViewModal(false); setViewData(null); };
    const handleViewData = (data: PolicyItem) => { setViewModal(true); setViewData(data); };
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
                <PolicyCardGrid
                    policies={policyData?.data || []}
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
                <PolicyViewModal
                    open={viewModal}
                    close={handleViewModalClose}
                    announcement={viewData}
                    t={t}
                />
            )}
        </>
    );
};

export default PolicyAssignList;
