"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useQuery } from "react-query";
import type { ColumnDef } from "@tanstack/react-table";
import {
    EyeIcon,
    User,
    CalendarDays,
    FileText,
    AlignLeft,
    Mail,
    Phone,
    Paperclip,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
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
    if (feedbackApiUserType === UserType.SITES) return fb.siteName || nameFromUser;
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
    if (feedbackApiUserType === UserType.GUARD) return t("notes.guard_name") || "Guard Name";
    if (feedbackApiUserType === UserType.SITES) return t("notes.site_name") || "Site Name";
    if (feedbackApiUserType === UserType.COMPANY) return t("notes.company_name") || "Company Name";
    return t("notes.employee_name");
};

// ─── Detail Row ───────────────────────────────────────────────────────────────

const FeedbackDetailRow = ({
    icon,
    label,
    value,
}: {
    icon: ReactNode;
    label: string;
    value: ReactNode;
}) => (
    <div className="flex items-start gap-3">
        <span className="mt-0.5 flex-shrink-0 w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
            {icon}
        </span>
        <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">{label}</p>
            <div className="text-sm font-semibold break-words whitespace-pre-wrap">{value}</div>
        </div>
    </div>
);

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
        <div className="bg-white dark:bg-card border border-border rounded-xl p-4">
            <div className="space-y-4">
                {resolvedName !== "-" && (
                    <FeedbackDetailRow
                        icon={<User className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
                        label={nameLabel}
                        value={resolvedName}
                    />
                )}
                {resolvedUser?.email && (
                    <FeedbackDetailRow
                        icon={<Mail className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
                        label={t("notes.email") || "Email"}
                        value={resolvedUser.email}
                    />
                )}
                {resolvedUser?.mobile && (
                    <FeedbackDetailRow
                        icon={<Phone className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
                        label={t("notes.mobile") || "Mobile"}
                        value={resolvedUser.mobile}
                    />
                )}
                <FeedbackDetailRow
                    icon={<FileText className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
                    label={t("feedback.topic") || "Topic"}
                    value={resolveFeedbackTopic(feedback.topic, t)}
                />
                {feedback.rating && (
                    <FeedbackDetailRow
                        icon={<span className="text-base">{ { 1: "😢", 2: "😞", 3: "😐", 4: "😊", 5: "😄" }[feedback.rating] }</span>}
                        label={t("feedback.rating") || "Rating"}
                        value={{ 1: "Very Sad", 2: "Sad", 3: "Neutral", 4: "Happy", 5: "Very Happy" }[feedback.rating] || "-"}
                    />
                )}
                <FeedbackDetailRow
                    icon={<AlignLeft className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
                    label={t("feedback.description")}
                    value={feedback.description?.trim() ? feedback.description : "-"}
                />
                <FeedbackDetailRow
                    icon={<CalendarDays className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
                    label={t("notes.date_created")}
                    value={
                        createdAt
                            ? formatDateInTimezone(createdAt, companyTimezone, "DD MMM YYYY, hh:mm A")
                            : "-"
                    }
                />
                {feedback.document && feedback.document.length > 0 && (
                    <div className="flex items-start gap-3">
                        <span className="mt-0.5 flex-shrink-0 w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                            <Paperclip className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                        </span>
                        <div className="min-w-0 flex-1">
                            <p className="text-xs text-muted-foreground mb-2">
                                {t("incident_report.documents_attachments") || "Documents"}
                            </p>
                            <IncidentReportViewAttachments
                                documents={feedback.document as any}
                                t={t}
                                inline
                            />
                        </div>
                    </div>
                )}
            </div>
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
                <DialogHeader>
                    <DialogTitle>{t("feedback.feedback_details")}</DialogTitle>
                </DialogHeader>
                <div className="overflow-y-auto flex-1 px-4 pb-4 pt-3 custom-scrollbar">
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
    const [viewFeedback, setViewFeedback] = useState<FeedbackItem | null>(null);
    const [openViewModal, setOpenViewModal] = useState(false);

    const { data: listData, isFetching, isError } = useQuery(
        useMemo(
            () => ["admin-feedback-list", feedbackApiUserType, currentPage, limit, searchText],
            [feedbackApiUserType, currentPage, limit, searchText]
        ),
        async () => {
            const response = await getFeedbacksApi({
                page: currentPage,
                limit,
                search: searchText || undefined,
                userType: feedbackApiUserType,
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
            header: t("feedback.rating") || "Rating",
            cell: ({ row }: any) => {
                const rating = row.original.rating;
                if (!rating) return <div>-</div>;
                const emojis: Record<number, string> = { 1: "😢", 2: "😞", 3: "😐", 4: "😊", 5: "😄" };
                return <div className="text-xl">{emojis[rating] || "-"}</div>;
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
            {isFetching && !listData ? (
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
                    isLoading={isFetching}
                    loadingComponent={<Loading />}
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
