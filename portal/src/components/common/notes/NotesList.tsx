"use client";

import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import type { ColumnDef } from "@tanstack/react-table";
import {
    EyeIcon,
    Plus,
    Pencil,
    Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { DataTable } from "@/components/common/tables/DataTable";
import Loading from "@/components/common/loader";
import { getNotesApi, deleteNoteApi } from "@/actions/authAction";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import {
    EntityDetailLink,
    resolveCompanyIdForDetailLink,
    resolveEntityId,
} from "@/components/common/EntityDetailLink";
import { useParams } from "next/navigation";
import { handleApiError } from "@/lib/validation";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import permissionProvider from "@/context/PermissionProvider";
import PermissionDenied from "@/components/common/PermissionDenied";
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
    createdBy?: any;
    createdByName?: string | null;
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
    if (noteApiUserType === UserType.GUARD) {
        return note.guardName || note.userId?.name || "-";
    }
    if (noteApiUserType === UserType.SITE_MANAGEMENT) {
        return note.siteName || note.userId?.name || "-";
    }
    if (noteApiUserType === UserType.SITE_SUPERVISOR) {
        return (
            note.createdByName ||
            (note.createdBy as any)?.name ||
            note.siteName ||
            note.userId?.name ||
            "-"
        );
    }
    if (noteApiUserType === UserType.COMPANY || noteApiUserType === UserType.COMPANY_ROLE) {
        return note.companyName || note.userId?.name || "-";
    }
    return resolveNoteName(note);
};

/** Returns the correct column header label based on noteApiUserType */
const resolveNoteNameLabel = (noteApiUserType: number, t: (key: string) => string): string => {
    if (noteApiUserType === UserType.ADMIN || noteApiUserType === UserType.SUB_ADMIN) {
        return t("notes.admin_name");
    }
    if (noteApiUserType === UserType.GUARD) {
        return t("notes.employee_name");
    }
    if (noteApiUserType === UserType.SITE_MANAGEMENT) {
        return t("notes.site_management") || t("notes.site_name") || t("site.site_management") || "Site Management";
    }
    if (noteApiUserType === UserType.SITE_SUPERVISOR) {
        return t("notes.supervisor_name");
    }
    if (noteApiUserType === UserType.COMPANY || noteApiUserType === UserType.COMPANY_ROLE) {
        return t("general_module.name");
    }
    return t("notes.employee_name");
};

// ─── View Details ─────────────────────────────────────────────────────────────

