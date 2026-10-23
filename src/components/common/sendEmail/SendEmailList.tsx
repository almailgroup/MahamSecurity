"use client";

import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { EyeIcon, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DataTable } from "@/components/common/tables/DataTable";
import {
  DATA_TABLE_TRUNCATABLE_CLASS,
  TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import Loading from "@/components/common/loader";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { getSendEmailList } from "@/actions/sendEmailAction";
import SendEmailModal from "@/modals/SendEmailModal";
import SendEmailViewModal, {
  type SendEmailViewData,
} from "@/modals/SendEmailViewModal";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import DatePickerRange from "@/components/ui/DatePicker";

const normalizeContents = (contents: any): Record<string, { subject?: string; description?: string }> => {
  if (!contents) return {};
  if (contents instanceof Map) return Object.fromEntries(contents.entries());
  if (typeof contents === "object") return contents;
  return {};
};

const toPlainText = (html?: string) =>
  String(html || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

const SendEmailList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
  const [searchText, setSearchText] = useState("");
  const [visibleToFilter, setVisibleToFilter] = useState("");
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [viewData, setViewData] = useState<SendEmailViewData | null>(null);
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const { permissions } = permissionProvider();
  const companyTimezone = adminData?.attendanceTimezone;

  const canAdd =
    [UserType.ADMIN, UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) &&
      permissions.includes("admin_send_email_add")) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
      permissions.includes("company_send_email_add"));

  const {
    data: listData,
    isLoading: isListLoading,
    refetch,
  } = useQuery(
    useMemo(
      () => [
        "send-email-list",
        searchText,
        visibleToFilter,
        startDate,
        endDate,
        currentPage,
        limit,
      ],
      [searchText, visibleToFilter, startDate, endDate, currentPage, limit]
    ),
    async () => {
      const response = await getSendEmailList({
        search: searchText,
        page: currentPage,
        limit,
        ...(visibleToFilter && visibleToFilter !== "all"
          ? { targetType: visibleToFilter }
          : {}),
        fromDate: startDate
          ? formatDateInTimezone(startDate, companyTimezone, "YYYY-MM-DD")
          : undefined,
        toDate: endDate
          ? formatDateInTimezone(endDate, companyTimezone, "YYYY-MM-DD")
          : undefined,
      });
      if ((response as any)?.status === 2) {
        setTotal(0);
        return { data: [], meta: { total: 0 } };
      }
      setTotal(response?.meta?.total || 0);
      return {
        ...response,
        data: Array.isArray(response?.data) ? response.data : [],
      };
    },
    {
      enabled: true,
      refetchOnWindowFocus: false,
      keepPreviousData: true,
    }
  );

  const columns = useMemo<ColumnDef<any>[]>(
    () => [
      {
        accessorKey: "index",
        header: t("common.no") || "#",
        cell: ({ row }) => formatTableRowIndex(row.index, limit, currentPage, lng),
      },
      {
        accessorKey: "subject",
        header: t("send_email.subject"),
        meta: { className: DATA_TABLE_TRUNCATABLE_CLASS },
        cell: ({ row }) => {
          const contents = normalizeContents(row.original.contents);
          const text = row.original.subject || contents?.en?.subject || "-";
          return <TableTruncatedCell value={text} />;
        },
      },
      {
        accessorKey: "description",
        header: t("send_email.description"),
        meta: { className: DATA_TABLE_TRUNCATABLE_CLASS },
        cell: ({ row }) => {
          const contents = normalizeContents(row.original.contents);
          const text =
            toPlainText(
              row.original.description ||
                contents?.en?.description ||
                row.original.message ||
                ""
            ) || "-";
          return <TableTruncatedCell value={text} />;
        },
      },
      {
        accessorKey: "targetType",
        header: t("announcement.source") || t("send_email.send_to"),
        meta: { className: DATA_TABLE_TRUNCATABLE_CLASS },
        cell: ({ row }) => {
          const targetType = row.original.targetType;
          const label =
            targetType === "site_management"
              ? t("announcement.target_site_management") || "Site Management"
              : targetType === "site_supervisor" || targetType === "site"
                ? t("announcement.target_site_supervisor") ||
                  t("announcement.target_site") ||
                  "Site Supervisor"
                : targetType === "guard"
                  ? t("announcement.target_guard") || "Employee"
                  : targetType === "company"
                    ? t("announcement.target_company") || t("send_email.company")
                    : "-";
          const selected = (row.original.selectedTargets || [])
            .map((item: any) => item?.name)
            .filter(Boolean)
            .slice(0, 3)
            .join(", ");
          const totalSelected = (row.original.selectedTargets || []).length;
          const more = totalSelected > 3 ? ` +${totalSelected - 3}` : "";
          const text = label !== "-" && selected ? `${label}: ${selected}${more}` : label;
          return <TableTruncatedCell value={text} />;
        },
      },
      {
        accessorKey: "createdAt",
        header: t("send_email.sent_at"),
        cell: ({ row }) =>
          row.original.createdAt
            ? formatDateInTimezone(row.original.createdAt, companyTimezone, "DD MMM YYYY, hh:mm A")
            : "-",
      },
      {
        id: "actions",
        header: t("general_module.action") || t("common.action") || "Action",
        cell: ({ row }) => (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon-sm"
                  variant="lightSecondary"
                  onClick={() => {
                    setViewData(row.original);
                    setViewOpen(true);
                  }}
                >
                  <EyeIcon size={20} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>{t("general_module.view") || t("send_email.view_email")}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ),
      },
    ],
    [t, lng, currentPage, limit]
  );

  return (
    <>
      <DataTable
        tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
        columns={columns}
        data={listData?.data || []}
        searchKey="subject message"
        searchPlaceholder={t("common.search")}
        onSearch={(value) => {
          setSearchText(value);
          setCurrentPage(1);
        }}
        totalCount={total}
        currentPage={currentPage}
        limit={limit}
        totalPages={Math.ceil(total / limit) || 1}
        onPageChange={setCurrentPage}
        handleLimitChange={(size) => {
          setLimit(size);
          setCurrentPage(1);
        }}
        showCheckbox={false}
        showPagination={true}
        isLoading={isListLoading}
        loadingComponent={<Loading />}
        inlineHeaderFilters
        headerDatePicker={
          <DatePickerRange
            className="!px-0 w-full"
            noMaxDate
            startDate={startDate}
            endDate={endDate}
            setStartDate={(date) => {
              setStartDate(date);
              setCurrentPage(1);
            }}
            setEndDate={(date) => {
              setEndDate(date);
              setCurrentPage(1);
            }}
            timezone={companyTimezone}
          />
        }
        headerFilters={
          <Select
            value={visibleToFilter || undefined}
            onValueChange={(value) => {
              setVisibleToFilter(value === "all" ? "" : value);
              setCurrentPage(1);
            }}
          >
            <SelectTrigger className="input-class text-muted w-[200px] h-10 text-sm">
              <SelectValue placeholder={t("announcement.select_source")} />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="all">{t("announcement.all") || t("common.all") || "All"}</SelectItem>
                <SelectItem value="company">
                  {t("announcement.target_company") || t("send_email.company")}
                </SelectItem>
                <SelectItem value="site_management">
                  {t("announcement.target_site_management") || "Site Management"}
                </SelectItem>
                <SelectItem value="site_supervisor">
                  {t("announcement.target_site_supervisor") || "Site Supervisor"}
                </SelectItem>
                <SelectItem value="guard">
                  {t("announcement.target_guard") || "Employee"}
                </SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        }
        headerActions={
          canAdd ? (
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4 me-2" />
              {t("send_email.send_email")}
            </Button>
          ) : null
        }
      />

      {modalOpen && (
        <SendEmailModal
          open={modalOpen}
          close={() => setModalOpen(false)}
          t={t}
          onSuccess={() => refetch()}
        />
      )}

      {viewOpen && (
        <SendEmailViewModal
          open={viewOpen}
          close={() => {
            setViewOpen(false);
            setViewData(null);
          }}
          data={viewData}
          t={t}
          timezone={companyTimezone}
        />
      )}
    </>
  );
};

export default SendEmailList;
