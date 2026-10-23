"use client";

import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { EyeIcon, ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DataTable } from "@/components/common/tables/DataTable";
import Loading from "@/components/common/loader";
import { getFeedbacksApi } from "@/actions/feedbackAction";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import { handleApiError } from "@/lib/validation";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { IncidentReportViewAttachments } from "@/components/common/incident-report/incidentReportDocuments";

// ─── Types ────────────────────────────────────────────────────────────────────

type FeedbackUser = {
    _id: string;
    name: string;
    email?: string;
    mobile?: string;
};

type FeedbackItem = {
    _id: string;
    topic?: number;
    rating?: number;
    description: string;
    date?: string;
    createdAt?: string;
    updatedAt?: string;
    userType?: number;
    userId?: FeedbackUser;
    createdBy?: FeedbackUser;
    adminName?: string | null;
    guardName?: string | null;
    siteName?: string | null;
    companyName?: string | null;
    document?: Array<{
        _id?: string;
        name: string;
        fileUrl?: string;
        url?: string;
        path?: string;
        type?: string;
        fileType?: string;
    }>;
};

const resolveFeedbackCreatedAt = (fb: FeedbackItem): string =>
    fb.createdAt || fb.date || fb.updatedAt || "";

const resolveFeedbackNameByType = (fb: FeedbackItem, feedbackApiUserType: number): string => {
    const nameFromUser = fb.createdBy?.name || fb.userId?.name || "-";
    if (feedbackApiUserType === UserType.GUARD) return fb.guardName || nameFromUser;
    if (feedbackApiUserType === UserType.SITE_MANAGEMENT) return fb.siteName || nameFromUser;
    if (feedbackApiUserType === UserType.COMPANY) return fb.companyName || nameFromUser;
    return nameFromUser;
};

const resolveFeedbackTopic = (topic: number | undefined, t: any): string => {
    switch (topic) {
        case 1:
            return t("feedback.topic_feature") || "Feature";
        case 2:
            return t("feedback.topic_suggestion") || "Suggestion";
        case 3:
            return t("feedback.topic_bug") || "Bug";
        case 4:
            return t("feedback.topic_other") || "Other";
        default:
            return "-";
    }
};

const resolveFeedbackNameLabel = (feedbackApiUserType: number, t: (key: string) => string): string => {
    if (feedbackApiUserType === UserType.GUARD) return t("notes.guard_name") || "Employee Name";
    if (feedbackApiUserType === UserType.SITE_MANAGEMENT) return t("notes.site_management") || t("notes.site_name") || "Site Management";
    if (feedbackApiUserType === UserType.COMPANY) return t("notes.company_name") || "Company Name";
    return t("notes.employee_name");
};

// ─── Detail Row ───────────────────────────────────────────────────────────────

const FeedbackDetailRow = ({
    label,
    value,
}: {
    label: string;
    value: React.ReactNode;
}) => (
    <div className="space-y-1">
        <p className="text-sm font-bold text-foreground">{label}</p>
        <div className="text-sm text-muted-foreground break-words whitespace-pre-wrap">{value}</div>
    </div>
);

// ─── Rating Emoji map ─────────────────────────────────────────────────────────

const RATING_EMOJI: Record<number, string> = { 1: "😢", 2: "😞", 3: "😐", 4: "🙂", 5: "😄" };
const RATING_LABEL: Record<number, string> = { 1: "Very Bad", 2: "Bad", 3: "Neutral", 4: "Good", 5: "Excellent" };

// ─── View Details ─────────────────────────────────────────────────────────────

const FeedbackViewDetails = ({
    feedback,
    t,
    companyTimezone,
    feedbackApiUserType,
}: {
    feedback: FeedbackItem;
    t: (key: string) => string;
    companyTimezone: string;
    feedbackApiUserType: number;
}) => {
    const createdAt = resolveFeedbackCreatedAt(feedback);
    const resolvedName = resolveFeedbackNameByType(feedback, feedbackApiUserType);
    const nameLabel = resolveFeedbackNameLabel(feedbackApiUserType, t);
    const resolvedUser = feedback.createdBy || feedback.userId;

    return (
        <div className="space-y-5">
            {/* Name */}
            {resolvedName !== "-" && (
                <FeedbackDetailRow label={nameLabel} value={resolvedName} />
            )}

            {/* Email + Mobile — side by side if both exist */}
            {(resolvedUser?.email || resolvedUser?.mobile) && (
                <div className="grid grid-cols-2 gap-4">
                    {resolvedUser?.email && (
                        <FeedbackDetailRow label={t("notes.email") || "Email"} value={resolvedUser.email} />
                    )}
                    {resolvedUser?.mobile && (
                        <FeedbackDetailRow label={t("notes.mobile") || "Mobile"} value={resolvedUser.mobile} />
                    )}
                </div>
            )}

            {/* Topic + Rating — side by side */}
            <div className="grid grid-cols-2 gap-4">
                <FeedbackDetailRow
                    label={t("feedback.topic") || "Topic"}
                    value={resolveFeedbackTopic(feedback.topic, t)}
                />
                {feedback.rating && (
                    <FeedbackDetailRow
                        label={t("feedback.satisfaction") || "Satisfaction"}
                        value={
                            <span className="flex items-center gap-1.5">
                                <span className="text-base leading-none">{RATING_EMOJI[feedback.rating]}</span>
                                <span>{RATING_LABEL[feedback.rating] || "-"}</span>
                            </span>
                        }
                    />
                )}
            </div>

            {/* Description */}
            <FeedbackDetailRow
                label={t("feedback.description") || "Description"}
                value={feedback.description?.trim() ? feedback.description : "-"}
            />

            {/* Date */}
            <FeedbackDetailRow
                label={t("notes.date_created") || "Date Created"}
                value={
                    createdAt
                        ? formatDateInTimezone(createdAt, companyTimezone, "DD MMM YYYY, hh:mm A")
                        : "-"
                }
            />

            {/* Attachments */}
            {feedback.document && feedback.document.length > 0 && (
                <div className="space-y-2">
                    <p className="text-sm font-bold text-foreground">
                        {t("incident_report.documents_attachments") || "Documents"}
                    </p>
                    <IncidentReportViewAttachments
                        documents={feedback.document as any}
                        t={t}
                        inline
                    />
                </div>
            )}
        </div>
    );
};

