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
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { DataTable } from "@/components/common/tables/DataTable";
import Loading from "@/components/common/loader";
import { getNotesApi } from "@/actions/authAction";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import { handleApiError } from "@/lib/validation";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { NoteFormModal } from "./NoteFormModal";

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
    createdAt?: string;
    created_at?: string;
    userId?: NoteUser;
};

const resolveNoteCreatedAt = (note: NoteItem): string =>
    note.createdAt || note.created_at || "";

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
    const showEmployeeName =
        noteApiUserType !== UserType.ADMIN && Boolean(note.userId?.name);

    return (
        <div className="bg-white dark:bg-card border border-border rounded-xl p-4">
            <div className="space-y-4">
                {showEmployeeName && (
                    <NoteDetailRow
                        icon={<User className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
                        label={t("notes.employee_name")}
                        value={note.userId?.name ?? "-"}
                    />
                )}

                <NoteDetailRow
                    icon={<CalendarDays className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
                    label={t("notes.date_created")}
                    value={
                        createdAt
                            ? formatDateInTimezone(createdAt, companyTimezone, "DD MMM YYYY, hh:mm A")
                            : "-"
                    }
                />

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
            header: t("notes.employee_name"),
            cell: ({ row }: any) => <div>{row.original.userId?.name ?? "-"}</div>,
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
                            <Button type="button" onClick={() => setOpenNoteModal(true)}>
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
                    close={() => setOpenNoteModal(false)}
                    noteApiUserType={noteApiUserType}
                    siteId={siteId}
                    companyId={companyId}
                    userId={userId}
                    userType={adminData?.userType}
                    t={t}
                    onSuccess={() => {
                        setOpenNoteModal(false);
                        refetch();
                    }}
                />
            )}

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
