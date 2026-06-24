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
    ChevronLeft,
    Plus,
    Mail,
    Phone,
    Paperclip,
    Pencil,
    Trash2,
    Loader,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { DataTable } from "@/components/common/tables/DataTable";
import Loading from "@/components/common/loader";
import { getFeedbacksApi, deleteFeedbackApi } from "@/actions/authAction";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import { handleApiError } from "@/lib/validation";
import { toast } from "react-toastify";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { FeedbackFormModal } from "./FeedbackFormModal";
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
    title: string;
    description: string;
    date?: string;
    createdAt?: string;
    updatedAt?: string;
    userType?: number;
    userId?: FeedbackUser;
    // flat name fields from API response
    adminName?: string | null;
    guardName?: string | null;
    siteName?: string | null;
    companyName?: string | null;
    adminId?: any;
    guardId?: any;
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

const resolveFeedbackCreatedAt = (feedback: FeedbackItem): string =>
    feedback.createdAt || feedback.date || feedback.updatedAt || "";

/** Returns the best display name from the feedback response */
const resolveFeedbackName = (feedback: FeedbackItem): string =>
    feedback.userId?.name ||
    feedback.adminName ||
    feedback.guardName ||
    feedback.siteName ||
    feedback.companyName ||
    "-";

/** Returns the correct name based on feedbackApiUserType */
const resolveFeedbackNameByType = (feedback: FeedbackItem, feedbackApiUserType: number): string => {
    if (feedbackApiUserType === UserType.ADMIN || feedbackApiUserType === UserType.SUB_ADMIN) {
        return feedback.adminName || feedback.userId?.name || "-";
    }
    if (feedbackApiUserType === UserType.GUARD || feedbackApiUserType === UserType.PATROLLING || feedbackApiUserType === UserType.MAINTENANCE) {
        return feedback.guardName || feedback.userId?.name || "-";
    }
    if (feedbackApiUserType === UserType.SITES) {
        return feedback.siteName || feedback.userId?.name || "-";
    }
    if (feedbackApiUserType === UserType.COMPANY || feedbackApiUserType === UserType.SUPERVISOR) {
        return feedback.companyName || feedback.userId?.name || "-";
    }
    return resolveFeedbackName(feedback);
};

/** Returns the correct column header label based on feedbackApiUserType */
const resolveFeedbackNameLabel = (feedbackApiUserType: number, t: (key: string) => string): string => {
    if (feedbackApiUserType === UserType.ADMIN || feedbackApiUserType === UserType.SUB_ADMIN) {
        return t("feedback.admin_name");
    }
    if (feedbackApiUserType === UserType.GUARD || feedbackApiUserType === UserType.PATROLLING || feedbackApiUserType === UserType.MAINTENANCE) {
        return t("feedback.guard_name");
    }
    if (feedbackApiUserType === UserType.SITES) {
        return t("feedback.site_name");
    }
    if (feedbackApiUserType === UserType.COMPANY || feedbackApiUserType === UserType.SUPERVISOR) {
        return t("feedback.company_name");
    }
    return t("feedback.employee_name");
};

