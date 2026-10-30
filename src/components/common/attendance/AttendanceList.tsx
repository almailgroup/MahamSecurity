"use client";
import clsx from "clsx";
import { useMemo, useState, useEffect, useRef } from "react";
import { Download } from "lucide-react";
import AttendanceListItem, { AttendanceData } from "./AttendanceListItem";
import { ATTENDANCE_LIST_GRID_CLASS } from "./attendanceListLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQuery } from "react-query";
import { handleApiError } from "@/lib/validation";
import { attendanceListApi, exportAttendanceListApi } from "@/actions/attendanceAction";
import Loading2 from "../loader2";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmployeeSelectOption } from "@/components/common/EmployeeSelectOption";
import { sitesList } from "@/actions/siteAction";
import { getGuardList, getProfile } from "@/actions/authAction";
import { siteSupervisorList } from "@/actions/siteSupervisorAction";
import { DailyAttendanceStatus, ExportFormat, UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import moment from "moment";
import { formatYear } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { useRouter, useSearchParams } from "next/navigation";
import DatePickerRange from "@/components/ui/DatePicker";
import { toast } from "react-toastify";
import { parseWorkforceTab, syncWorkforceToUrl } from "@/helpers/workforceUrlHelper";

type AttendanceWorkforceTab = "employee" | "siteSupervisor";

const ATTENDANCE_STATUS_FILTER_VALUES = [
  String(DailyAttendanceStatus.ABSENT),
  String(DailyAttendanceStatus.LEAVE),
] as const;

const CHECK_IN_TIMING_FILTER_VALUES = ["onTime", "late"] as const;

type PersonOption = {
  _id: string;
  name?: string;
  email?: string;
  userType?: number;
};

const AttendanceList = ({ t, lng }: { t: TranslationFunction; lng: string }) => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const statusFromUrl = searchParams?.get("status")?.trim();
  const checkInTimingFromUrl = searchParams?.get("checkInTiming")?.trim();
  const todayFromUrl = searchParams?.get("today") === "1";
  const workforceFromUrl = searchParams?.get("workforce")?.trim();

  // All months in descending order (Dec to Jan)
  const allMonthList = [
    { id: 12, name: t("month.dec") },
    { id: 11, name: t("month.nov") },
    { id: 10, name: t("month.oct") },
    { id: 9, name: t("month.sep") },
    { id: 8, name: t("month.aug") },
    { id: 7, name: t("month.jul") },
    { id: 6, name: t("month.jun") },
    { id: 5, name: t("month.may") },
    { id: 4, name: t("month.apr") },
    { id: 3, name: t("month.mar") },
    { id: 2, name: t("month.feb") },
    { id: 1, name: t("month.jan") },
  ];

  const [searchText, setSearchText] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(31);
  const [total, setTotal] = useState(0);
  const [siteId, setSiteId] = useState<string>("");
  const [guardId, setGuardId] = useState<string>("");
  const [workforceTab, setWorkforceTab] = useState<AttendanceWorkforceTab>(
    () => (parseWorkforceTab(workforceFromUrl) as AttendanceWorkforceTab | null) ?? "employee"
  );
  const [statusFilter, setStatusFilter] = useState("all");
  const [checkInTimingFilter, setCheckInTimingFilter] = useState("");
  const [todayOnly, setTodayOnly] = useState(false);
  const urlFiltersApplied = useRef(false);
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const { permissions } = permissionProvider();
  const companyTimezone = adminData?.attendanceTimezone;

  const isSiteSupervisorSelf = adminData?.userType === UserType.SITE_SUPERVISOR;
  const canFilterEmployees =
    !isSiteSupervisorSelf &&
    (adminData?.userType !== UserType.COMPANY_ROLE || permissions.includes("employee_list"));
  const canFilterSiteSupervisors =
    !isSiteSupervisorSelf &&
    (adminData?.userType !== UserType.COMPANY_ROLE || permissions.includes("site_supervisor_list"));
  const showPersonFilters = canFilterEmployees || canFilterSiteSupervisors;
  const showWorkforceTabs = canFilterEmployees && canFilterSiteSupervisors;

  const assigneeUserTypeFilter = useMemo(() => {
    if (showWorkforceTabs) {
      return workforceTab === "siteSupervisor"
        ? String(UserType.SITE_SUPERVISOR)
        : String(UserType.GUARD);
    }
    if (canFilterSiteSupervisors && !canFilterEmployees) {
      return String(UserType.SITE_SUPERVISOR);
    }
    if (canFilterEmployees) {
      return String(UserType.GUARD);
    }
    return "";
  }, [
    canFilterEmployees,
    canFilterSiteSupervisors,
    showWorkforceTabs,
    workforceTab,
  ]);

  useEffect(() => {
    if (!showWorkforceTabs) return;
    if (workforceTab === "siteSupervisor" && !canFilterSiteSupervisors) {
      setWorkforceTab("employee");
      setGuardId("");
    } else if (workforceTab === "employee" && !canFilterEmployees && canFilterSiteSupervisors) {
      setWorkforceTab("siteSupervisor");
      setGuardId("");
    }
  }, [canFilterEmployees, canFilterSiteSupervisors, showWorkforceTabs, workforceTab]);

  useEffect(() => {
    if (urlFiltersApplied.current) return;
    if (!statusFromUrl && !todayFromUrl && !checkInTimingFromUrl && !workforceFromUrl) return;

    urlFiltersApplied.current = true;
    if (
      statusFromUrl &&
      ATTENDANCE_STATUS_FILTER_VALUES.includes(
        statusFromUrl as (typeof ATTENDANCE_STATUS_FILTER_VALUES)[number]
      )
    ) {
      setStatusFilter(statusFromUrl);
    }
    if (
      checkInTimingFromUrl &&
      CHECK_IN_TIMING_FILTER_VALUES.includes(
        checkInTimingFromUrl as (typeof CHECK_IN_TIMING_FILTER_VALUES)[number]
      )
    ) {
      setCheckInTimingFilter(checkInTimingFromUrl);
    }
    const parsedWorkforce = parseWorkforceTab(workforceFromUrl) as AttendanceWorkforceTab | null;
    if (parsedWorkforce) {
      setWorkforceTab(parsedWorkforce);
    }
    if (todayFromUrl) {
      setTodayOnly(true);
      setFilterMode("range");
      const today = companyTimezone
        ? formatDateInTimezone(new Date(), companyTimezone, "YYYY-MM-DD")
        : new Date().toISOString().split("T")[0];
      const todayDate = new Date(`${today}T12:00:00`);
      setRangeStartDate(todayDate);
      setRangeEndDate(todayDate);
    }
  }, [statusFromUrl, checkInTimingFromUrl, todayFromUrl, workforceFromUrl, companyTimezone]);

  const [startYear, setStartYear] = useState<number | null>(null);
  const [startMonthIndex, setStartMonthIndex] = useState(""); // createdAt month (0-indexed)
  const currentYear = moment().year();
  const endYear = currentYear;

  const years = useMemo(() => {
    if (startYear === null) return [];
    return Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i);
  }, [startYear]);

  // Filter states
  const [filterMode, setFilterMode] = useState<"30days" | "monthly" | "range">("30days");
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [selectYear, setSelectYear] = useState(new Date().getFullYear().toString());
  const [rangeStartDate, setRangeStartDate] = useState<Date | null>(null);
  const [rangeEndDate, setRangeEndDate] = useState<Date | null>(null);
  const [isDownloadingExcel, setIsDownloadingExcel] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  const isCurrentYear = Number.parseInt(selectYear) === currentYear;

  // Get profile
  const { data: profileData, isLoading: profileLoading } = useQuery(
    useMemo(() => ["adminProfile"], []),
    async () => {
      const response = await getProfile({ isPermission: true });
      if (response?.status === 2) handleApiError(response);

      const createdAt = response?.data?.startDate || response?.data?.createdAt;
      if (createdAt) {
        const createdMoment = moment(createdAt);
        const createdYear = createdMoment.year();
        setStartYear(createdYear);
        setStartMonthIndex(createdAt);
      }
      return response?.data;
    },
    {
      enabled: true,
      refetchOnWindowFocus: false,
    }
  );
  const getMonthList = () => {
    if (profileLoading || startYear === null) return [];
    const currentMonth = new Date().getMonth() + 1; // getMonth() returns 0-11, so add 1
    const selectedYearNum = Number.parseInt(selectYear);

    const createdDate = startMonthIndex ? new Date(startMonthIndex) : null;
    const createdYear: any = createdDate?.getFullYear();
    const createdMonth = createdDate ? createdDate.getMonth() + 1 : 1; // Fixed: removed optional chaining

    if (selectedYearNum === currentYear) {
      // For current year, show months from current month down to created month (if created this year)
      if (createdYear === currentYear) {
        // If created this year, show from current month down to created month
        return allMonthList.filter((month) => month.id <= currentMonth && month.id >= createdMonth);
      } else {
        // If not created this year, show from current month down to January
        return allMonthList.filter((month) => month.id <= currentMonth);
      }
    } else if (createdDate && selectedYearNum === createdYear) {
      // For created year, show months from created month to December
      return allMonthList.filter((month) => month.id >= createdMonth);
    } else if (selectedYearNum > createdYear) {
      // For years after created year, show all 12 months
      return allMonthList;
    } else {
      // For years before created year, show no months (shouldn't happen if years array is correct)
      return [];
    }
  };

  const monthList = getMonthList();

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [
    filterMode,
    selectedMonth,
    selectYear,
    siteId,
    guardId,
    assigneeUserTypeFilter,
    statusFilter,
    checkInTimingFilter,
    todayOnly,
    rangeStartDate,
    rangeEndDate,
  ]);

  const resetFilterModeAfterRangeClear = () => {
    setTodayOnly(false);
    if (isCurrentYear) {
      setFilterMode("30days");
      setSelectedMonth(null);
    } else {
      setFilterMode("monthly");
      setSelectedMonth((prev) => prev ?? monthList[0]?.id ?? null);
    }
    setCurrentPage(1);
  };

  const handleRangeStartDate = (date: Date | null) => {
    setRangeStartDate(date);
    if (date) {
      setFilterMode("range");
      setTodayOnly(false);
      setSelectedMonth(null);
      setCurrentPage(1);
    }
  };

  const handleRangeEndDate = (date: Date | null) => {
    setRangeEndDate(date);
    if (date) {
      setFilterMode("range");
      setTodayOnly(false);
      setSelectedMonth(null);
      setCurrentPage(1);
    }
  };

  // When date range is cleared, restore default period filter (30 days / monthly)
  useEffect(() => {
    if (filterMode !== "range") return;
    if (rangeStartDate || rangeEndDate) return;
    resetFilterModeAfterRangeClear();
  }, [filterMode, rangeStartDate, rangeEndDate, isCurrentYear, monthList]);

  // Reset selected month when year changes if the month is not available in the new year
  useEffect(() => {
    const availableMonths = getMonthList();
    if (selectedMonth && !availableMonths.some((month) => month.id === selectedMonth)) {
      setSelectedMonth(null);
      setFilterMode("30days");
    }
  }, [selectYear, selectedMonth]);

  // Reset to monthly mode when switching away from current year
  useEffect(() => {
    if (!isCurrentYear && filterMode === "30days") {
      setFilterMode("monthly");
      // Set to the first available month if none selected
      if (!selectedMonth && monthList.length > 0) {
        setSelectedMonth(monthList[0].id);
      }
    }
  }, [isCurrentYear, filterMode, selectedMonth, monthList]);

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
        adminData?.userType !== UserType.SITE_SUPERVISOR &&
        (adminData?.userType !== UserType.COMPANY_ROLE || permissions.includes("site_list")),
      refetchOnWindowFocus: false,
    }
  );

  const { data: guardData, isFetched: guardsFetched } = useQuery(
    useMemo(() => ["attendance-guard-list"], []),
    async () => {
      const response = await getGuardList({});
      if (response?.status == 2) {
        handleApiError(response);
        return [];
      }
      return Array.isArray(response?.data) ? response.data : [];
    },
    {
      enabled: canFilterEmployees,
      refetchOnWindowFocus: false,
    }
  );

  const { data: siteSupervisorData, isFetched: siteSupervisorsFetched } = useQuery(
    useMemo(() => ["attendance-site-supervisor-list", siteId], [siteId]),
    async () => {
      const response = await siteSupervisorList({
        isActive: "1",
        page: 1,
        limit: 500,
        ...(siteId ? { siteId } : {}),
      });
      if (response?.status == 2) {
        handleApiError(response);
        return [];
      }
      return Array.isArray(response?.data) ? response.data : [];
    },
    {
      enabled: canFilterSiteSupervisors,
      keepPreviousData: true,
      refetchOnWindowFocus: false,
    }
  );

  const personOptions = useMemo((): PersonOption[] => {
    if (assigneeUserTypeFilter === String(UserType.SITE_SUPERVISOR)) {
      return canFilterSiteSupervisors
        ? (siteSupervisorData || []).map((supervisor: PersonOption) => ({
            _id: String(supervisor._id),
            name: supervisor.name,
            email: supervisor.email,
            userType: UserType.SITE_SUPERVISOR,
          }))
        : [];
    }
    return canFilterEmployees
      ? (guardData || []).map((guard: PersonOption) => ({
          _id: String(guard._id),
          name: guard.name,
          email: guard.email,
          userType: UserType.GUARD,
        }))
      : [];
  }, [
    assigneeUserTypeFilter,
    canFilterEmployees,
    canFilterSiteSupervisors,
    guardData,
    siteSupervisorData,
  ]);

  const isSiteSupervisorTab =
    assigneeUserTypeFilter === String(UserType.SITE_SUPERVISOR);

  const personFilterPlaceholder = useMemo(() => {
    if (isSiteSupervisorTab) {
      return t("scheduling.select_site_supervisor") || t("site.select_site_supervisor_filter");
    }
    return t("scheduling.select_guard") || "Select Employee";
  }, [isSiteSupervisorTab, t]);

  const personSearchPlaceholder = useMemo(() => {
    if (isSiteSupervisorTab) {
      return t("scheduling.search_site_supervisor") || t("site.search_site_supervisor");
    }
    return t("guard_module.search_employee") || "Search employee...";
  }, [isSiteSupervisorTab, t]);

  // Drop person selection when it is no longer in the visible options (e.g. site/type change)
  useEffect(() => {
    if (!guardId) return;
    const listsReady =
      (!canFilterEmployees || guardsFetched) &&
      (!canFilterSiteSupervisors || siteSupervisorsFetched);
    if (!listsReady) return;
    if (!personOptions.some((person: PersonOption) => person._id === guardId)) {
      setGuardId("");
    }
  }, [
    canFilterEmployees,
    canFilterSiteSupervisors,
    guardId,
    guardsFetched,
    personOptions,
    siteSupervisorsFetched,
  ]);

  // Calculate date range based on filter mode
  // API dates are sent in UTC; display is handled separately in IST
  const getDateRange = () => {
    if (todayOnly) {
      const today = companyTimezone
        ? formatDateInTimezone(new Date(), companyTimezone, "YYYY-MM-DD")
        : moment().format("YYYY-MM-DD");
      return { startDate: today, endDate: today };
    }

    if (filterMode === "range") {
      if (rangeStartDate && rangeEndDate) {
        if (companyTimezone) {
          return {
            startDate: formatDateInTimezone(rangeStartDate, companyTimezone, "YYYY-MM-DD"),
            endDate: formatDateInTimezone(rangeEndDate, companyTimezone, "YYYY-MM-DD"),
          };
        }
        return {
          startDate: moment(rangeStartDate).format("YYYY-MM-DD"),
          endDate: moment(rangeEndDate).format("YYYY-MM-DD"),
        };
      }
      return { startDate: "", endDate: "" };
    }

    const now = new Date();

    if (filterMode === "30days" && isCurrentYear) {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(now.getDate() - 30);
      // Add 1 day to endDate to ensure today's records are included (server may use < instead of <=)
      const tomorrow = new Date(now);
      tomorrow.setDate(now.getDate() + 1);
      return {
        startDate: thirtyDaysAgo.toISOString().split("T")[0],
        endDate: tomorrow.toISOString().split("T")[0],
      };
    } else if (filterMode === "monthly" && selectedMonth) {
      const year = Number.parseInt(selectYear);
      // Use company timezone to get the correct first/last day of the month
      const startDate = formatDateInTimezone(new Date(year, selectedMonth - 1, 1), companyTimezone, "YYYY-MM-DD");
      const endDate = formatDateInTimezone(new Date(year, selectedMonth, 0), companyTimezone, "YYYY-MM-DD");
      return { startDate, endDate };
    }

    return { startDate: "", endDate: "" };
  };

  const { startDate, endDate } = getDateRange();

  const buildExportParams = () => ({
    fromDate: startDate,
    toDate: endDate,
    assigneeId: guardId || undefined,
    assigneeUserType: assigneeUserTypeFilter || undefined,
    siteId: siteId || undefined,
    status: statusFilter === "all" ? undefined : statusFilter,
    checkInTiming: checkInTimingFilter || undefined,
  });

  const handleExportExcel = async () => {
    try {
      setIsDownloadingExcel(true);
      const response = await exportAttendanceListApi(buildExportParams(), ExportFormat.EXCEL);
      if (!response || response.error) {
        toast.error(t("common.download_excel_error"));
        return;
      }
      const buffer = new Uint8Array(response);
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `attendance-list-report-${moment().format("YYYYMMDDHHmmss")}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success(t("common.download_success") || "Report downloaded successfully");
    } catch (error) {
      console.error(error);
      toast.error(t("common.download_excel_error"));
    } finally {
      setIsDownloadingExcel(false);
    }
  };

  const handleExportPdf = async () => {
    try {
      setIsDownloadingPdf(true);
      const response = await exportAttendanceListApi(buildExportParams(), ExportFormat.PDF);
      if (!response || response.error) {
        toast.error(t("common.download_pdf_error"));
        return;
      }
      const buffer = new Uint8Array(response);
      const blob = new Blob([buffer], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `attendance-list-report-${moment().format("YYYYMMDDHHmmss")}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success(t("common.download_success") || "Report downloaded successfully");
    } catch (error) {
      console.error(error);
      toast.error(t("common.download_pdf_error"));
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const {
    data: attendanceList,
    isLoading,
    refetch,
  } = useQuery(
    useMemo(
      () => [
        "attendance-list",
        currentPage,
        limit,
        searchText,
        siteId,
        guardId,
        filterMode,
        selectedMonth,
        selectYear,
        startDate,
        endDate,
        statusFilter,
        checkInTimingFilter,
        assigneeUserTypeFilter,
        rangeStartDate,
        rangeEndDate,
      ],
      [
        currentPage,
        limit,
        searchText,
        siteId,
        guardId,
        filterMode,
        selectedMonth,
        selectYear,
        startDate,
        endDate,
        statusFilter,
        checkInTimingFilter,
        assigneeUserTypeFilter,
        todayOnly,
        rangeStartDate,
        rangeEndDate,
      ]
    ),
    async () => {
      const response = await attendanceListApi({
        search: searchText,
        page: currentPage,
        limit: limit,
        siteId: siteId,
        assigneeId: guardId,
        assigneeUserType: assigneeUserTypeFilter || undefined,
        fromDate: startDate,
        toDate: endDate,
        status: statusFilter === "all" ? undefined : statusFilter,
        checkInTiming: checkInTimingFilter || undefined,
      });
      if (response?.status == 2) {
        handleApiError(response);
      }
      setTotal(response.meta.total);
      return response.data;
    },
    {
      enabled: !!startDate && !!endDate,
      refetchOnWindowFocus: false,
    }
  );

  const handleMonthClick = (monthId: number) => {
    setRangeStartDate(null);
    setRangeEndDate(null);
    setTodayOnly(false);
    if (selectedMonth === monthId && filterMode === "monthly") {
      // If clicking the same month and current year, switch back to 30 days
      if (isCurrentYear) {
        setFilterMode("30days");
        setSelectedMonth(null);
      }
    } else {
      // Switch to monthly mode and select the month
      setFilterMode("monthly");
      setSelectedMonth(monthId);
    }
  };

  const handle30DaysClick = () => {
    if (isCurrentYear) {
      setRangeStartDate(null);
      setRangeEndDate(null);
      setTodayOnly(false);
      setFilterMode("30days");
      setSelectedMonth(null);
      setSelectYear(new Date().getFullYear().toString()); // Always set to current year
    }
  };


  // Calculate total pages
  const totalPages = Math.ceil(total / limit);

  // Pagination component
  const Pagination = () => {
    if (totalPages <= 1) return null;

    return (
      <div className="flex items-right justify-end px-4 py-3 border-t">
        <div className="flex items-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
            disabled={currentPage === 1}
          >
            {t("common.previous")}
          </Button>

          <div className="flex items-center gap-1">
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNum;
              if (totalPages <= 5) {
                pageNum = i + 1;
              } else if (currentPage <= 3) {
                pageNum = i + 1;
              } else if (currentPage >= totalPages - 2) {
                pageNum = totalPages - 4 + i;
              } else {
                pageNum = currentPage - 2 + i;
              }

              return (
                <Button
                  key={pageNum}
                  variant={currentPage === pageNum ? "default" : "outline"}
                  size="sm"
                  className="w-8 h-8 p-0"
                  onClick={() => setCurrentPage(pageNum)}
                >
                  {pageNum}
                </Button>
              );
            })}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
            disabled={currentPage === totalPages}
          >
            {t("common.next")}
          </Button>
        </div>
      </div>
    );
  };

  const filterSelectTriggerClass =
    "input-class text-muted h-9 w-[170px] max-w-full text-sm shrink-0 rounded-lg border border-border bg-white dark:bg-card";
  const personFilterSelectTriggerClass = isSiteSupervisorTab
    ? "input-class text-muted h-9 w-[220px] max-w-full text-sm shrink-0 rounded-lg border border-border bg-white dark:bg-card [&>span]:truncate"
    : filterSelectTriggerClass;
  const siteFilterSelectTriggerClass =
    "input-class text-muted h-9 w-[230px] max-w-full text-sm shrink-0 rounded-lg border border-border bg-white dark:bg-card";

  const periodButtonClass = (active: boolean) =>
    clsx(
      "h-9 shrink-0 rounded-lg border px-2.5 text-sm font-medium shadow-none transition-colors whitespace-nowrap",
      active
        ? "border-primary bg-primary text-white hover:bg-primary/90"
        : "border-border bg-transparent text-muted-foreground hover:bg-muted/50 dark:hover:bg-white/5"
    );

  const statusFilterOptions = [
    { value: "all", label: t("common.all") || "All" },
    { value: "onTime", label: t("dashboard.on_time_guards") },
    { value: "late", label: t("dashboard.late_checkins") },
    { value: String(DailyAttendanceStatus.ABSENT), label: t("attendance.filter_status.absent") },
    { value: String(DailyAttendanceStatus.LEAVE), label: t("attendance.filter_status.leave") },
  ];

  // Empty value shows "Select …" placeholder (same pattern as Employee List).
  const attendanceFilterValue =
    checkInTimingFilter || (statusFilter === "all" ? "" : statusFilter);

  const handleAttendanceFilterChange = (value: string) => {
    if (value === "all" || value === " " || !value.trim()) {
      setStatusFilter("all");
      setCheckInTimingFilter("");
    } else if (value === "onTime" || value === "late") {
      setStatusFilter("all");
      setCheckInTimingFilter(value);
    } else {
      setStatusFilter(value);
      setCheckInTimingFilter("");
    }
    setCurrentPage(1);
  };

  const attendanceCard = (
    <Card className="border-solid shadow-sm">
      <div className="flex flex-col h-full">
        <CardContent className="p-0">
          <div className="bg-white p-4 border-b dark:border-border dark:bg-card">
            <div className="flex w-full flex-col gap-3">
              <div className="flex w-full flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                  {showPersonFilters && (
                    <Select
                      value={guardId}
                      onValueChange={(value) => {
                        setGuardId(value === "all" || value === " " ? "" : value);
                        setCurrentPage(1);
                      }}
                    >
                      <SelectTrigger
                        className={personFilterSelectTriggerClass}
                        title={personFilterPlaceholder}
                      >
                        <SelectValue placeholder={personFilterPlaceholder} />
                      </SelectTrigger>
                      <SelectContent showSearch={true} searchPlaceholder={personSearchPlaceholder}>
                        <SelectGroup>
                          <SelectItem value="all">{t("common.all") || "All"}</SelectItem>
                          {personOptions.map((person) => (
                            <SelectItem key={person._id} value={person._id}>
                              <EmployeeSelectOption
                                name={person.name}
                                email={person.email}
                              />
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  )}

                  {adminData?.userType !== UserType.SITE_MANAGEMENT &&
                    adminData?.userType !== UserType.SITE_SUPERVISOR &&
                    (adminData?.userType !== UserType.COMPANY_ROLE ||
                      permissions.includes("site_list")) && (
                      <Select
                        value={siteId}
                        onValueChange={(value) => {
                          setSiteId(value === "all" || value === " " ? "" : value);
                          setCurrentPage(1);
                        }}
                      >
                        <SelectTrigger
                          className={siteFilterSelectTriggerClass}
                          title={t("guard_module.select_site") || "Select Site Management"}
                        >
                          <SelectValue
                            placeholder={t("guard_module.select_site") || "Select Site Management"}
                          />
                        </SelectTrigger>
                        <SelectContent
                          showSearch={true}
                          searchPlaceholder={
                            t("guard_module.search_site") || "Search Site Management..."
                          }
                        >
                          <SelectGroup>
                            <SelectItem value="all">{t("common.all") || "All"}</SelectItem>
                            {(siteData || []).map((site: any) => (
                              <SelectItem key={site._id} value={site._id}>
                                {site.name}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    )}

                  <Select
                    value={attendanceFilterValue}
                    onValueChange={handleAttendanceFilterChange}
                  >
                    <SelectTrigger
                      className={filterSelectTriggerClass}
                      title={t("common.select_status") || "Select Status"}
                    >
                      <SelectValue placeholder={t("common.select_status") || "Select Status"} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {statusFilterOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>

                  <div className="h-9 w-[200px] max-w-full shrink-0 [&_input]:h-9 [&_input]:rounded-lg [&_input]:border [&_input]:border-border [&_input]:px-3">
                    <DatePickerRange
                      className="!px-0 !py-0 h-9"
                      noMaxDate={true}
                      startDate={rangeStartDate}
                      endDate={rangeEndDate}
                      setStartDate={handleRangeStartDate}
                      setEndDate={handleRangeEndDate}
                      timezone={companyTimezone}
                      inputClassName="h-9 w-full text-sm px-3"
                    />
                  </div>
                </div>

                {total > 0 && (
                  <div className="flex h-9 shrink-0 flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9 shrink-0"
                      onClick={handleExportExcel}
                      disabled={isDownloadingExcel || !startDate || !endDate}
                    >
                      <Download className="mr-2 h-4 w-4" />
                      {isDownloadingExcel
                        ? t("common.downloading") || "Downloading..."
                        : t("common.export_excel") || "Export Excel"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 shrink-0"
                      onClick={handleExportPdf}
                      disabled={isDownloadingPdf || !startDate || !endDate}
                    >
                      <Download className="mr-2 h-4 w-4" />
                      {isDownloadingPdf
                        ? t("common.downloading") || "Downloading..."
                        : t("common.export_pdf") || "Export PDF"}
                    </Button>
                  </div>
                )}
              </div>

              <div className="flex w-full flex-wrap items-center justify-end gap-2">
                {isCurrentYear && (
                  <Button
                    type="button"
                    size="sm"
                    className={periodButtonClass(filterMode === "30days")}
                    onClick={handle30DaysClick}
                  >
                    {t("attendance.30_days")}
                  </Button>
                )}

                {monthList.map((month) => (
                  <Button
                    type="button"
                    size="sm"
                    key={month.id}
                    className={periodButtonClass(selectedMonth === month.id && filterMode === "monthly")}
                    onClick={() => handleMonthClick(month.id)}
                  >
                    {month.name}
                  </Button>
                ))}

                <Select value={selectYear} onValueChange={setSelectYear}>
                  <SelectTrigger className="input-class text-muted h-9 w-[90px] text-sm shrink-0 rounded-lg border border-border">
                    <SelectValue>{formatYear(+selectYear)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {years.map((year) => (
                        <SelectItem key={year} value={String(year)}>
                          {formatYear(year)}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <div className="flex-grow">
            <div className="h-full max-w-full overflow-x-auto">
              <div className="h-full flex flex-col min-w-[960px] overflow-x-auto max-w-full">
                {/* Table Header */}
                <div
                  className={`header ${ATTENDANCE_LIST_GRID_CLASS} shrink-0 items-center bg-gray-50 dark:bg-muted/40 text-gray-700 dark:text-gray-200 font-semibold text-sm border-b border-border`}
                >
                  <div className="min-w-0 px-3.5 py-3">{t("attendance.date")}</div>
                  <div className="min-w-0 px-3.5 py-3">
                    {isSiteSupervisorTab
                      ? t("scheduling.supervisor_name") ||
                        t("penalty.supervisor_name") ||
                        "Supervisor Name"
                      : t("scheduling.employee_name") ||
                        t("penalty.employee_name") ||
                        t("penalty.guard_name") ||
                        "Employee Name"}
                  </div>
                  <div className="min-w-0 px-3.5 py-3">{t("attendance.site_name")}</div>
                  <div className="py-3 text-center whitespace-nowrap">{t("attendance.visual")}</div>
                  <div className="py-3 text-center">{t("attendance.effective_hours")}</div>
                  <div className="py-3 text-center">{t("attendance.gross_hours")}</div>
                  <div className="py-3 text-center">{t("attendance.log")}</div>
                </div>

                {/* Table Body */}
                <div className="flex-grow">
                  {isLoading ? (
                    <div className="flex justify-center items-center py-10">
                      <Loading2 />
                    </div>
                  ) : attendanceList && attendanceList.length > 0 ? (
                    attendanceList.map((attendance: any) => (
                      <AttendanceListItem key={attendance._id} attendanceData={attendance} t={t} lng={lng} />
                    ))
                  ) : (
                    <div className="body w-full flex gap-2 text-muted border-b border-border cursor-pointer text-sm font-medium hover:bg-primary/5 relative justify-center items-center">
                      <p className="text-xl font-bold text-gray-400 text-center mt-10 mb-10">
                        {t("attendance.no_attendance_found")}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <Pagination />
        </CardContent>
      </div>
    </Card>
  );

  if (!showWorkforceTabs) {
    return attendanceCard;
  }

  return (
    <div className="space-y-6">
      <Tabs
        value={workforceTab}
        onValueChange={(value) => {
          const next = value as AttendanceWorkforceTab;
          setWorkforceTab(next);
          setGuardId("");
          setCurrentPage(1);
          syncWorkforceToUrl(router, searchParams, next);
        }}
        className="space-y-6"
      >
        <TabsList className="grid w-full max-w-[480px] grid-cols-2">
          <TabsTrigger value="employee">
            {t("attendance.tab_employees") || "Employees"}
          </TabsTrigger>
          <TabsTrigger value="siteSupervisor">
            {t("attendance.tab_site_supervisors") || "Site Supervisors"}
          </TabsTrigger>
        </TabsList>
        {attendanceCard}
      </Tabs>
    </div>
  );
};

export default AttendanceList;