// ─── View Modal ───────────────────────────────────────────────────────────────

const FeedbackViewModal = ({
    open,
    close,
    feedback,
    t,
    companyTimezone,
    feedbackApiUserType,
}: {
    open: boolean;
    close: () => void;
    feedback: FeedbackItem | null;
    t: (key: string) => string;
    companyTimezone: string;
    feedbackApiUserType: number;
}) => {
    if (!open || !feedback) return null;
    return (
        <Dialog open={open} onOpenChange={close}>
            <DialogContent className="max-h-[100dvh] sm:max-h-[90vh] flex flex-col overflow-hidden p-0 sm:max-w-lg">
                <DialogHeader className="px-5 pt-5 pb-4 border-b border-border flex-shrink-0">
                    <DialogTitle className="text-base font-semibold">
                        {t("feedback.feedback_details") || "Feedback Details"}
                    </DialogTitle>
                </DialogHeader>
                <div className="overflow-y-auto flex-1 px-5 pb-5 pt-4 custom-scrollbar">
                    <FeedbackViewDetails
                        feedback={feedback}
                        t={t}
                        companyTimezone={companyTimezone}
                        feedbackApiUserType={feedbackApiUserType}
                    />
                </div>
            </DialogContent>
        </Dialog>
    );
};

// ─── Main Component ───────────────────────────────────────────────────────────