// ─── View Details ─────────────────────────────────────────────────────────────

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
    const showName = resolvedName !== "-";

    const hasEmail = Boolean(feedback.userId?.email);
    const hasMobile = Boolean(feedback.userId?.mobile);

    return (
        <div className="bg-white dark:bg-card border border-border rounded-xl p-4">
            <div className="space-y-4">
                {showName && (
                    <FeedbackDetailRow
                        icon={<User className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
                        label={nameLabel}
                        value={resolvedName}
                    />
                )}

                {showName && hasEmail && (
                    <FeedbackDetailRow
                        icon={<Mail className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
                        label={t("feedback.email") || "Email"}
                        value={feedback.userId?.email ?? "-"}
                    />
                )}

                {showName && hasMobile && (
                    <FeedbackDetailRow
                        icon={<Phone className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
                        label={t("feedback.mobile") || "Mobile"}
                        value={feedback.userId?.mobile ?? "-"}
                    />
                )}

                <FeedbackDetailRow
                    icon={<FileText className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
                    label={t("feedback.title")}
                    value={feedback.title?.trim() ? feedback.title : "-"}
                />

                <FeedbackDetailRow
                    icon={<AlignLeft className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
                    label={t("feedback.description")}
                    value={feedback.description?.trim() ? feedback.description : "-"}
                />

                <FeedbackDetailRow
                    icon={<CalendarDays className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
                    label={t("feedback.date_created")}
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
                <div className="flex items-center justify-between px-4 py-4 bg-white dark:bg-background border-b shrink-0">
                    <Button variant="ghost" size="icon-sm" onClick={close} className="-ml-1">
                        <ChevronLeft size={20} />
                    </Button>
                    <span className="font-bold text-lg">{t("feedback.feedback_details")}</span>
                    <div className="w-8" />
                </div>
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

// ─── Main Component ────────────────────────────────────────────────────────────

const getAddButtonLabelKey = (feedbackApiUserType: number): string => {
    if (feedbackApiUserType === UserType.SITES) return "feedback.add_site_feedback";
    if (feedbackApiUserType === UserType.COMPANY) return "feedback.add_company_feedback";
    if (feedbackApiUserType === UserType.ADMIN) return "feedback.add_admin_feedback";
    return "feedback.add_feedback";
};

const canAddFeedbackForList = (userType: number | undefined, feedbackApiUserType: number): boolean => {
    if (feedbackApiUserType === UserType.ADMIN) {
        return userType === UserType.ADMIN || userType === UserType.SUB_ADMIN;
    }
    if (feedbackApiUserType === UserType.SITES) {
        return userType === UserType.SITES;
    }
    if (feedbackApiUserType === UserType.COMPANY) {
        return userType === UserType.COMPANY || userType === UserType.SUPERVISOR;
    }
    return false;
};

export default function FeedbacksList({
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
    const isAuthReady = !!adminData;
    const companyTimezone = adminData?.attendanceTimezone ?? "";

    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);

    const [viewFeedback, setViewFeedback] = useState<FeedbackItem | null>(null);
    const [openViewModal, setOpenViewModal] = useState(false);
    const [openFeedbackModal, setOpenFeedbackModal] = useState(false);
    const [editFeedback, setEditFeedback] = useState<FeedbackItem | null>(null);
    const [deleteFeedback, setDeleteFeedback] = useState<FeedbackItem | null>(null);
    const [deleteLoading, setDeleteLoading] = useState(false);

    const userId = adminData?._id || adminData?.id || "";
    const canAddFeedback = canAddFeedbackForList(adminData?.userType, feedbackApiUserType);
    const siteId =
        feedbackApiUserType === UserType.SITES && adminData?.userType === UserType.SITES
            ? userId
            : undefined;
    const companyId =
        feedbackApiUserType === UserType.COMPANY &&
        (adminData?.userType === UserType.COMPANY || adminData?.userType === UserType.SUPERVISOR)
            ? adminData?.companyId || adminData?.company?._id || userId
            : undefined;

    const { data: listData, isFetching, isError, refetch } = useQuery(
        useMemo(
            () => ["feedbacks-list", feedbackApiUserType, currentPage, limit, searchText],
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
            return (response?.data as FeedbackItem[]) ?? [];
        },
        {
            enabled: isAuthReady,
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
            accessorKey: "userId.name",
            header: resolveFeedbackNameLabel(feedbackApiUserType, t),
            cell: ({ row }: any) => <div>{resolveFeedbackNameByType(row.original, feedbackApiUserType)}</div>,
        },
        {
            accessorKey: "title",
            header: t("feedback.title"),
            cell: ({ row }: any) => {
                const value = row.original.title || "-";
                const truncated = value.length > 30 ? `${value.slice(0, 30)}...` : value;
                return <div title={value}>{truncated}</div>;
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
            header: t("feedback.created_at"),
            cell: ({ row }: any) => {
                const value = resolveFeedbackCreatedAt(row.original);
                return value ? formatDateInTimezone(value, companyTimezone, "DD MMM YYYY, hh:mm A") : "-";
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

                        {canAddFeedback && (
                            <>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightSecondary"
                                            onClick={() => {
                                                setEditFeedback(row.original);
                                                setOpenFeedbackModal(true);
                                            }}
                                        >
                                            <Pencil size={16} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("general_module.edit")}</p>
                                    </TooltipContent>
                                </Tooltip>

                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightSecondary"
                                            onClick={() => setDeleteFeedback(row.original)}
                                        >
                                            <Trash2 size={16} className="text-red-500" />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("general_module.delete")}</p>
                                    </TooltipContent>
                                </Tooltip>
                            </>
                        )}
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
                    searchKey="title"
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
                    headerActions={
                        canAddFeedback ? (
                            <Button type="button" onClick={() => {
                                setEditFeedback(null);
                                setOpenFeedbackModal(true);
                            }}>
                                <Plus className="mr-2 h-4 w-4" />
                                {t(getAddButtonLabelKey(feedbackApiUserType))}
                            </Button>
                        ) : undefined
                    }
                />
            )}

            {canAddFeedback && openFeedbackModal && (
                <FeedbackFormModal
                    open={openFeedbackModal}
                    close={() => {
                        setOpenFeedbackModal(false);
                        setEditFeedback(null);
                    }}
                    feedbackApiUserType={feedbackApiUserType}
                    siteId={siteId}
                    companyId={companyId}
                    userId={userId}
                    userType={adminData?.userType}
                    t={t}
                    editFeedback={editFeedback}
                    onSuccess={() => {
                        setOpenFeedbackModal(false);
                        setEditFeedback(null);
                        refetch();
                    }}
                />
            )}

            {/* Delete Confirm Dialog */}
            <Dialog open={Boolean(deleteFeedback)} onOpenChange={() => setDeleteFeedback(null)}>
                <DialogContent className="sm:max-w-sm p-8 flex flex-col items-center text-center gap-0">
                    {/* Warning Icon */}
                    <div className="w-20 h-20 rounded-full border-2 border-orange-400 flex items-center justify-center mb-5">
                        <span className="text-orange-400 text-4xl font-bold leading-none">!</span>
                    </div>

                    {/* Title */}
                    <h2 className="text-xl font-bold text-foreground mb-2">
                        {t("feedback.delete_title")}
                    </h2>

                    {/* Subtitle */}
                    <p className="text-sm text-muted-foreground mb-7">
                        {t("feedback.delete_confirm")}
                    </p>

                    {/* Buttons */}
                    <div className="flex gap-3 justify-center">
                        <Button
                            onClick={async () => {
                                if (!deleteFeedback?._id) return;
                                setDeleteLoading(true);
                                try {
                                    const res = await deleteFeedbackApi(deleteFeedback._id);
                                    if (res?.status === 2) {
                                        handleApiError(res);
                                        return;
                                    }
                                    toast.success(t("feedback.delete_success"));
                                    setDeleteFeedback(null);
                                    refetch();
                                } finally {
                                    setDeleteLoading(false);
                                }
                            }}
                            disabled={deleteLoading}
                            className="min-w-[90px] bg-blue-600 hover:bg-blue-700 text-white"
                        >
                            {deleteLoading ? (
                                <Loader className="w-4 h-4 animate-spin" />
                            ) : (
                                t("common.yes")
                            )}
                        </Button>
                        <Button
                            variant="danger"
                            onClick={() => setDeleteFeedback(null)}
                            disabled={deleteLoading}
                            className="min-w-[90px]"
                        >
                            {t("leave.cancel")}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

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
