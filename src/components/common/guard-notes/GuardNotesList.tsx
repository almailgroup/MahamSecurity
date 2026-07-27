"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "react-query";
import { getGuardList, getCompanyNotesList } from "@/actions/authAction";
import Loading from "../loader";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { handleApiError } from "@/lib/validation";
import { useAuthStore } from "@/hooks/useAuthStore";
import {
  EntityDetailLink,
  resolveCompanyIdForDetailLink,
  resolveEntityId,
} from "@/components/common/EntityDetailLink";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { EyeIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmployeeSelectOption } from "@/components/common/EmployeeSelectOption";

type GuardInfo = {
  _id: string;
  name: string;
  email: string;
  mobile: string;
  profileImage?: string;
};

type NoteItem = {
  _id: string;
  title: string;
  description: string;
  createdAt: string;
  userId: GuardInfo;
};

export default function GuardNotesList({ t, lng, webUser }: { t: (key: string) => string; lng: string; webUser: string }) {
  const [searchText, setSearchText] = useState("");
  const [inputSearch, setInputSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [guardFilter, setGuardFilter] = useState("");
  const [selectedNote, setSelectedNote] = useState<NoteItem | null>(null);
  const [isViewOpen, setIsViewOpen] = useState(false);

  const useStore = useAuthStore();
  const { adminData } = useStore();
  const isAuthReady = !!adminData;
  const companyId = resolveCompanyIdForDetailLink(adminData);

  // Fetch guard options for filtering
  const { data: guardOptions = [] } = useQuery(
    ["notesGuardFilterOptions"],
    async () => {
      const response = await getGuardList({ page: 1, limit: 1000 });
      if (response?.status === 2) {
        handleApiError(response);
        return [];
      }
      return (response.data as { _id: string; name: string }[]) ?? [];
    },
    {
      enabled: isAuthReady,
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    }
  );

  // Fetch guard notes
  const { data: notesData = [], isLoading } = useQuery(
    useMemo(
      () => ["companyNotesList", currentPage, limit, searchText, guardFilter],
      [currentPage, limit, searchText, guardFilter]
    ),
    async () => {
      const params: Record<string, string | number | undefined> = {
        page: currentPage,
        limit,
        search: searchText || undefined,
        guardId: guardFilter.trim() || undefined,
      };

      const response = await getCompanyNotesList(params);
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

  // Debounce inputSearch → searchText (400ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchText(inputSearch);
      setCurrentPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [inputSearch]);

  const handleSearch = (value: string) => {
    setInputSearch(value);
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const handleLimitChange = (newLimit: number) => {
    setLimit(newLimit);
    setCurrentPage(1);
  };

  const handleViewNote = (note: NoteItem) => {
    setSelectedNote(note);
    setIsViewOpen(true);
  };

  const columns = useMemo<ColumnDef<NoteItem>[]>(() => [
    {
      accessorKey: "id",
      header: t("guard_module.id"),
      cell: ({ row }) => (
        <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
      ),
    },
    {
      accessorKey: "userId.name",
      header: t("notes.employee_name") || "Employee Name",
      cell: ({ row }) => (
        <EntityDetailLink
          kind="guard"
          name={row.original.userId?.name}
          entityId={resolveEntityId(row.original.userId)}
          lng={lng}
          webUser={webUser}
          companyId={companyId}
        />
      ),
    },
    {
      accessorKey: "title",
      header: t("notes.title") || "Title",
      cell: ({ getValue }) => {
        const value = getValue() as string;
        return <span>{value && value.length > 20 ? value.substring(0, 20) + "..." : value}</span>;
      }
    },
    {
      accessorKey: "description",
      header: t("notes.description") || "Description",
      cell: ({ row }) => {
        const desc = row.original.description;
        return <div className="max-w-[400px] whitespace-pre-wrap">{desc && desc.length > 50 ? desc.substring(0, 50) + "..." : desc}</div>;
      },
    },
    {
      accessorKey: "createdAt",
      header: t("notes.date_created") || "Date Created",
      cell: ({ getValue }) => {
        const value = getValue();
        const timezone = adminData?.attendanceTimezone;
        return formatDateInTimezone(value as string, timezone, "DD-MM-YYYY hh:mm A");
      },
    },
    {
      id: "actions",
      header: t("company_module.actions") || "Actions",
      cell: ({ row }) => (
        <Button
          size="icon-sm"
          variant="lightSecondary"
          onClick={() => handleViewNote(row.original)}
        >
          <EyeIcon size={20} />
        </Button>
      )
    }
  ], [lng, currentPage, limit, adminData?.attendanceTimezone, t, webUser, companyId]);

  return (
    <>
      <DataTable
        tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
        columns={columns}
        data={notesData}
        searchKey="title"
        searchPlaceholder={t("notes.search_notes") || "Search notes..."}
        onSearch={handleSearch}
        totalCount={total}
        currentPage={currentPage}
        limit={limit}
        totalPages={Math.ceil(total / limit)}
        onPageChange={handlePageChange}
        handleLimitChange={handleLimitChange}
        showCheckbox={false}
        showPagination={true}
        isLoading={isLoading}
        loadingComponent={<Loading />}
        headerFilters={
          <Select
            value={guardFilter}
            onValueChange={(value) => {
              setGuardFilter(value === "all" ? "" : value);
              setCurrentPage(1);
            }}
          >
            <SelectTrigger className="input-class text-muted w-[250px] min-w-[250px] h-10">
              <SelectValue placeholder={t("notes.select_employee") || "Select Employee"} />
            </SelectTrigger>
            <SelectContent showSearch={true} searchPlaceholder={t("guard_module.search_employee") || "Search employee..."}>
              <SelectGroup>
                <SelectItem value="all">{t("attendance.all_guards") || "All"}</SelectItem>
                {(guardOptions || []).map((guard: any) => (
                  <SelectItem key={guard._id} value={guard._id}>
                    <EmployeeSelectOption name={guard.name} email={guard.email} />
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        }
      />

      {/* View Details Modal */}
      {selectedNote && (
        <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
          <DialogContent className="max-w-2xl bg-white dark:bg-[#050505] rounded-2xl shadow-xl border border-border">
            <DialogHeader className="px-6 py-4 border-b border-border">
              <DialogTitle className="text-xl font-semibold text-gray-900 dark:text-white">
                {t("notes.employee_notes") || "Employee Notes"}
              </DialogTitle>
            </DialogHeader>
            <div className="p-6 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="min-w-0">
                  <span className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
                    {t("notes.employee_name") || "Employee Name"}
                  </span>
                  <TableTruncatedCell
                    value={selectedNote.userId?.name}
                    className="text-sm font-medium text-foreground"
                  />
                </div>
                <div>
                  <span className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
                    {t("notes.date_created") || "Date Created"}
                  </span>
                  <p className="text-sm text-foreground">
                    {formatDateInTimezone(selectedNote.createdAt, adminData?.attendanceTimezone, "DD-MM-YYYY hh:mm A")}
                  </p>
                </div>
              </div>
              <div className="border-t border-border pt-4">
                <span className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
                  {t("notes.title") || "Title"}
                </span>
                <p className="text-sm font-medium text-foreground">{selectedNote.title || "-"}</p>
              </div>
              <div className="border-t border-border pt-4">
                <span className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
                  {t("notes.description") || "Description"}
                </span>
                <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">{selectedNote.description || "-"}</p>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