export default function AdminFeedbackList({
    t,
    lng,
    feedbackApiUserType,
}: {
    t: (key: string) => string;
    lng: string;
    feedbackApiUserType: number;
}) {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone ?? "";

    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [topicFilter, setTopicFilter] = useState<string>("all");
    const [ratingFilter, setRatingFilter] = useState<string>("all");
    const [viewFeedback, setViewFeedback] = useState<FeedbackItem | null>(null);
    const [openViewModal, setOpenViewModal] = useState(false);

    const { data: listData, isLoading: isListLoading, isError } = useQuery(
        useMemo(
            () => ["admin-feedback-list", feedbackApiUserType, currentPage, limit, searchText, topicFilter, ratingFilter],
            [feedbackApiUserType, currentPage, limit, searchText, topicFilter, ratingFilter]
        ),
        async () => {
            const response = await getFeedbacksApi({
                page: currentPage,
                limit,
                search: searchText || undefined,
                userType: feedbackApiUserType,
                topic: topicFilter !== "all" ? Number(topicFilter) : undefined,
                rating: ratingFilter !== "all" ? Number(ratingFilter) : undefined,
            });
            if (response?.status === 2) {
                handleApiError(response);
                setTotal(0);
                return [];
            }
            setTotal(response?.meta?.total ?? 0);
            const raw = (response?.data as FeedbackItem[]) ?? [];
            return raw.map((item) => ({
                ...item,
                _resolvedName: resolveFeedbackNameByType(item, feedbackApiUserType),
            }));
        },
        {
            enabled: !!adminData,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    const columns: ColumnDef<FeedbackItem>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }: any) => (
                <div>{convertToArabicNumerals(String(row.index + 1 + limit * (currentPage - 1)), lng)}</div>
            ),
        },
        {
            accessorKey: "name",
            header: resolveFeedbackNameLabel(feedbackApiUserType, t),
            cell: ({ row }: any) => (
                <div>{resolveFeedbackNameByType(row.original, feedbackApiUserType)}</div>
            ),
        },
        {
            accessorKey: "topic",
            header: t("feedback.topic") || "Topic",
            cell: ({ row }: any) => {
                const value = resolveFeedbackTopic(row.original.topic, t);
                return <div>{value}</div>;
            },
        },
        {
            accessorKey: "rating",
            header: t("feedback.satisfaction") || "Satisfaction",
            cell: ({ row }: any) => {
                const rating = row.original.rating;
                if (!rating) return <div>-</div>;
                return (
                    <div className="flex items-center gap-1.5">
                        <span className="text-lg leading-none">{RATING_EMOJI[rating] || "-"}</span>
                        <span className="text-sm">{RATING_LABEL[rating] || "-"}</span>
                    </div>
                );
            },
        },
        {
            accessorKey: "description",
            header: t("feedback.description"),
            cell: ({ row }: any) => {
                const value = row.original.description || "-";
                const truncated = value.length > 50 ? `${value.slice(0, 50)}...` : value;
                return <div title={value}>{truncated}</div>;
            },
        },
        {
            accessorKey: "createdAt",
            header: t("notes.created_at"),
            cell: ({ row }: any) => {
                const value = resolveFeedbackCreatedAt(row.original);
                return value
                    ? formatDateInTimezone(value, companyTimezone, "DD MMM YYYY, hh:mm A")
                    : "-";
            },
        },
        {
            id: "actions",
            header: t("general_module.action"),
            cell: ({ row }: any) => (
                <TooltipProvider>
                    <div className="flex items-center gap-2">
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    size="icon-sm"
                                    variant="lightSecondary"
                                    onClick={() => {
                                        setViewFeedback(row.original);
                                        setOpenViewModal(true);
                                    }}
                                >
                                    <EyeIcon size={20} />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                                <p>{t("general_module.view")}</p>
                            </TooltipContent>
                        </Tooltip>
                    </div>
                </TooltipProvider>
            ),
        },
    ];

    return (
        <>
            {isListLoading ? (
                <Loading />
            ) : (
                <DataTable
                    columns={columns}
                    data={listData || []}
                    searchKey="_resolvedName"
                    searchPlaceholder={t("feedback.search_feedbacks")}
                    onSearch={(val) => {
                        setSearchText(val);
                        setCurrentPage(1);
                    }}
                    totalCount={total}
                    currentPage={currentPage}
                    limit={limit}
                    totalPages={Math.ceil(total / limit) || 1}
                    onPageChange={(page) => setCurrentPage(page)}
                    handleLimitChange={(newLimit) => {
                        setLimit(newLimit);
                        setCurrentPage(1);
                    }}
                    showCheckbox={false}
                    showPagination
                    isLoading={isListLoading}
                    loadingComponent={<Loading />}
                    headerFilters={
                        <>
                            <Select
                                value={topicFilter === "all" ? "" : topicFilter}
                                onValueChange={(val) => {
                                    setTopicFilter(val || "all");
                                    setCurrentPage(1);
                                }}
                            >
                                <SelectTrigger className="w-[150px]">
                                    <SelectValue placeholder={t("feedback.topic") || "Select Topic"} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectItem value="all">{t("common.all") || "All"}</SelectItem>
                                        <SelectItem value="1">{t("feedback.topic_feature") || "Feature"}</SelectItem>
                                        <SelectItem value="2">{t("feedback.topic_suggestion") || "Suggestion"}</SelectItem>
                                        <SelectItem value="3">{t("feedback.topic_bug") || "Bug"}</SelectItem>
                                        <SelectItem value="4">{t("feedback.topic_other") || "Other"}</SelectItem>
                                    </SelectGroup>
                                </SelectContent>
                            </Select>

                            <Select
                                value={ratingFilter === "all" ? "" : ratingFilter}
                                onValueChange={(val) => {
                                    setRatingFilter(val || "all");
                                    setCurrentPage(1);
                                }}
                            >
                                <SelectTrigger className="w-[180px]">
                                    <SelectValue placeholder={t("feedback.satisfaction") || "Select Satisfaction"} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectItem value="all">{t("common.all") || "All"}</SelectItem>
                                        <SelectItem value="1">😢 {t("feedback.rating_very_bad") || "Very Bad"}</SelectItem>
                                        <SelectItem value="2">😞 {t("feedback.rating_bad") || "Bad"}</SelectItem>
                                        <SelectItem value="3">😐 {t("feedback.rating_neutral") || "Neutral"}</SelectItem>
                                        <SelectItem value="4">🙂 {t("feedback.rating_good") || "Good"}</SelectItem>
                                        <SelectItem value="5">😄 {t("feedback.rating_excellent") || "Excellent"}</SelectItem>
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        </>
                    }
                    emptyState={
                        <div className="py-10 text-center text-muted-foreground">
                            {isError ? t("feedback.load_failed") : t("feedback.no_feedbacks_found")}
                        </div>
                    }
                />
            )}

            <FeedbackViewModal
                open={openViewModal}
                close={() => {
                    setOpenViewModal(false);
                    setViewFeedback(null);
                }}
                feedback={viewFeedback}
                t={t}
                companyTimezone={companyTimezone}
                feedbackApiUserType={feedbackApiUserType}
            />
        </>
    );
}
