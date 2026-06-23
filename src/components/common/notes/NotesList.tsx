"use client";

import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { EyeIcon, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/common/tables/DataTable";
import Loading from "@/components/common/loader";
import { GuardSearchSelect } from "@/components/common/guard/GuardSearchSelect";
import { listNotesApi } from "@/actions/noteAction";
import {
    NoteType,
    canAddNoteForType,
    getAddNoteButtonLabelKey,
    type NotePayload,
} from "@/actions/noteTypes";
import { getGuardList, getProfile } from "@/actions/authAction";
import { getOneSite } from "@/actions/siteAction";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { handleApiError } from "@/lib/validation";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NoteFormModal } from "./NoteFormModal";
import {
    buildNoteListRequestParams,
    resolveNoteListContext,
} from "@/lib/noteListModel";
import { resolveSiteCompanyId } from "@/components/common/incident-report/incidentReportAddress";

interface NotesListProps {
    t: (key: string) => string;
    lng: string;
    noteType?: NoteType;
}

const resolveNoteEmployeeName = (note: NotePayload): string =>
    note.guard?.name ||
    (typeof note.guardId === "object" ? note.guardId?.name : undefined) ||
    (typeof note.userId === "object" ? note.userId?.name : undefined) ||
    note.user?.name ||
    "-";

const resolveNoteSiteName = (note: NotePayload): string =>
    note.site?.name || (typeof note.siteId === "object" ? note.siteId?.name : undefined) || "-";

