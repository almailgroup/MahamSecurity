"use client";

import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import moment from "moment-timezone";
import { Download } from "lucide-react";
import { toast } from "react-toastify";
import {
  exportMissedSelfieRemindersApi,
  getMissedSelfieRemindersApi,
} from "@/actions/selfieReminderAction";
import { sitesList } from "@/actions/siteAction";
import { ExportFormat, UserType } from "@/actions/clientCommon";
import { handleApiError } from "@/lib/validation";
import Loading from "@/components/common/loader";
import { DataTable } from "@/components/common/tables/DataTable";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import DatePickerRange from "@/components/ui/DatePicker";
import { useParams } from "next/navigation";
import {
  EntityDetailLink,
  resolveCompanyIdForDetailLink,
  resolveEntityId,
} from "@/components/common/EntityDetailLink";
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
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { formatLocalizedShiftLabel } from "@/helpers/shiftNameHelper";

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
  const params = useParams() as { webUser?: string };
  const webUser = params?.webUser || "";
  const companyId = resolveCompanyIdForDetailLink(adminData);
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [searchText, setSearchText] = useState("");
  const [searchInputValue, setSearchInputValue] = useState("");
  const [siteFilter, setSiteFilter] = useState("");
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [isDownloadingExcel, setIsDownloadingExcel] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const tz = adminData?.attendanceTimezone || moment.tz.guess();

  const showSiteFilter = [UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType);

  const formattedFromDate = startDate
    ? formatDateInTimezone(startDate, tz, "YYYY-MM-DD")
    : undefined;
  const formattedToDate = endDate
    ? formatDateInTimezone(endDate, tz, "YYYY-MM-DD")
    : undefined;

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
      () => [
        "missedSelfieReminders",
        currentPage,
        limit,
        searchText,
        siteFilter,
        startDate,
        endDate,
      ],
      [currentPage, limit, searchText, siteFilter, startDate, endDate]
    ),
    async () => {
      const response = await getMissedSelfieRemindersApi({
        page: currentPage,
        limit,
        search: searchText.trim() || undefined,
        siteId: siteFilter.trim() || undefined,
        fromDate: formattedFromDate,
        toDate: formattedToDate,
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

  const handleExport = async (exportType: ExportFormat) => {
    const isExcel = exportType === ExportFormat.EXCEL;
    try {
      isExcel ? setIsDownloadingExcel(true) : setIsDownloadingPdf(true);
      const response = await exportMissedSelfieRemindersApi(
        {
          search: searchText.trim() || undefined,
          siteId: siteFilter.trim() || undefined,
          fromDate: formattedFromDate,
          toDate: formattedToDate,
        },
        exportType
      );
      if (!response || response.error) {
        toast.error(
          isExcel
            ? t("common.download_excel_error") || "Error downloading Excel"
            : t("common.download_pdf_error") || "Error downloading PDF"
        );
        return;
      }

      const extension = isExcel ? "xlsx" : "pdf";
      const mimeType = isExcel
        ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        : "application/pdf";
      const blob = new Blob([new Uint8Array(response)], { type: mimeType });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `missed-selfie-actions-report-${moment().format("YYYYMMDDHHmmss")}.${extension}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success(t("common.download_success") || "Report downloaded successfully");
    } catch (error) {
      console.error(error);
      toast.error(
        isExcel
          ? t("common.download_excel_error") || "Error downloading Excel"
          : t("common.download_pdf_error") || "Error downloading PDF"
      );
    } finally {
      isExcel ? setIsDownloadingExcel(false) : setIsDownloadingPdf(false);
    }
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
        cell: ({ row }) => (
          <EntityDetailLink
            kind="guard"
            name={row.original.guard?.name}
            entityId={resolveEntityId(row.original.guard)}
            lng={lng}
            webUser={webUser}
            companyId={companyId}
          />
        ),
      },
      {
        accessorKey: "site.name",
        header: t("attendance.site_name"),
        cell: ({ row }) => (
          <EntityDetailLink
            kind="site"
            name={row.original.site?.name}
            entityId={resolveEntityId(row.original.site)}
            lng={lng}
            webUser={webUser}
            companyId={companyId}
          />
        ),
      },
      {
        id: "shift",
        header: t("selfie_reminder.missed_selfie_shift"),
        cell: ({ row }) => {
          const shift = row.original.shift;
          if (!shift?.shiftName) return "-";
          return (
            <span className="text-sm">{formatLocalizedShiftLabel(shift, lng)}</span>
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
    [t, lng, limit, currentPage, tz, webUser, companyId]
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
      inlineHeaderFilters
      headerActions={
        total > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleExport(ExportFormat.EXCEL)}
              disabled={isDownloadingExcel}
            >
              <Download className="mr-2 h-4 w-4" />
              {isDownloadingExcel
                ? t("common.downloading") || "Downloading..."
                : t("common.export_excel") || "Export Excel"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleExport(ExportFormat.PDF)}
              disabled={isDownloadingPdf}
            >
              <Download className="mr-2 h-4 w-4" />
              {isDownloadingPdf
                ? t("common.downloading") || "Downloading..."
                : t("common.export_pdf") || "Export PDF"}
            </Button>
          </div>
        ) : null
      }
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
              value={siteFilter}
              onValueChange={(value) => {
                setSiteFilter(value === " " || value === "all" ? "" : value.trim());
                setCurrentPage(1);
              }}
              disabled={isSiteOptionsLoading}
            >
              <SelectTrigger
                className="input-class text-muted h-10 w-[220px] shrink-0"
                title={t("guard_module.select_site") || "Select Site Management"}
              >
                <SelectValue placeholder={t("guard_module.select_site") || "Select Site Management"} />
              </SelectTrigger>
              <SelectContent
                className="z-50"
                showSearch={true}
                searchPlaceholder={t("guard_module.search_site") || "Search site..."}
              >
                <SelectGroup>
                  <SelectItem value=" ">{t("common.all") || "All"}</SelectItem>
                  {siteOptions.map((site) => (
                    <SelectItem key={site._id} value={site._id}>
                      {site.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          ) : null}
          <div className="w-[220px] shrink-0">
            <DatePickerRange
              className="!px-0 w-full"
              noMaxDate={false}
              startDate={startDate}
              endDate={endDate}
              setStartDate={(d) => {
                setStartDate(d);
                setCurrentPage(1);
              }}
              setEndDate={(d) => {
                setEndDate(d);
                setCurrentPage(1);
              }}
              timezone={tz}
            />
          </div>
        </div>
      }
    />
  );
};

export default MissedSelfieList;
