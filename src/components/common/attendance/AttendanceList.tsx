"use client";
import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react";
import clsx from "clsx";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { useMemo, useState, useEffect } from "react";
import AttendanceListItem, { AttendanceData } from "./AttendanceListItem";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useQuery } from "react-query";
import { handleApiError } from "@/lib/validation";
import { attendanceListApi } from "@/actions/attendanceAction";
import Loading2 from "../loader2";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { sitesList } from "@/actions/siteAction";
import { getGuardList, getProfile } from "@/actions/authAction";
import AttendanceCreateModal from "@/modals/AttendanceCreateModal";
import ManualAttendanceApprovalPromptModal, {
  ManualAttendanceApprovalRequestSummary,
} from "@/modals/ManualAttendanceApprovalPromptModal";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import moment from "moment";
import { formatYear } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";

const AttendanceList = ({ t, lng }: { t: TranslationFunction; lng: string }) => {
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
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const { permissions } = permissionProvider();
  const companyTimezone = adminData?.attendanceTimezone;

  const [openAttendanceModal, setOpenAttendanceModal] = useState(false);
  const [editAttendanceData, setEditAttendanceData] = useState<AttendanceData | null>(null);
  const [approvalPromptOpen, setApprovalPromptOpen] = useState(false);
  const [manualApprovalRequests, setManualApprovalRequests] = useState<
    ManualAttendanceApprovalRequestSummary[]
  >([]);
  const [startYear, setStartYear] = useState<number | null>(null);
  const [startMonthIndex, setStartMonthIndex] = useState(""); // createdAt month (0-indexed)
  const currentYear = moment().year();
  const endYear = currentYear;

  const years = useMemo(() => {
    if (startYear === null) return [];
    return Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i);
  }, [startYear]);

  // Filter states
  const [filterMode, setFilterMode] = useState<"30days" | "monthly">("30days");
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [selectYear, setSelectYear] = useState(new Date().getFullYear().toString());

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
  }, [filterMode, selectedMonth, selectYear, siteId, guardId]);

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
        adminData?.userType !== UserType.SITES &&
        (adminData?.userType !== UserType.SUPERVISOR || permissions.includes("site_list")),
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
      enabled: true && (adminData?.userType !== UserType.SUPERVISOR || permissions.includes("guard_list")),
      refetchOnWindowFocus: false,
    }
  );

  // Calculate date range based on filter mode
  // API dates are sent in UTC; display is handled separately in IST
  const getDateRange = () => {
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

  const {
    data: attendanceList,
    isFetching,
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
      ],
      [currentPage, limit, searchText, siteId, guardId, filterMode, selectedMonth, selectYear, startDate, endDate]
    ),
    async () => {
      const response = await attendanceListApi({
        search: searchText,
        page: currentPage,
        limit: limit,
        siteId: siteId,
        guardId: guardId,
        fromDate: startDate,
        toDate: endDate,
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
      setFilterMode("30days");
      setSelectedMonth(null);
      setSelectYear(new Date().getFullYear().toString()); // Always set to current year
    }
  };

  const handleAttendanceModalClose = () => {
    setOpenAttendanceModal(false);
    setEditAttendanceData(null);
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

  return (
    <Card className="border-solid shadow-sm">
      <div className="flex flex-col h-full">
        <CardContent className="p-0">
          {/* Filter Section */}
          <div className="bg-white p-4 border-b dark:border-border dark:bg-card">
            <div className="flex items-start justify-between xxl:flex-row flex-col-reverse gap-2">
              <div className="flex items-center gap-2">
                 {(adminData?.userType !== UserType.SUPERVISOR || permissions.includes("guard_list")) && (
                  <Select
                    value={guardId}
                    onValueChange={(value) => {
                      setGuardId(value === "all" ? "" : value);
                      setCurrentPage(1);
                    }}
                  >
                    <SelectTrigger className="input-class text-muted w-[150px] h-9 text-sm">
                      <SelectValue placeholder={t("scheduling.select_guard")} />
                    </SelectTrigger>
                    <SelectContent showSearch={true} searchPlaceholder={t("guard_module.search_employee") || "Search employee..."}>
                      <SelectGroup>
                        <SelectItem value="all">{t("attendance.all_guards") || "All"}</SelectItem>
                        {(guardData || []).map((guard: any) => (
                          <SelectItem key={guard._id} value={guard._id}>
                            {guard.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                )}
                {adminData?.userType !== UserType.SITES &&
                  (adminData?.userType !== UserType.SUPERVISOR || permissions.includes("site_list")) && (
                    <Select
                      value={siteId}
                      onValueChange={(value) => {
                        setSiteId(value === "all" ? "" : value);
                        setCurrentPage(1);
                      }}
                    >
                      <SelectTrigger className="input-class text-muted w-[150px] h-9 text-sm">
                        <SelectValue placeholder={t("shifting.select_site")} />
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
              </div>

              <div className="md:flex items-end gap-2">
                {/* Create Attendance */}
                {/* <Button
                  size="sm"
                  className="text-white hover:text-white shadow-none bg-primary"
                  onClick={() => handleCreateAttendanceData(attendanceList)}
                >
                  {t("attendance.create_attendance")}
                </Button> */}
                {/* 30 Days Button - Only show when current year is selected */}

                {/* Month Buttons */}
                <div className="flex items-center gap-1 flex-wrap xxl:justify-end">
                  {isCurrentYear && (
                    <Button
                      size="sm"
                      className={clsx(
                        "shadow-none transition-colors",
                        filterMode === "30days" 
                          ? "bg-primary text-white hover:bg-primary/90 border border-primary" 
                          : "bg-transparent border border-gray-200 dark:border-border text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5"
                      )}
                      onClick={handle30DaysClick}
                    >
                      {t("attendance.30_days")}
                    </Button>
                  )}

                  {monthList.map((month) => (
                    <Button
                      size="sm"
                      key={month.id}
                      className={clsx(
                        "shadow-none transition-colors",
                        selectedMonth === month.id && filterMode === "monthly"
                          ? "bg-primary text-white hover:bg-primary/90 border border-primary"
                          : "bg-transparent border border-gray-200 dark:border-border text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5"
                      )}
                      onClick={() => handleMonthClick(month.id)}
                    >
                      {month.name}
                    </Button>
                  ))}

                  {/* Year Selector */}
                  <Listbox value={selectYear} onChange={setSelectYear}>
                    <ListboxButton
                      className={clsx(
                        "relative block rounded-lg bg-white/5 border border-border text-left text-sm/6 w-[150px] p-2 py-1.5 flex-shrink-0 h-9",
                        "focus:outline-none"
                      )}
                    >
                      {formatYear(+selectYear)}
                      <span className="absolute right-3 top-1/2 -translate-y-1/2">
                        <ChevronDownIcon className="size-4" />
                      </span>
                    </ListboxButton>
                    <ListboxOptions
                      anchor="bottom"
                      transition
                      className={clsx(
                        "w-[150px] rounded-lg shadow-custom border space-y-1 bg-white dark:bg-secondary p-0.5",
                        "transition duration-100 ease-in"
                      )}
                    >
                      {years.map((year) => (
                        <ListboxOption
                          key={year}
                          value={year}
                          className="group text-dark bg-white dark:bg-card dark:hover:bg-white/20 flex cursor-pointer items-center justify-between gap-2 rounded-md py-1.5 px-2 select-none hover:bg-primary/10 data-[selected]:bg-primary/20"
                        >
                          <div className="flex items-center gap-1.5">
                            <div className="text-xs font-medium">{formatYear(year)}</div>
                          </div>
                          <CheckIcon className="invisible size-4 text-primary group-data-[selected]:visible" />
                        </ListboxOption>
                      ))}
                    </ListboxOptions>
                  </Listbox>
                </div>
              </div>
            </div>
          </div>

          <div className="flex-grow">
            <div className="h-full max-w-full overflow-x-auto">
              <div className="h-full flex flex-col min-w-[960px] overflow-x-auto max-w-full">
                {/* Table Header */}
                <div className="header w-full flex bg-gray-50 dark:bg-card rounded-md text-gray-700 dark:text-gray-200 font-semibold text-sm py-3 border border-gray-200 dark:border-border">
                  <div className="w-[24%] px-3.5">{t("attendance.date")}</div>
                  <div className="w-[18%] px-3.5">{t("attendance.guard_name")}</div>
                  <div className="w-[15%] px-3.5">{t("attendance.site_name")}</div>
                  <div className="w-[15%] text-center">{t("attendance.visual")}</div>
                  <div className="w-[20%] text-center">{t("attendance.effective_hours")}</div>
                  <div className="w-[20%] text-center">{t("attendance.gross_hours")}</div>
                  <div className="w-[10%] text-center">{t("attendance.log")}</div>
                </div>

                {/* Table Body */}
                <div className="flex-grow">
                  {isFetching ? (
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

          {/* Pagination */}
          <Pagination />
          {openAttendanceModal && (
            <AttendanceCreateModal
              open={openAttendanceModal}
              close={handleAttendanceModalClose}
              editData={editAttendanceData}
              t={t}
              lng={lng}
              onApprovalRequired={(requests) => {
                setManualApprovalRequests(requests);
                setApprovalPromptOpen(true);
              }}
            />
          )}
          {approvalPromptOpen && (
            <ManualAttendanceApprovalPromptModal
              open={approvalPromptOpen}
              close={() => {
                setApprovalPromptOpen(false);
                setManualApprovalRequests([]);
              }}
              approvalRequests={manualApprovalRequests}
              userType={adminData?.userType}
              companyTimezone={companyTimezone}
              t={t}
            />
          )}
        </CardContent>
      </div>
    </Card>
  );
};

export default AttendanceList;