export default function NotesList({ t, lng, noteType = NoteType.GUARD }: NotesListProps) {
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [guardId, setGuardId] = useState("");
    const [selectedNote, setSelectedNote] = useState<NotePayload | null>(null);
    const [isViewOpen, setIsViewOpen] = useState(false);
    const [openNoteModal, setOpenNoteModal] = useState(false);

    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const companyTimezone = adminData?.attendanceTimezone ?? "";
    const { contextOwner, contextId, isSiteUser } = resolveNoteListContext(adminData);
    const siteId = isSiteUser ? contextId : adminData?.siteId || adminData?.site?._id || "";
    const userId = adminData?._id || adminData?.id || "";
    const showGuardFilter = noteType === NoteType.GUARD;
    const showEmployeeNameColumn = noteType === NoteType.GUARD;
    const showSiteNameColumn = !isSiteUser && noteType !== NoteType.ADMIN;
    const canAddNote = canAddNoteForType(adminData?.userType, noteType);

    const { data: siteDetails, isFetching: isSiteDetailsFetching } = useQuery(
        useMemo(() => ["site-details-for-notes", siteId], [siteId]),
        async () => {
            const response = await getOneSite(siteId);
            if (response?.status === 2) {
                return undefined;
            }
            return response?.data;
        },
        {
            enabled: isSiteUser && !!siteId,
            refetchOnWindowFocus: false,
        }
    );

    const { data: profileData, isFetching: isProfileFetching } = useQuery(
        useMemo(() => ["profile-for-notes"], []),
        async () => {
            const response = await getProfile();
            if (response?.status === 2) {
                return undefined;
            }
            return response?.data;
        },
        {
            enabled: isSiteUser,
            refetchOnWindowFocus: false,
        }
    );

    const companyId = resolveSiteCompanyId(adminData, siteDetails, null, profileData);
    const isCompanyContextLoading = isSiteUser && (isSiteDetailsFetching || isProfileFetching) && !companyId;

    const { data: guardData } = useQuery(
        useMemo(() => ["guard-list-for-notes", contextOwner, contextId], [contextOwner, contextId]),
        async () => {
            const response = await getGuardList(isSiteUser ? { siteId: contextId } : {});
            if (response?.status === 2) {
                return [];
            }
            return response?.data;
        },
        {
            enabled:
                showGuardFilter &&
                !!contextId &&
                (adminData?.userType !== UserType.SUPERVISOR || permissions.includes("guard_list")),
            refetchOnWindowFocus: false,
        }
    );

    const listRequestParams = useMemo(
        () =>
            buildNoteListRequestParams({
                contextOwner,
                contextId,
                currentPage,
                limit,
                searchText,
                guardId,
                noteType,
            }),
        [contextOwner, contextId, currentPage, limit, searchText, guardId, noteType]
    );

    const {
        data: listData,
        isFetching,
        isError,
        refetch,
    } = useQuery(
        useMemo(
            () => [
                "notes-list",
                contextOwner,
                contextId,
                currentPage,
                limit,
                searchText,
                guardId,
                noteType,
            ],
            [contextOwner, contextId, currentPage, limit, searchText, guardId, noteType]
        ),
        async () => {
            const response = await listNotesApi(listRequestParams);

            if (response?.status === 2) {
                if (response?.errorCode === 406) {
                    return [];
                }
                handleApiError(response);
                throw new Error("notes-list-failed");
            }

            setTotal(response?.meta?.total || 0);
            return response?.data || [];
        },
        {
            enabled: !!contextId,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    const handleSearch = (value: string) => {
        setSearchText(value);
        setCurrentPage(1);
    };

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
    };

    const handleLimitChange = (newLimit: number) => {
        setLimit(newLimit);
        setCurrentPage(1);
    };

    const handleViewNote = (note: NotePayload) => {
        setSelectedNote(note);
        setIsViewOpen(true);
    };

    const columns: ColumnDef<NotePayload>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        ...(showSiteNameColumn
            ? [
                  {
                      accessorKey: "site.name",
                      header: t("site.site_name"),
                      cell: ({ row }: { row: { original: NotePayload } }) => (
                          <div>{resolveNoteSiteName(row.original)}</div>
                      ),
                  } as ColumnDef<NotePayload>,
              ]
            : []),
        ...(showEmployeeNameColumn
            ? [
                  {
                      accessorKey: "guard.name",
                      header: t("notes.employee_name"),
                      cell: ({ row }: { row: { original: NotePayload } }) => (
                          <div>{resolveNoteEmployeeName(row.original)}</div>
                      ),
                  } as ColumnDef<NotePayload>,
              ]
            : []),
        {
            accessorKey: "title",
            header: t("notes.title"),
            cell: ({ row }) => {
                const value = row.original.title || "-";
                const truncated = value.length > 30 ? `${value.slice(0, 30)}...` : value;
                return <div title={value}>{truncated}</div>;
            },
        },
        {
            accessorKey: "description",
            header: t("notes.description"),
            cell: ({ row }) => {
                const value = row.original.description || "-";
                const truncated = value.length > 50 ? `${value.slice(0, 50)}...` : value;
                return <div title={value}>{truncated}</div>;
            },
        },
        {
            accessorKey: "createdAt",
            header: t("notes.date_created"),
            cell: ({ row }) => {
                const value = row.original.createdAt;
                return value
                    ? formatDateInTimezone(value, companyTimezone, "DD MMM YYYY, hh:mm A")
                    : "-";
            },
        },
        {
            id: "actions",
            header: t("general_module.action"),
            cell: ({ row }) => (
                <Button
                    size="icon-sm"
                    variant="lightSecondary"
                    onClick={() => handleViewNote(row.original)}
                >
                    <EyeIcon size={20} />
                </Button>
            ),
        },
    ];

    if (!contextId) {
        return (
            <div className="flex items-center justify-center min-h-[300px] text-muted-foreground">
                {t("notes.missing_context")}
            </div>
        );
    }

    return (
        <>
            {isFetching && !listData ? (
                <Loading />
            ) : (
                <DataTable
                    columns={columns}
                    data={listData || []}
                    searchKey="title description"
                    searchPlaceholder={t("notes.search_notes")}
                    onSearch={handleSearch}
                    totalCount={total}
                    currentPage={currentPage}
                    limit={limit}
                    totalPages={Math.ceil(total / limit) || 1}
                    onPageChange={handlePageChange}
                    handleLimitChange={handleLimitChange}
                    showCheckbox={false}
                    showPagination
                    isLoading={isFetching}
                    loadingComponent={<Loading />}
                    emptyState={
                        <div className="py-10 text-center text-muted-foreground">
                            {isError ? t("notes.load_failed") : t("notes.no_notes_found")}
                        </div>
                    }
                    headerFilters={
                        showGuardFilter &&
                        (adminData?.userType !== UserType.SUPERVISOR ||
                            permissions.includes("guard_list")) ? (
                            <GuardSearchSelect
                                guards={guardData || []}
                                value={guardId || "all"}
                                onChange={(value: string) => {
                                    setGuardId(value === "all" ? "" : value);
                                    setCurrentPage(1);
                                }}
                                placeholder={t("scheduling.select_guard")}
                                searchPlaceholder={t("guard_module.search_site_here")}
                                noResultsText={t("general_module.no_guards_found")}
                                extraOption={{ _id: "all", name: t("common.all") }}
                                clearSentinelId="all"
                                triggerClassName="input-class text-muted w-[160px] h-10 text-sm"
                            />
                        ) : undefined
                    }
                    headerActions={
                        canAddNote ? (
                            <Button
                                type="button"
                                onClick={() => setOpenNoteModal(true)}
                                disabled={isCompanyContextLoading}
                            >
                                <Plus className="mr-2 h-4 w-4" />
                                {t(getAddNoteButtonLabelKey(noteType))}
                            </Button>
                        ) : undefined
                    }
                />
            )}

            {selectedNote && (
                <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
                    <DialogContent className="max-w-2xl bg-card rounded-2xl shadow-xl border border-border">
                        <DialogHeader className="px-6 py-4 border-b border-border">
                            <DialogTitle className="text-xl font-semibold text-foreground">
                                {t("notes.note_details")}
                            </DialogTitle>
                        </DialogHeader>
                        <div className="p-6 space-y-6">
                            {showEmployeeNameColumn && (
                                <div>
                                    <span className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
                                        {t("notes.employee_name")}
                                    </span>
                                    <p className="text-sm font-medium text-foreground">
                                        {resolveNoteEmployeeName(selectedNote)}
                                    </p>
                                </div>
                            )}
                            {showSiteNameColumn && (
                                <div>
                                    <span className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
                                        {t("site.site_name")}
                                    </span>
                                    <p className="text-sm font-medium text-foreground">
                                        {resolveNoteSiteName(selectedNote)}
                                    </p>
                                </div>
                            )}
                            <div>
                                <span className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
                                    {t("notes.date_created")}
                                </span>
                                <p className="text-sm text-foreground">
                                    {selectedNote.createdAt
                                        ? formatDateInTimezone(
                                              selectedNote.createdAt,
                                              companyTimezone,
                                              "DD MMM YYYY, hh:mm A"
                                          )
                                        : "-"}
                                </p>
                            </div>
                            <div className="border-t border-border pt-4">
                                <span className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
                                    {t("notes.title")}
                                </span>
                                <p className="text-sm font-medium text-foreground">
                                    {selectedNote.title || "-"}
                                </p>
                            </div>
                            <div className="border-t border-border pt-4">
                                <span className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
                                    {t("notes.description")}
                                </span>
                                <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">
                                    {selectedNote.description || "-"}
                                </p>
                            </div>
                        </div>
                    </DialogContent>
                </Dialog>
            )}

            {canAddNote && openNoteModal && (
                <NoteFormModal
                    open={openNoteModal}
                    close={() => setOpenNoteModal(false)}
                    noteType={noteType}
                    siteId={isSiteUser ? siteId : undefined}
                    companyId={
                        noteType === NoteType.COMPANY
                            ? contextId
                            : isSiteUser
                              ? companyId
                              : adminData?.userType === UserType.COMPANY ||
                                  adminData?.userType === UserType.SUPERVISOR
                                ? contextId
                                : undefined
                    }
                    userId={userId}
                    userType={adminData?.userType}
                    t={t}
                    onSuccess={() => {
                        setOpenNoteModal(false);
                        refetch();
                    }}
                />
            )}
        </>
    );
}
