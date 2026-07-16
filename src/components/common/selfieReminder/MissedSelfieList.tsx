"use client";

import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import moment from "moment-timezone";
import { getMissedSelfieRemindersApi } from "@/actions/selfieReminderAction";
import { sitesList } from "@/actions/siteAction";
import { handleApiError } from "@/lib/validation";
import Loading from "@/components/common/loader";
import { DataTable } from "@/components/common/tables/DataTable";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { SearchInput } from "@/components/ui/search-input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { UserType } from "@/actions/clientCommon";
import { formatTableRowIndex } from "@/utils/numeralUtils";

type MissedSelfieRow = {
  _id: string;
  sentAt?: string;
  deadlineAt?: string;
  guard?: { name?: string };
  site?: { name?: string };
  shift?: { shiftName?: string; startTime?: string; endTime?: string };
};

const MissedSelfieList = ({
  t,
  lng,
}: {
  t: (key: string, options?: Record<string, unknown>) => string;
  lng: string;
}) => {
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const userType = Number(adminData?.userType);
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [searchText, setSearchText] = useState("");
  const [searchInputValue, setSearchInputValue] = useState("");
  const [siteFilter, setSiteFilter] = useState("");
  const tz = adminData?.attendanceTimezone || moment.tz.guess();

  const showSiteFilter = [UserType.COMPANY, UserType.SUPERVISOR].includes(userType);

  const { data: siteOptions = [], isLoading: isSiteOptionsLoading } = useQuery(
    useMemo(() => ["sitesForMissedSelfieFilter", userType], [userType]),
    async () => {
      const response = await sitesList({ page: 1, limit: 500 });
      if (response?.status === 2) {
        handleApiError(response);
        return [];
      }
      return (response.data as { _id: string; name: string }[]) ?? [];
    },
    {
      enabled: showSiteFilter && !!adminData,
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    }
  );

  const { data = [], isLoading, isFetching } = useQuery(
    useMemo(
      () => ["missedSelfieReminders", currentPage, limit, searchText, siteFilter],
      [currentPage, limit, searchText, siteFilter]
    ),
    async () => {
      const response = await getMissedSelfieRemindersApi({
        page: currentPage,
        limit,
        search: searchText.trim() || undefined,
        siteId: siteFilter.trim() || undefined,
      });
      if (response?.status === 2) {
        handleApiError(response);
        return [];
      }
      setTotal(response?.meta?.total || 0);
      return (response?.data as MissedSelfieRow[]) || [];
    },
    {
      keepPreviousData: true,
      refetchOnWindowFocus: false,
      enabled: !!adminData,
    }
  );

  const submitSearch = () => {
    setSearchText(searchInputValue.trim());
    setCurrentPage(1);
  };

  const handleClearSearch = () => {
    setSearchInputValue("");
    setSearchText("");
    setCurrentPage(1);
  };

  const columns: ColumnDef<MissedSelfieRow>[] = useMemo(
    () => [
      {
        id: "id",
        header: t("guard_module.id") || "Id",
        cell: ({ row }) => (
          <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
        ),
      },
      {
        accessorKey: "guard.name",
        header: t("attendance.guard_name"),
        cell: ({ row }) => <TableTruncatedCell value={row.original.guard?.name} />,
      },
      {
        accessorKey: "site.name",
        header: t("attendance.site_name"),
        cell: ({ row }) => <TableTruncatedCell value={row.original.site?.name} />,
      },
      {
        id: "shift",
        header: t("selfie_reminder.missed_selfie_shift"),
        cell: ({ row }) => {
          const shift = row.original.shift;
          if (!shift?.shiftName) return "-";
          return (
            <span className="text-sm">
              {shift.shiftName}
              {shift.startTime && shift.endTime ? ` (${shift.startTime} - ${shift.endTime})` : ""}
            </span>
          );
        },
      },
      {
        accessorKey: "sentAt",
        header: t("selfie_reminder.missed_selfie_sent_at"),
        cell: ({ row }) =>
          row.original.sentAt
            ? formatDateInTimezone(row.original.sentAt, tz, "MMM DD, YYYY HH:mm")
            : "-",
      },
      {
        accessorKey: "deadlineAt",
        header: t("selfie_reminder.missed_selfie_deadline"),
        cell: ({ row }) =>
          row.original.deadlineAt
            ? formatDateInTimezone(row.original.deadlineAt, tz, "MMM DD, YYYY HH:mm")
            : "-",
      },
      {
        id: "status",
        header: t("attendance.attendance_status"),
        cell: () => (
          <Badge variant="secondary">{t("selfie_reminder.missed_selfie_status_pending")}</Badge>
        ),
      },
    ],
    [t, lng, limit, currentPage, tz]
  );

  if (isLoading && !data.length) return <Loading />;

  return (
    <DataTable
      columns={columns}
      data={data}
      totalCount={total}
      currentPage={currentPage}
      limit={limit}
      totalPages={Math.ceil(total / limit) || 1}
      onPageChange={setCurrentPage}
      handleLimitChange={(l) => {
        setLimit(l);
        setCurrentPage(1);
      }}
      showCheckbox={false}
      showPagination={true}
      isLoading={isFetching}
      headerFilters={
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            placeholder={t("common.search")}
            value={searchInputValue}
            onChange={setSearchInputValue}
            onSearch={submitSearch}
            onClear={handleClearSearch}
            className="w-[260px] shrink-0"
          />
          {showSiteFilter ? (
            <Select
              value={siteFilter || " "}
              onValueChange={(value) => {
                setSiteFilter(value === " " ? "" : value.trim());
                setCurrentPage(1);
              }}
              disabled={isSiteOptionsLoading}
            >
              <SelectTrigger className="input-class text-muted h-10 w-[180px] shrink-0">
                <SelectValue placeholder={t("guard_module.select_site")} />
              </SelectTrigger>
              <SelectContent
                className="z-50"
                showSearch={true}
                searchPlaceholder={t("guard_module.search_site") || "Search site..."}
              >
                <SelectGroup>
                  <SelectItem value=" ">{t("attendance.all_sites") || "All"}</SelectItem>
                  {siteOptions.map((site) => (
                    <SelectItem key={site._id} value={site._id}>
                      {site.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          ) : null}
        </div>
      }
    />
  );
};

export default MissedSelfieList;
