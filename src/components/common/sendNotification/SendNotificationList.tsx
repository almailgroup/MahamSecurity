"use client";

import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { EyeIcon, Plus, RotateCcw } from "lucide-react";
import Swal from "sweetalert2";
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
import {
  getSendNotificationList,
  resendSendNotificationApi,
} from "@/actions/sendNotificationAction";
import SendNotificationModal from "@/modals/SendNotificationModal";
import SendNotificationViewModal, {
  type SendNotificationViewData,
} from "@/modals/SendNotificationViewModal";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import DatePickerRange from "@/components/ui/DatePicker";

const normalizeContents = (contents: any): Record<string, { title?: string; description?: string }> => {
  if (!contents) return {};
  if (contents instanceof Map) return Object.fromEntries(contents.entries());
  if (typeof contents === "object") return contents;
  return {};
};

const SendNotificationList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
  const [searchText, setSearchText] = useState("");
  const [visibleToFilter, setVisibleToFilter] = useState("");
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [viewData, setViewData] = useState<SendNotificationViewData | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const { permissions } = permissionProvider();
  const companyTimezone = adminData?.attendanceTimezone;

  const canAdd =
    [UserType.ADMIN, UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) &&
      permissions.includes("admin_send_notification_add")) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
      permissions.includes("company_send_notification_add"));

  const {
    data: listData,
    isLoading: isListLoading,
    refetch,
  } = useQuery(
    useMemo(
      () => [
        "send-notification-list",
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
      const response = await getSendNotificationList({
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

  const handleResend = async (notificationId: string) => {
    const confirmed = await Swal.fire({
      title: t("send_notification.resend_confirm_title"),
      text: t("send_notification.resend_confirm_text"),
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: t("common.yes"),
      cancelButtonText: t("common.cancel"),
      showLoaderOnConfirm: true,
      preConfirm: async () => {
        setResendingId(notificationId);
        try {
          const response = await resendSendNotificationApi(notificationId);
          if ((response as any)?.status === 2) {
            const apiError = (response as any)?.error;
            const raw =
              (typeof apiError === "string" && apiError) ||
              apiError?.error ||
              apiError?.message ||
              "";
            const errorText =
              typeof raw === "string" && raw.includes("<!DOCTYPE html>")
                ? t("send_notification.something_went_wrong")
                : raw || t("send_notification.something_went_wrong");
            Swal.fire(t("common.error"), errorText, "error");
            return false;
          }
          Swal.fire(
            t("common.success"),
            response?.message || t("send_notification.resent_successfully"),
            "success"
          );
          return true;
        } catch (error: any) {
          Swal.fire(
            t("common.error"),
            error?.message || t("send_notification.something_went_wrong"),
            "error"
          );
          return false;
        } finally {
          setResendingId(null);
        }
      },
      allowOutsideClick: () => !Swal.isLoading(),
    });

    if (confirmed.isConfirmed) {
      refetch();
    }
  };

  const columns = useMemo<ColumnDef<any>[]>(
    () => [
      {
        accessorKey: "index",
        header: t("common.no") || "#",
        cell: ({ row }) => formatTableRowIndex(row.index, limit, currentPage, lng),
      },
      {
        accessorKey: "title",
        header: t("send_notification.title"),
        meta: { className: DATA_TABLE_TRUNCATABLE_CLASS },
        cell: ({ row }) => {
          const contents = normalizeContents(row.original.contents);
          const text =
            row.original.title ||
            contents?.en?.title ||
            "-";
          return <TableTruncatedCell value={text} />;
        },
      },
      {
        accessorKey: "description",
        header: t("send_notification.description"),
        meta: { className: DATA_TABLE_TRUNCATABLE_CLASS },
        cell: ({ row }) => {
          const contents = normalizeContents(row.original.contents);
          const text =
            row.original.description ||
            contents?.en?.description ||
            row.original.message ||
            "-";
          return <TableTruncatedCell value={text} />;
        },
      },
      {
        accessorKey: "targetType",
        header: t("send_notification.send_to"),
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
                    ? t("announcement.target_company") || t("send_notification.company")
                    : "-";
          const selected = (row.original.selectedTargets || [])
            .map((item: any) => item?.name)
            .filter(Boolean)
            .slice(0, 3)
            .join(", ");
          const totalSelected = (row.original.selectedTargets || []).length;
          const more = totalSelected > 3 ? ` +${totalSelected - 3}` : "";
          const text =
            label !== "-" && selected
              ? `${label}: ${selected}${more}`
              : label;
          return <TableTruncatedCell value={text} />;
        },
      },
      {
        accessorKey: "createdAt",
        header: t("send_notification.sent_at"),
        cell: ({ row }) =>
          row.original.createdAt
            ? formatDateInTimezone(row.original.createdAt, companyTimezone, "DD MMM YYYY, hh:mm A")
            : "-",
      },
      {
        id: "actions",
        header: t("general_module.action") || t("common.action") || "Action",
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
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
                  <p>{t("general_module.view") || t("send_notification.view_notification")}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            {canAdd && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      size="icon-sm"
                      variant="lightSecondary"
                      disabled={resendingId === row.original._id}
                      onClick={() => handleResend(String(row.original._id))}
                    >
                      <RotateCcw
                        size={18}
                        className={resendingId === row.original._id ? "animate-spin" : undefined}
                      />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>{t("send_notification.resend")}</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </div>
        ),
      },
    ],
    [t, lng, currentPage, limit, canAdd, resendingId]
  );

  return (
    <>
      <DataTable
        tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
        columns={columns}
        data={listData?.data || []}
        searchKey="title message"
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
                  {t("announcement.target_company") || t("send_notification.company")}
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
              {t("send_notification.send_notification")}
            </Button>
          ) : null
        }
      />

      {modalOpen && (
        <SendNotificationModal
          open={modalOpen}
          close={() => setModalOpen(false)}
          t={t}
          onSuccess={() => refetch()}
        />
      )}

      {viewOpen && (
        <SendNotificationViewModal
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

export default SendNotificationList;
