"use client";

import { Button } from "@/components/ui/button";
import { EyeIcon, Trash2, Download } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import Swal from "sweetalert2";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "../tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { handleApiError } from "@/lib/validation";
import { sitesList } from "@/actions/siteAction";
import { getGuardList } from "@/actions/authAction";
import DatePickerRange from "@/components/ui/DatePicker";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmployeeSelectOption } from "@/components/common/EmployeeSelectOption";
import { deleteVisitor, listvisitor, visitor, exportVisitorApi } from "@/actions/visitorAction";
import VisitorModel from "@/modals/visitorModel";
import { UserType, ExportFormat } from "@/actions/clientCommon";
import {
  EntityDetailLink,
  resolveCompanyIdForDetailLink,
  resolveEntityId,
} from "@/components/common/EntityDetailLink";
import { useParams } from "next/navigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { convertToEnglishNumerals, formatTableRowIndex } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { toast } from "react-toastify";
import moment from "moment";
const VisitorList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
  const [searchText, setSearchText] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [siteId, setSiteId] = useState<string>("");
  const [guardId, setGuardId] = useState<string>("");
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [openModal, setOpenModal] = useState(false);
  const [editData, setEditData] = useState<visitor | null>(null);
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const { permissions } = permissionProvider();
  const companyTimezone = adminData?.attendanceTimezone ?? "";
  const params = useParams() as { webUser?: string };
  const webUser = params?.webUser || "";
  const companyId = resolveCompanyIdForDetailLink(adminData);

  const handleSetStartDate = (date: Date | null) => setStartDate(date);
  const handleSetEndDate = (date: Date | null) => setEndDate(date);

  const [isDownloadingExcel, setIsDownloadingExcel] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  const handleExportExcel = async () => {
    try {
      setIsDownloadingExcel(true);
      const params = {
        search: searchText,
        siteId: siteId,
        guardId: guardId,
        fromDate: startDate ? formatDateInTimezone(startDate, companyTimezone, "YYYY-MM-DD") : undefined,
        toDate: endDate ? formatDateInTimezone(endDate, companyTimezone, "YYYY-MM-DD") : undefined,
      };
      const response = await exportVisitorApi(params, ExportFormat.EXCEL);
      if (!response || response.error) {
        toast.error(response?.message || t("common.download_excel_error") || "Error downloading Excel");
        return;
      }
      const buffer = new Uint8Array(response);
      const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `visitor-report-${moment().format("YYYYMMDDHHmmss")}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success(t("common.download_success") || "Report downloaded successfully");
    } catch (error) {
      console.error(error);
      toast.error(t("common.download_excel_error") || "Error downloading Excel");
    } finally {
      setIsDownloadingExcel(false);
    }
  };

  const handleExportPdf = async () => {
    try {
      setIsDownloadingPdf(true);
      const params = {
        search: searchText,
        siteId: siteId,
        guardId: guardId,
        fromDate: startDate ? formatDateInTimezone(startDate, companyTimezone, "YYYY-MM-DD") : undefined,
        toDate: endDate ? formatDateInTimezone(endDate, companyTimezone, "YYYY-MM-DD") : undefined,
      };
      const response = await exportVisitorApi(params, ExportFormat.PDF);
      if (!response || response.error) {
        toast.error(response?.message || t("common.download_pdf_error") || "Error downloading PDF");
        return;
      }
      const buffer = new Uint8Array(response);
      const blob = new Blob([buffer], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `visitor-report-${moment().format("YYYYMMDDHHmmss")}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success(t("common.download_success") || "Report downloaded successfully");
    } catch (error) {
      console.error(error);
      toast.error(t("common.download_pdf_error") || "Error downloading PDF");
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const { data: siteData } = useQuery(
    useMemo(() => ["siteList"], []),
    async () => {
      const response = await sitesList({});
      if (response?.status == 2) {
        handleApiError(response);
      }
      return response?.data;
    },
    {
      enabled:
        adminData?.userType !== UserType.SITE_MANAGEMENT &&
        (adminData?.userType !== UserType.COMPANY_ROLE || permissions.includes("site_list")),
      refetchOnWindowFocus: false,
    }
  );

  const { data: guardData } = useQuery(
    useMemo(() => ["guard-list"], []),
    async () => {
      const response = await getGuardList({});
      return response?.data;
    },
    {
      enabled: true && (adminData?.userType !== UserType.COMPANY_ROLE || permissions.includes("employee_list")),
      refetchOnWindowFocus: false,
    }
  );

  const {
    data: listData,
    isLoading: isListLoading,
    refetch,
  } = useQuery(
    useMemo(
      () => ["visitor-list", currentPage, limit, searchText, siteId, guardId, endDate],
      [currentPage, limit, searchText, siteId, guardId, endDate]
    ),
    async () => {
      const response = await listvisitor({
        search: searchText,
        page: currentPage,
        limit: limit,
        siteId: siteId,
        guardId: guardId,
        fromDate: startDate ? formatDateInTimezone(startDate, companyTimezone, "YYYY-MM-DD") : "",
        toDate: endDate ? formatDateInTimezone(endDate, companyTimezone, "YYYY-MM-DD") : "",
      });
      if (response?.status == 2) {
        handleApiError(response);
      }
      setTotal(response.meta.total);
      return response.data;
    },
    {
      enabled: true,
      refetchOnWindowFocus: false,
    }
  );

  // Handle search input
  const handleSearch = (value: string) => {
    setSearchText(value);
    setCurrentPage(1); // Reset to first page when searching
  };

  // Handle page change
  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  // Handle rows per page change
  const handleLimitChange = (newLimit: number) => {
    setLimit(newLimit);
    setCurrentPage(1); // Reset to first page when changing limit
  };

  const handleViewData = (data: visitor) => {
    setEditData(data);
    setOpenModal(true);
  };

  // Handle modal close
  const handleModalClose = () => {
    setOpenModal(false);
    setEditData(null);
  };

  const handleDelete = async (data: visitor) => {
    const confirmed = await Swal.fire({
      title: t("visitor.deleteConfirmTitle"),
      text: t("visitor.deleteConfirmText"),
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: t("common.yes"),
      cancelButtonText: t("common.cancel"),
      showLoaderOnConfirm: true,
      preConfirm: async () => {
        try {
          const response = await deleteVisitor(data?._id);
          if (response.status == 2) {
            Swal.fire(t("common.error"), `${response.error.error}` || t("common.failedToDelete"), "error");
            return false;
          } else {
            Swal.fire(t("common.success"), t("visitor.deleteSuccess"), "success");
            return true;
          }
        } catch (error: any) {
          Swal.fire(t("common.error"), error.message || t("common.failedToDelete"), "error");
          return false;
        }
      },
      allowOutsideClick: () => !Swal.isLoading(),
    });
    if (confirmed.isConfirmed) {
      refetch();
    }
  };

  // Define table columns for visitor log
  const columns: ColumnDef<any>[] = [
    {
      accessorKey: "id",
      header: t("general_module.id"),
      cell: ({ row }) => (
        <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
      ),
    },
    {
      accessorKey: "visitorPassId",
      header: "Pass ID",
      cell: ({ row }) => (
        <Badge variant="lightPrimary" className="font-mono text-xs">
          {row.original.visitorPassId || "-"}
        </Badge>
      ),
    },
    {
      accessorKey: "guard.name",
      header: t("guard_module.guard_name"),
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
      header: t("site.site_management") || "Site Management",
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
      accessorKey: "name",
      header: t("visitor.visitor_name"),
      cell: ({ row }) => <TableTruncatedCell value={row.original.name} />,
    },
    {
      accessorKey: "purpose",
      header: t("visitor.purpose"),
      cell: ({ getValue }) => {
        const purposeMap: Record<number, string> = {
          1: t("visitor.purpose_visitor"),
          2: t("visitor.purpose_meeting"),
          3: t("visitor.purpose_delivery"),
          4: t("visitor.purpose_interview"),
          5: t("visitor.purpose_maintenance"),
          6: t("visitor.purpose_other"),
        };
        return purposeMap[getValue() as number] || "-";
      },
    },
    {
      accessorKey: "checkIn",
      header: t("visitor.check_in") || "Check In",
      cell: ({ getValue }) => {
        const value = getValue() as string | undefined;
        return formatDateInTimezone(value, companyTimezone, "DD-MM-YYYY, hh:mm A");
      },
    },
    {
      accessorKey: "checkOut",
      header: t("visitor.check_out") || "Check Out",
      cell: ({ getValue }) => {
        const value = getValue() as string | undefined;
        return formatDateInTimezone(value, companyTimezone, "DD-MM-YYYY, hh:mm A");
      },
    },
    {
      id: "actions",
      header: t("general_module.action") || "Actions",
      cell: ({ row }) => (
        <TooltipProvider>
          <div className="flex items-center gap-2">
            {/* View button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button size="icon-sm" variant="lightPrimary" onClick={() => handleViewData(row.original)}>
                  <EyeIcon size={20} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>{t("general_module.view")}</p>
              </TooltipContent>
            </Tooltip>
            {adminData?.userType !== UserType.SITE_MANAGEMENT &&
              ([UserType.COMPANY].includes(adminData?.userType) ||
                ([UserType.COMPANY_ROLE].includes(adminData?.userType) &&
                  permissions.includes("visitor_delete"))) && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button size="icon-sm" variant="lightDanger" onClick={() => handleDelete(row.original)}>
                      <Trash2 size={20} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>{t("general_module.delete")}</p>
                  </TooltipContent>
                </Tooltip>
              )}
          </div>
        </TooltipProvider>
      ),
    },
  ];

  return (
    <>
      <DataTable
        tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
        columns={columns}
        data={listData || []}
        searchKey="name mobile vehicleNo notes"
        searchPlaceholder={t("general_module.search")}
        onSearch={handleSearch}
        totalCount={total}
        currentPage={currentPage}
        limit={limit}
        totalPages={Math.ceil(total / limit)}
        onPageChange={handlePageChange}
        handleLimitChange={handleLimitChange}
        showCheckbox={false}
        showPagination={true}
        isLoading={isListLoading}
        loadingComponent={<Loading />}
        headerFilters={
          <>
            {adminData?.userType !== UserType.SITE_MANAGEMENT &&
              (adminData?.userType !== UserType.COMPANY_ROLE || permissions.includes("site_list")) && (
                <Select
                  value={siteId}
                  onValueChange={(value) => {
                    setSiteId(value === "all" ? "" : value);
                    setCurrentPage(1);
                  }}
                >
                  <SelectTrigger className="input-class text-muted w-[220px] h-10 text-sm">
                    <SelectValue placeholder={t("shifting.select_site") || "Select Site Management"} />
                  </SelectTrigger>
                  <SelectContent showSearch={true} searchPlaceholder={t("guard_module.search_site") || "Search site..."}>
                    <SelectGroup>
                      <SelectItem value="all">{t("attendance.all_sites") || "All"}</SelectItem>
                      {(siteData || []).map((site: any) => (
                        <SelectItem key={site._id} value={site._id}>
                          {site.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              )}
            {(adminData?.userType !== UserType.COMPANY_ROLE || permissions.includes("employee_list")) && (
              <Select
                value={guardId}
                onValueChange={(value) => {
                  setGuardId(value === "all" ? "" : value);
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger className="input-class text-muted w-[180px] h-10 text-sm">
                  <SelectValue placeholder={t("scheduling.select_guard") || "Select Employee"} />
                </SelectTrigger>
                <SelectContent showSearch={true} searchPlaceholder={t("guard_module.search_employee") || "Search employee..."}>
                  <SelectGroup>
                    <SelectItem value="all">{t("attendance.all_guards") || "All"}</SelectItem>
                    {(guardData || []).map((guard: any) => (
                      <SelectItem key={guard._id} value={guard._id}>
                        <EmployeeSelectOption name={guard.name} email={guard.email} />
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            )}
            <div>
              <DatePickerRange
                noMaxDate={true}
                startDate={startDate}
                endDate={endDate}
                setStartDate={handleSetStartDate}
                setEndDate={handleSetEndDate}
                timezone={companyTimezone}
              />
            </div>
          </>
        }
        headerActions={
          total > 0 ? (
            <>
              <Button
                variant="outline"
                size="sm"
                className="w-full sm:w-auto"
                onClick={handleExportExcel}
                disabled={isDownloadingExcel}
              >
                <Download className="mr-2 h-4 w-4" />
                {isDownloadingExcel ? t("common.downloading") || "Downloading..." : t("common.export_excel") || "Export Excel"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleExportPdf}
                disabled={isDownloadingPdf}
              >
                <Download className="mr-2 h-4 w-4" />
                {isDownloadingPdf ? t("common.downloading") || "Downloading..." : t("common.export_pdf") || "Export PDF"}
              </Button>
            </>
          ) : undefined
        }
      />
      {openModal && <VisitorModel open={openModal} close={handleModalClose} editData={editData} t={t} />}
    </>
  );
};

export default VisitorList;
