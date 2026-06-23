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
import { getNotesApi, deleteNoteApi } from "@/actions/authAction";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import { handleApiError } from "@/lib/validation";
import { toast } from "react-toastify";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { NoteFormModal } from "./NoteFormModal";
import { IncidentReportViewAttachments } from "@/components/common/incident-report/incidentReportDocuments";

// ─── Types ────────────────────────────────────────────────────────────────────

type NoteUser = {
    _id: string;
    name: string;
    email?: string;
    mobile?: string;
};

type NoteItem = {
    _id: string;
    title: string;
    description: string;
    date?: string;
    createdAt?: string;
    updatedAt?: string;
    userType?: number;
    userId?: NoteUser;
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

const resolveNoteCreatedAt = (note: NoteItem): string =>
    note.createdAt || note.date || note.updatedAt || "";

/** Returns the best display name from the note response */
const resolveNoteName = (note: NoteItem): string =>
    note.userId?.name ||
    note.adminName ||
    note.guardName ||
    note.siteName ||
    note.companyName ||
    "-";

/** Returns the correct name based on noteApiUserType */
const resolveNoteNameByType = (note: NoteItem, noteApiUserType: number): string => {
    if (noteApiUserType === UserType.ADMIN || noteApiUserType === UserType.SUB_ADMIN) {
        return note.adminName || note.userId?.name || "-";
    }
    if (noteApiUserType === UserType.GUARD || noteApiUserType === UserType.PATROLLING || noteApiUserType === UserType.MAINTENANCE) {
        return note.guardName || note.userId?.name || "-";
    }
    if (noteApiUserType === UserType.SITES) {
        return note.siteName || note.userId?.name || "-";
    }
    if (noteApiUserType === UserType.COMPANY || noteApiUserType === UserType.SUPERVISOR) {
        return note.companyName || note.userId?.name || "-";
    }
    return resolveNoteName(note);
};

/** Returns the correct column header label based on noteApiUserType */
const resolveNoteNameLabel = (noteApiUserType: number, t: (key: string) => string): string => {
    if (noteApiUserType === UserType.ADMIN || noteApiUserType === UserType.SUB_ADMIN) {
        return t("notes.admin_name");
    }
    if (noteApiUserType === UserType.GUARD || noteApiUserType === UserType.PATROLLING || noteApiUserType === UserType.MAINTENANCE) {
        return t("notes.guard_name");
    }
    if (noteApiUserType === UserType.SITES) {
        return t("notes.site_name");
    }
    if (noteApiUserType === UserType.COMPANY || noteApiUserType === UserType.SUPERVISOR) {
        return t("notes.company_name");
    }
    return t("notes.employee_name");
};

// ─── View Details ─────────────────────────────────────────────────────────────

const NoteDetailRow = ({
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

const NoteViewDetails = ({
    note,
    t,
    companyTimezone,
    noteApiUserType,
}: {
    note: NoteItem;
    t: (key: string) => string;
    companyTimezone: string;
    noteApiUserType: number;
}) => {
    const createdAt = resolveNoteCreatedAt(note);
    const resolvedName = resolveNoteNameByType(note, noteApiUserType);
    const nameLabel = resolveNoteNameLabel(noteApiUserType, t);
    const showName = resolvedName !== "-";

    const hasEmail = Boolean(note.userId?.email);
    const hasMobile = Boolean(note.userId?.mobile);

    return (
        <div className="bg-white dark:bg-card border border-border rounded-xl p-4">
            <div className="space-y-4">
                {showName && (
                    <NoteDetailRow
                        icon={<User className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
                        label={nameLabel}
                        value={resolvedName}
                    />
                )}

                {showName && hasEmail && (
                    <NoteDetailRow
                        icon={<Mail className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
                        label={t("notes.email") || "Email"}
                        value={note.userId?.email ?? "-"}
                    />
                )}

                {showName && hasMobile && (
                    <NoteDetailRow
                        icon={<Phone className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
                        label={t("notes.mobile") || "Mobile"}
                        value={note.userId?.mobile ?? "-"}
                    />
                )}

                <NoteDetailRow
                    icon={<FileText className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
                    label={t("notes.title")}
                    value={note.title?.trim() ? note.title : "-"}
                />

                <NoteDetailRow
                    icon={<AlignLeft className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
                    label={t("notes.description")}
                    value={note.description?.trim() ? note.description : "-"}
                />

                <NoteDetailRow
                    icon={<CalendarDays className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
                    label={t("notes.date_created")}
                    value={
                        createdAt
                            ? formatDateInTimezone(createdAt, companyTimezone, "DD MMM YYYY, hh:mm A")
                            : "-"
                    }
                />

                {note.document && note.document.length > 0 && (
                    <div className="flex items-start gap-3">
                        <span className="mt-0.5 flex-shrink-0 w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                            <Paperclip className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                        </span>
                        <div className="min-w-0 flex-1">
                            <p className="text-xs text-muted-foreground mb-2">
                                {t("incident_report.documents_attachments") || "Documents"}
                            </p>
                            <IncidentReportViewAttachments
                                documents={note.document as any}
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

const NoteViewModal = ({
    open,
    close,
    note,
    t,
    companyTimezone,
    noteApiUserType,
}: {
    open: boolean;
    close: () => void;
    note: NoteItem | null;
    t: (key: string) => string;
    companyTimezone: string;
    noteApiUserType: number;
}) => {
    if (!open || !note) return null;
    return (
        <Dialog open={open} onOpenChange={close}>
            <DialogContent className="max-h-[100dvh] sm:max-h-[90vh] flex flex-col overflow-hidden p-0 sm:max-w-lg">
                <div className="flex items-center justify-between px-4 py-4 bg-white dark:bg-background border-b shrink-0">
                    <Button variant="ghost" size="icon-sm" onClick={close} className="-ml-1">
                        <ChevronLeft size={20} />
                    </Button>
                    <span className="font-bold text-lg">{t("notes.note_details")}</span>
                    <div className="w-8" />
                </div>
                <div className="overflow-y-auto flex-1 px-4 pb-4 pt-3 custom-scrollbar">
                    <NoteViewDetails
                        note={note}
                        t={t}
                        companyTimezone={companyTimezone}
                        noteApiUserType={noteApiUserType}
                    />
                </div>
            </DialogContent>
        </Dialog>
    );
};

// ─── Main Component ────────────────────────────────────────────────────────────

const getAddButtonLabelKey = (noteApiUserType: number): string => {
    if (noteApiUserType === UserType.SITES) return "notes.add_site_note";
    if (noteApiUserType === UserType.COMPANY) return "notes.add_company_note";
    if (noteApiUserType === UserType.ADMIN) return "notes.add_admin_note";
    return "notes.add_note";
};

const canAddNoteForList = (userType: number | undefined, noteApiUserType: number): boolean => {
    if (noteApiUserType === UserType.ADMIN) {
        return userType === UserType.ADMIN || userType === UserType.SUB_ADMIN;
    }
    if (noteApiUserType === UserType.SITES) {
        return userType === UserType.SITES;
    }
    if (noteApiUserType === UserType.COMPANY) {
        return userType === UserType.COMPANY || userType === UserType.SUPERVISOR;
    }
    return false;
};

export default function NotesList({
    t,
    lng,
    noteApiUserType,
}: {
    t: (key: string) => string;
    lng: string;
    noteApiUserType: number;
}) {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const isAuthReady = !!adminData;
    const companyTimezone = adminData?.attendanceTimezone ?? "";

    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);

    const [viewNote, setViewNote] = useState<NoteItem | null>(null);
    const [openViewModal, setOpenViewModal] = useState(false);
    const [openNoteModal, setOpenNoteModal] = useState(false);
    const [editNote, setEditNote] = useState<NoteItem | null>(null);
    const [deleteNote, setDeleteNote] = useState<NoteItem | null>(null);
    const [deleteLoading, setDeleteLoading] = useState(false);

    const userId = adminData?._id || adminData?.id || "";
    const canAddNote = canAddNoteForList(adminData?.userType, noteApiUserType);
    const siteId =
        noteApiUserType === UserType.SITES && adminData?.userType === UserType.SITES
            ? userId
            : undefined;
    const companyId =
        noteApiUserType === UserType.COMPANY &&
        (adminData?.userType === UserType.COMPANY || adminData?.userType === UserType.SUPERVISOR)
            ? adminData?.companyId || adminData?.company?._id || userId
            : undefined;

    const { data: listData, isFetching, isError, refetch } = useQuery(
        useMemo(
            () => ["notes-list", noteApiUserType, currentPage, limit, searchText],
            [noteApiUserType, currentPage, limit, searchText]
        ),
        async () => {
            const response = await getNotesApi({
                page: currentPage,
                limit,
                search: searchText || undefined,
                userType: noteApiUserType,
            });
            if (response?.status === 2) {
                handleApiError(response);
                setTotal(0);
                return [];
            }
            setTotal(response?.meta?.total ?? 0);
            return (response?.data as NoteItem[]) ?? [];
        },
        {
            enabled: isAuthReady,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    const columns: ColumnDef<NoteItem>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }: any) => (
                <div>{convertToArabicNumerals(String(row.index + 1 + limit * (currentPage - 1)), lng)}</div>
            ),
        },
        {
            accessorKey: "userId.name",
            header: resolveNoteNameLabel(noteApiUserType, t),
            cell: ({ row }: any) => <div>{resolveNoteNameByType(row.original, noteApiUserType)}</div>,
        },
        {
            accessorKey: "title",
            header: t("notes.title"),
            cell: ({ row }: any) => {
                const value = row.original.title || "-";
                const truncated = value.length > 30 ? `${value.slice(0, 30)}...` : value;
                return <div title={value}>{truncated}</div>;
            },
        },
        {
            accessorKey: "description",
            header: t("notes.description"),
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
                const value = resolveNoteCreatedAt(row.original);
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
                                        setViewNote(row.original);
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

                        {canAddNote && (
                            <>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightSecondary"
                                            onClick={() => {
                                                setEditNote(row.original);
                                                setOpenNoteModal(true);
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
                                            onClick={() => setDeleteNote(row.original)}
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
                    searchPlaceholder={t("notes.search_notes")}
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
                            {isError ? t("notes.load_failed") : t("notes.no_notes_found")}
                        </div>
                    }
                    headerActions={
                        canAddNote ? (
                            <Button type="button" onClick={() => {
                                setEditNote(null);
                                setOpenNoteModal(true);
                            }}>
                                <Plus className="mr-2 h-4 w-4" />
                                {t(getAddButtonLabelKey(noteApiUserType))}
                            </Button>
                        ) : undefined
                    }
                />
            )}

            {canAddNote && openNoteModal && (
                <NoteFormModal
                    open={openNoteModal}
                    close={() => {
                        setOpenNoteModal(false);
                        setEditNote(null);
                    }}
                    noteApiUserType={noteApiUserType}
                    siteId={siteId}
                    companyId={companyId}
                    userId={userId}
                    userType={adminData?.userType}
                    t={t}
                    editNote={editNote}
                    onSuccess={() => {
                        setOpenNoteModal(false);
                        setEditNote(null);
                        refetch();
                    }}
                />
            )}

            {/* Delete Confirm Dialog */}
            <Dialog open={Boolean(deleteNote)} onOpenChange={() => setDeleteNote(null)}>
                <DialogContent className="sm:max-w-sm p-8 flex flex-col items-center text-center gap-0">
                    {/* Warning Icon */}
                    <div className="w-20 h-20 rounded-full border-2 border-orange-400 flex items-center justify-center mb-5">
                        <span className="text-orange-400 text-4xl font-bold leading-none">!</span>
                    </div>

                    {/* Title */}
                    <h2 className="text-xl font-bold text-foreground mb-2">
                        {t("notes.delete_title")}
                    </h2>

                    {/* Subtitle */}
                    <p className="text-sm text-muted-foreground mb-7">
                        {t("notes.delete_confirm")}
                    </p>

                    {/* Buttons */}
                    <div className="flex gap-3 justify-center">
                        <Button
                            onClick={async () => {
                                if (!deleteNote?._id) return;
                                setDeleteLoading(true);
                                try {
                                    const res = await deleteNoteApi(deleteNote._id);
                                    if (res?.status === 2) {
                                        handleApiError(res);
                                        return;
                                    }
                                    toast.success(t("notes.delete_success"));
                                    setDeleteNote(null);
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
                            onClick={() => setDeleteNote(null)}
                            disabled={deleteLoading}
                            className="min-w-[90px]"
                        >
                            {t("leave.cancel")}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            <NoteViewModal
                open={openViewModal}
                close={() => {
                    setOpenViewModal(false);
                    setViewNote(null);
                }}
                note={viewNote}
                t={t}
                companyTimezone={companyTimezone}
                noteApiUserType={noteApiUserType}
            />
        </>
    );
}