const NoteDetailRow = ({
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
        <div className="space-y-5">
            {/* Name */}
            {showName && (
                <NoteDetailRow label={nameLabel} value={resolvedName} />
            )}

            {/* Email + Mobile side by side */}
            {(hasEmail || hasMobile) && (
                <div className="grid grid-cols-2 gap-4">
                    {hasEmail && (
                        <NoteDetailRow
                            label={t("notes.email") || "Email"}
                            value={note.userId?.email ?? "-"}
                        />
                    )}
                    {hasMobile && (
                        <NoteDetailRow
                            label={t("notes.mobile") || "Mobile"}
                            value={note.userId?.mobile ?? "-"}
                        />
                    )}
                </div>
            )}

            {/* Title */}
            <NoteDetailRow
                label={t("notes.title")}
                value={note.title?.trim() ? note.title : "-"}
            />

            {/* Description */}
            <NoteDetailRow
                label={t("notes.description")}
                value={note.description?.trim() ? note.description : "-"}
            />

            {/* Date Created */}
            <NoteDetailRow
                label={t("notes.date_created")}
                value={
                    createdAt
                        ? formatDateInTimezone(createdAt, companyTimezone, "DD MMM YYYY, hh:mm A")
                        : "-"
                }
            />

            {/* Attachments */}
            {note.document && note.document.length > 0 && (
                <div className="space-y-2">
                    <p className="text-sm font-bold text-foreground">
                        {t("incident_report.documents_attachments") || "Documents"}
                    </p>
                    <IncidentReportViewAttachments
                        documents={note.document as any}
                        t={t}
                        inline
                    />
                </div>
            )}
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
                <DialogHeader className="px-5 pt-5 pb-4 border-b border-border flex-shrink-0">
                    <DialogTitle className="text-base font-semibold">
                        {t("notes.note_details")}
                    </DialogTitle>
                </DialogHeader>
                <div className="overflow-y-auto flex-1 px-5 pb-5 pt-4 custom-scrollbar">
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
    if (noteApiUserType === UserType.SITE_MANAGEMENT) return "notes.add_site_note";
    if (noteApiUserType === UserType.COMPANY) return "notes.add_company_note";
    if (noteApiUserType === UserType.ADMIN) return "notes.add_admin_note";
    return "notes.add_note";
};

const canAddNoteForList = (
    userType: number | undefined,
    noteApiUserType: number,
): boolean => {
    // console.log({userType,noteApiUserType});
    // console.log("123.................");

    if (noteApiUserType === UserType.ADMIN) {
        if ((userType === UserType.ADMIN) || (userType === UserType.SUB_ADMIN)) return true;
        return false;
    }
    if (noteApiUserType === UserType.SITE_MANAGEMENT) {
        return userType === UserType.SITE_MANAGEMENT;
    }
    if (noteApiUserType === UserType.COMPANY) {
        if ((userType === UserType.COMPANY) || (userType === UserType.COMPANY_ROLE)) return true;
        return false;
    }
    return false;
};

const isNoteOwner = (note: NoteItem, userId: string): boolean => {
    const noteCreatedBy = note.createdBy
        ? (typeof note.createdBy === "object" ? (note.createdBy as any)._id : note.createdBy)
        : note.userId?._id ||
          (note as any).guardId ||
          (note as any).adminId ||
          (note as any).siteManagementId ||
          (note as any).companyId;

    return String(noteCreatedBy) === String(userId);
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
    const { permissions } = permissionProvider();
    const isAuthReady = !!adminData;
    const userType = Number(adminData?.userType);
    const canListNotes =
        userType !== UserType.COMPANY_ROLE || permissions.includes("employee_list_notes");
    const companyTimezone = adminData?.attendanceTimezone ?? "";
    const params = useParams() as { webUser?: string };
    const webUser = params?.webUser || "";
    const detailLinkCompanyId = resolveCompanyIdForDetailLink(adminData);
    const isGuardNoteType = noteApiUserType === UserType.GUARD;
    const isSiteNoteType = noteApiUserType === UserType.SITE_MANAGEMENT;

    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);

    const [viewNote, setViewNote] = useState<NoteItem | null>(null);
    const [openViewModal, setOpenViewModal] = useState(false);
    const [openNoteModal, setOpenNoteModal] = useState(false);
    const [editNote, setEditNote] = useState<NoteItem | null>(null);

    const userId = adminData?._id || adminData?.id || "";
    const canAddNote = canAddNoteForList(adminData?.userType, noteApiUserType);
    const siteId =
        noteApiUserType === UserType.SITE_MANAGEMENT && adminData?.userType === UserType.SITE_MANAGEMENT
            ? userId
            : undefined;
    const companyId =
        noteApiUserType === UserType.COMPANY &&
            (adminData?.userType === UserType.COMPANY || adminData?.userType === UserType.COMPANY_ROLE)
            ? adminData?.companyId || adminData?.company?._id || userId
            : undefined;

    const { data: listData, isLoading: isListLoading, isError, refetch } = useQuery(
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
            const raw = (response?.data as NoteItem[]) ?? [];
            return raw.map((item) => ({
                ...item,
                _resolvedName: resolveNoteNameByType(item, noteApiUserType),
            }));
        },
        {
            enabled: isAuthReady && canListNotes,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    const handleDeleteNote = async (note: NoteItem) => {
        if (!note._id) return;
        const confirmed = await Swal.fire({
            title: t("notes.delete_title"),
            text: t("notes.delete_confirm"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const res = await deleteNoteApi(note._id);
                    if (res?.status === 2) {
                        handleApiError(res);
                        return false;
                    }
                    return true;
                } catch (error: any) {
                    toast.error(error?.message || t("common.failedToDelete") || t("common.error"));
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            refetch();
        }
    };

    const columns: ColumnDef<NoteItem>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }: any) => (
                <div>{convertToArabicNumerals(String(row.index + 1 + limit * (currentPage - 1)), lng)}</div>
            ),
        },
        // Site login viewing site notes: site name is always the logged-in site — hide column.
        ...(!(isSiteNoteType && adminData?.userType === UserType.SITE_MANAGEMENT)
            ? [
                  {
                      accessorKey: "userId.name",
                      header: resolveNoteNameLabel(noteApiUserType, t),
                      cell: ({ row }: any) => {
                          const note = row.original as NoteItem;
                          const label = resolveNoteNameByType(note, noteApiUserType);
                          if (!isGuardNoteType && !isSiteNoteType) {
                              return <div>{label}</div>;
                          }
                          return (
                              <EntityDetailLink
                                  kind={isSiteNoteType ? "site" : "guard"}
                                  name={label}
                                  entityId={
                                      resolveEntityId(note.guardId) || resolveEntityId(note.userId)
                                  }
                                  lng={lng}
                                  webUser={webUser}
                                  companyId={detailLinkCompanyId}
                              />
                          );
                      },
                  } as ColumnDef<NoteItem>,
              ]
            : []),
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
            cell: ({ row }: any) => {
                const note = row.original as NoteItem;
                const isOwner = isNoteOwner(note, userId);

                return (
                    <TooltipProvider>
                        <div className="flex items-center gap-2">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        size="icon-sm"
                                        variant="lightSecondary"
                                        onClick={() => {
                                            setViewNote(note);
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

                            {isOwner && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightSecondary"
                                            onClick={() => {
                                                setEditNote(note);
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
                            )}

                            {isOwner && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightSecondary"
                                            onClick={() => void handleDeleteNote(note)}
                                        >
                                            <Trash2 size={16} className="text-red-500" />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("general_module.delete")}</p>
                                    </TooltipContent>
                                </Tooltip>
                            )}
                        </div>
                    </TooltipProvider>
                );
            },
        },
    ];

    if (!canListNotes) return <PermissionDenied />;

    return (
        <>
            {isListLoading ? (
                <Loading />
            ) : (
                <DataTable
                    columns={columns}
                    data={listData || []}
                    searchKey="_resolvedName"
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
                    isLoading={isListLoading}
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
