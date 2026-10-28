import React, { useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { ChevronDown, ArrowDownToLine, ArrowLeft, Loader, AlertCircle, FileX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "react-query";
import { getMonthlySummary, downloadSalarySlip } from "@/actions/payrollAction";
import { handleApiError } from "@/lib/validation";
import Loading from "../loader";
import { toWords } from "number-to-words";
import { isEmpty } from "lodash";
import ReleasePayslipModal from "@/modals/ReleasePayslipModal";
import Image from "next/image";
import { toast } from "react-toastify";
import moment from "moment";
import { getGuardByIdApi } from "@/actions/authAction";
import { getOneSiteSupervisor } from "@/actions/siteSupervisorAction";
import { UserType } from "@/actions/clientCommon";
import { formatYear } from "@/utils/numeralUtils";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import { formatAppCurrency } from "@/constants/currency";
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

const getMonthNumber = (monthName: string): number | null => {
  const month = moment().month(monthName);
  return month.isValid() ? month.month() + 1 : null;
};


const PayslipPage = ({ t }: { t: (key: string, args?: any) => string }) => {
  const { navigateTo } = useAppNavigation();
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const companyTimezone = adminData?.attendanceTimezone;
  const [downloadFlag, setDownloadFlag] = useState(false);
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [selectPayslip, setSelectPayslip] = useState<boolean>(false);
  const printRef = useRef<HTMLDivElement>(null);
  const searchParams = useSearchParams() as { get: (key: string) => string | null };
  const guardId: any = searchParams.get("id");
  const subjectUserType = Number(searchParams.get("userType") || UserType.GUARD);
  const isSiteSupervisorSubject = subjectUserType === UserType.SITE_SUPERVISOR;
  const hasSetInitialMonth = useRef(false);
  const [years, setYears] = useState<number[]>([]);
  const [monthsByYear, setMonthsByYear] = useState<any>({});
  const [modalOpen, setModalOpen] = useState(false);

  // Get years and months based on guard's join date
  const getYearsAndMonthsFromJoinDate = async (guardDeleted: number, guardDeletedAt?: Date, guardJoinDate?: Date) => {
    const joinDateStr = guardJoinDate;
    if (!joinDateStr) {
      setYears([]);
      setMonthsByYear({});
      return;
    }

    const joinDate = moment(joinDateStr);
    const currentMoment = moment();

    // Determine if guard is deleted
    const isDeleted = guardDeleted !== 0;
    const deletedAtStr = guardDeletedAt;

    // Determine the cutoff month
    let cutoffMonth = currentMoment.month();
    let cutoffYear = currentMoment.year();

    if (isDeleted && deletedAtStr) {
      const deletedMoment = moment(deletedAtStr);

      // If deleted in current month → exclude it
      if (!deletedMoment.isSame(currentMoment, "month")) {
        cutoffMonth = deletedMoment.month() + 1;
        cutoffYear = deletedMoment.year();
      }
    }

    const joinYear = joinDate.year();
    const joinMonth = joinDate.month(); // 0-based

    // Guard joined after current/deleted cutoff → no data
    if (joinYear > cutoffYear || (joinYear === cutoffYear && joinMonth >= cutoffMonth)) {
      setYears([]);
      setMonthsByYear({});
      return;
    }

    const monthNames = moment.months();
    const newYears: number[] = [];
    const newMonthsByYear: { [key: number]: string[] } = {};

    for (let year = joinYear; year <= cutoffYear; year++) {
      newYears.push(year);

      if (year === joinYear && year === cutoffYear) {
        // Same year: from joinMonth to cutoffMonth - 1
        newMonthsByYear[year] = monthNames.slice(joinMonth, cutoffMonth);
      } else if (year === joinYear) {
        // Join year only: from joinMonth to December
        newMonthsByYear[year] = monthNames.slice(joinMonth);
      } else if (year === cutoffYear) {
        // Last year: from Jan to cutoffMonth - 1
        newMonthsByYear[year] = monthNames.slice(0, cutoffMonth);
      } else {
        // Full middle year
        newMonthsByYear[year] = [...monthNames];
      }
    }
    const hasUsableMonths = Object.values(newMonthsByYear).some((months) => months.length > 0);
    if (!hasUsableMonths) {
      setYears([]);
      setMonthsByYear({});
      return;
    }

    setYears(newYears);
    setMonthsByYear(newMonthsByYear);

    const lastMonth = newMonthsByYear[selectedYear]?.[newMonthsByYear[selectedYear].length - 1];
    if (lastMonth) {
      setSelectedMonth(lastMonth);
    }
  };

  // Get profile: Site Supervisor uses site-supervisor/get; Employees use get-guard
  const { data: guardData, isFetching: isGuardDetailFetching } = useQuery(
    useMemo(
      () => ["get-payroll-subject-details", guardId, subjectUserType],
      [guardId, subjectUserType]
    ),
    async () => {
      if (isSiteSupervisorSubject) {
        const ssResponse = await getOneSiteSupervisor(guardId);
        if (ssResponse?.status == 2) {
          handleApiError(ssResponse);
          return null;
        }
        if (ssResponse?.data) {
          await getYearsAndMonthsFromJoinDate(
            ssResponse.data?.isDeleted,
            ssResponse.data?.deletedAt,
            ssResponse.data?.supervisor?.joinDate
          );
          return {
            ...ssResponse.data,
            guard: ssResponse.data?.supervisor
              ? { joinDate: ssResponse.data.supervisor.joinDate }
              : undefined,
          };
        }
        return null;
      }      

      const guardResponse = await getGuardByIdApi(guardId);
      if (guardResponse?.data) {
        await getYearsAndMonthsFromJoinDate(
          guardResponse?.data?.isDeleted,
          guardResponse?.data?.deletedAt,
          guardResponse?.data?.guard?.joinDate
        );
        return guardResponse.data;
      }
      if (guardResponse?.status == 2) {
        handleApiError(guardResponse);
      }
      return null;
    },
    {
      enabled: !!guardId,
      refetchOnWindowFocus: false,
    }
  );

  // Get previous month
  const getPreviousMonth = () => {
    return moment().subtract(1, "months").format("MMMM");
  };
  const [selectedMonth, setSelectedMonth] = useState<string>(getPreviousMonth());

  const { data: paySlipData, isFetching: isSalaryDetailFetching } = useQuery(
    ["monthlySummary", selectedYear, selectedMonth, guardId],
    async () => {
      if (!selectedMonth || !selectedYear || !guardId) return null;

      let month: number | null = getMonthNumber(selectedMonth);
      let year = selectedYear;

      const selectedMoment = moment(`${selectedYear}-${month}-01`, "YYYY-M-DD");
      const defaultMonth = moment().subtract(1, "months");

      const isSelectedMonthDefault =
        selectedMoment.isSame(defaultMonth, "month") && selectedMoment.isSame(defaultMonth, "year");

      if (guardData?.isDeleted === 1 && guardData?.deletedAt && isSelectedMonthDefault) {
        const deletedMoment = moment(guardData.deletedAt);
        const currentMoment = moment();
        const isCurrentMonth =
          deletedMoment.isSame(currentMoment, "month") && deletedMoment.isSame(currentMoment, "year");
        if (!isCurrentMonth && deletedMoment.isValid()) {
          month = deletedMoment.month() + 1;
          year = deletedMoment.year();
        }
      }

      const response = await getMonthlySummary({
        month,
        year,
        guardId,
      });

      if (response?.status === 2) {
        handleApiError(response);
        return null;
      }
      hasSetInitialMonth.current = true;
      setSelectPayslip(false);
      return response?.data;
    },
    {
      enabled: !!guardId && !!selectedMonth && !!selectedYear && !!guardData,
      refetchOnWindowFocus: false,
    }
  );

  const handleDownloadPdf = async (): Promise<void> => {
    try {
      setDownloadFlag(true);
      const monthNumber = getMonthNumber(selectedMonth);
      if (!monthNumber) {
        toast.error("Invalid month selected");
        return;
      }

      const response = await downloadSalarySlip({
        guardId,
        month: monthNumber,
        year: selectedYear,
      });
      if (!response || (response as any)?.status === 2) {
        toast.error("Failed to download payslip");
        return;
      }
      const buffer = new Uint8Array(response as ArrayBuffer);
      // Reject non-PDF payloads (e.g. JSON error bodies saved as .pdf)
      const header = String.fromCharCode(buffer[0], buffer[1], buffer[2], buffer[3]);
      if (header !== "%PDF") {
        toast.error("Failed to download payslip");
        return;
      }
      const blob = new Blob([buffer], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `payslip-${paySlipData?.guard?.guardDetails?.guardNumber || "N/A"}-${monthNumber}-${selectedYear}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      toast.error("Failed to download payslip");
    } finally {
      setDownloadFlag(false);
    }
  };

  const joinDateMoment = moment(guardData?.guard?.joinDate);
  const deletedAtMoment = moment(guardData?.deletedAt);
  const isDeletedBeforeJoined =
    joinDateMoment.isValid() && deletedAtMoment.isValid() && deletedAtMoment.isBefore(joinDateMoment);

  return (
    <>
      {!hasSetInitialMonth.current && (isSalaryDetailFetching || isGuardDetailFetching) ? (
        <Loading />
      ) : !isEmpty(monthsByYear) ? (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="flex flex-col xl:flex-row items-end justify-between gap-3 mb-2 col-span-full">
            <h5 className="text-lg font-semibold text-primary">
              {guardData?.name || t("general_module.na")} ({guardData?.email || t("general_module.na")})
            </h5>
            <div className="flex flex-col xsm:flex-row items-end justify-end gap-3">
              <Listbox value={selectedYear} onChange={setSelectedYear}>
                <ListboxButton
                  className={clsx(
                    "h-10 w-[200px] rounded border border-primary px-3 text-sm font-medium flex items-center justify-between",
                    "focus:outline-none data-[focus]:outline-2 data-[focus]:-outline-offset-2 data-[focus]:outline-white/25",
                    "dark:border-muted"
                  )}
                >
                  {t("salary.year")} {formatYear(+selectedYear)}
                  <ChevronDown className="h-4 w-4" />
                </ListboxButton>
                <ListboxOptions
                  anchor="bottom start"
                  transition
                  className={clsx(
                    "w-[210px] rounded-xl shadow-custom border border-border bg-white !max-h-[300px] overflow-auto focus:outline-none",
                    "transition duration-100 ease-in data-[leave]:data-[closed]:opacity-0",
                    "dark:bg-card dark:border-white/20"
                  )}
                >
                  {years.map((year) => (
                    <ListboxOption
                      key={year}
                      value={year}
                      className="group bg-white text-dark border-b dark:border-white/20 flex cursor-pointer items-center justify-between gap-2 py-1.5 px-2 select-none hover:bg-secondary/20 dark:bg-card dark:hover:bg-secondary/40 dark:text-foreground last:border-0"
                    >
                      <div className="text-sm font-medium">{formatYear(year)}</div>
                    </ListboxOption>
                  ))}
                </ListboxOptions>
              </Listbox>
              {!paySlipData?.isSalaryGiven ? (
                <Button>{t("salary.not_released")}</Button>
              ) : (
                // onClick={() => setModalOpen(true)}
                <Button
                  className="h-10 px-3 text-sm rounded border border-primary bg-transparent text-primary hover:bg-primary hover:text-white font-semibold dark:bg-transparent dark:text-primary-foreground"
                  onClick={handleDownloadPdf}
                  disabled={downloadFlag}
                >
                  {downloadFlag ? (
                    <>
                      {t("general_module.downloading")}
                      <Loader className="h-4 w-4 ml-2 inline-block" />
                    </>
                  ) : (
                    <>
                      {selectedMonth} {t("salary.pay_slip")}
                      <ArrowDownToLine className="h-4 w-4 ml-2 inline-block" />
                    </>
                  )}
                </Button>
              )}
              <Button
                variant="lightPrimary"
                onClick={() => navigateTo("payroll/list")}
                className="h-10 flex items-center gap-2 px-3"
              >
                <ArrowLeft className="w-4 h-4" />
                {t("general_module.back")}
              </Button>
            </div>
          </div>
          <Card className="col-span-1 border-solid">
            <CardContent>
              <div className="p-2 rounded-md text-white dark:text-muted-foreground dark:border-muted my-2">
                <ul className="max-md:flex max-md:flex-wrap gap-2">
                  {monthsByYear[selectedYear]?.map((month: any) => (
                    <li
                      key={month}
                      className={clsx(
                        "rounded-md px-1 md:px-2 cursor-pointer border dark:border-white/20 text-black text-sm mb-1",
                        "dark:text-foreground transition-colors",
                        month === selectedMonth
                          ? "bg-slate-300 dark:bg-muted"
                          : "dark:bg-card hover:bg-slate-200 dark:hover:bg-muted"
                      )}
                      onClick={() => {
                        setSelectedMonth(month);
                        setSelectPayslip(month != selectedMonth ? true : false);
                      }}
                    >
                      <p className="p-1 md:p-2">{month}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
          <Card className="md:col-span-3 relative border-solid">
            {paySlipData?.isSalaryGiven && !selectPayslip && (
              <div className="absolute -rotate-45 top-1/2 start-1/2 -translate-x-1/2 -translate-y-1/2 opacity-20">
                {paySlipData?.company?.companyDetails?.logo && (
                  <Image
                    src={`${BASE_URL}/${paySlipData?.company?.companyDetails?.logo}`}
                    alt="Preview"
                    height={500}
                    width={500}
                    className="h-32"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                )}
              </div>
            )}
            <div className="flex flex-1 flex-col w-full h-full min-h-[650px]">
              {selectPayslip ? (
                <Loading />
              ) : (
                <>
                  {!paySlipData?.isSalaryGiven ? (
                    <div className="flex flex-1 flex-col items-center justify-center py-12 gap-4">
                      {/* Enhanced container with gradient background */}
                      <div className="bg-muted/30 dark:bg-muted/20 rounded-2xl p-8 border border-border max-w-lg w-full text-center relative overflow-hidden shadow-sm">
                        {/* Enhanced icon with container */}
                        <div className="relative mb-6">
                          <div className="w-20 h-20 bg-gray-200 dark:bg-gray-500 rounded-full shadow-sm flex items-center justify-center mx-auto ring-4 ring-gray-100 dark:ring-gray-600 transition-transform duration-300 hover:scale-105">
                            <FileX className="w-10 h-10 text-gray-700 dark:text-gray-200" />
                          </div>

                          {/* Decorative elements */}
                          <div className="absolute -top-2 -right-2 w-4 h-4 bg-muted-foreground/20 rounded-full opacity-60 animate-pulse"></div>
                          <div
                            className="absolute -bottom-1 -left-3 w-3 h-3 bg-muted-foreground/20 rounded-full opacity-40 animate-pulse"
                            style={{ animationDelay: "0.5s" }}
                          ></div>
                        </div>

                        {/* Enhanced title */}
                        <p className="text-xl font-bold text-gray-800 dark:text-gray-100 mb-4 relative z-10">
                          {t("salary.no_payslip_found")}
                        </p>

                        {/* Enhanced description with better styling */}
                        <p className="text-gray-600 dark:text-gray-300 text-center max-w-md mx-auto leading-relaxed relative z-10">
                          {!paySlipData?.isEligibleForSalary &&
                            paySlipData?.deletedDayOfMonth
                            ? t("salary.guard_deleted_before_minimum_days", {
                              deletedDayOfMonth: paySlipData.deletedDayOfMonth
                            })
                            : t("salary.payslip_will_be_generated_once_salary_is_released")}
                        </p>

                        {/* Status indicator */}
                      </div>
                    </div>
                  ) : (
                    // <div className="relative">
                    //   <PayslipSkeleton paySlipData={paySlipData} />
                    // </div>
                    <CardContent className="">
                      <div className="flex-1 rounded-md py-1 dark:border-muted dark:bg-card">
                        <div className="flex items-center justify-center flex-col">
                          <div className="w-full p-4 my-2 rounded dark:bg-background" ref={printRef}>
                            <div className="flex justify-between">
                              <div className="w-[40%]">
                                <h4 className="text-lg font-semibold text-foreground">
                                  {t("salary.payslip")} {selectedMonth} {selectedYear}
                                </h4>
                                <p className="mt-1 text-gray-600 text-sm dark:text-muted-foreground">
                                  {paySlipData?.company?.companyDetails?.companyName}
                                </p>
                                {!isEmpty(
                                  paySlipData?.company?.companyDetails?.address?.fullAddress
                                ) ? (
                                  <>
                                    <p className="text-gray-500 text-sm mt-1 dark:text-muted-foreground">
                                      {paySlipData?.company?.companyDetails?.address?.fullAddress},{" "}
                                      {paySlipData?.company?.companyDetails?.address?.city}
                                    </p>
                                    <p className="text-gray-500 text-sm mt-1 dark:text-muted-foreground">
                                      {paySlipData?.company?.companyDetails?.address?.state},{" "}
                                      {paySlipData?.company?.companyDetails?.address?.country},{" "}
                                      {paySlipData?.company?.companyDetails?.address?.zipCode}.
                                    </p>
                                  </>
                                ) : (
                                  t("general_module.na")
                                )}
                              </div>
                              {paySlipData?.company?.companyDetails?.logo && (
                                <Image
                                  src={`${BASE_URL}/${paySlipData?.company?.companyDetails?.logo}`}
                                  alt="Preview"
                                  height={120}
                                  width={120}
                                  className="h-10"
                                  onError={(e) => {
                                    e.currentTarget.style.display = "none";
                                  }}
                                />
                              )}
                            </div>
                            <div className="mt-4 mb-1 min-w-0 px-4">
                              <TableTruncatedCell
                                value={paySlipData?.guard?.name}
                                className="font-semibold text-base text-foreground text-center"
                              />
                            </div>
                            <div className="gap-4 border-t border-slate-600 py-4 text-sm grid gap-y-1 dark:border-muted">
                              <div className="grid gap-4 py-2 grid-cols-1 xsm:grid-cols-2 xl:grid-cols-3 xxl:grid-cols-4 border-b dark:border-muted">
                                {[
                                  [
                                    t("salary.emp_number"),
                                    paySlipData?.guard?.guardDetails?.guardNumber || "-",
                                  ],
                                  [
                                    t("salary.date_joined"),
                                    (paySlipData?.guard?.guardDetails?.joinDate ? formatDateInTimezone(paySlipData?.guard?.guardDetails?.joinDate, companyTimezone) : null) || "-",
                                  ],
                                  [
                                    t("salary.guard_type"),
                                    paySlipData?.guard?.guardDetails?.guardType?.title || "-",
                                  ],
                                  [
                                    t("salary.email"),
                                    paySlipData?.guard?.email || "-",
                                  ],
                                  [
                                    t("salary.mobile_number"),
                                    paySlipData?.guard?.mobile || "-",
                                  ],
                                  [
                                    t("salary.account_holder"),
                                    paySlipData?.payrollSetting?.bankDetails?.accountHolderName || "-",
                                  ],
                                  [
                                    t("salary.bank_name1"),
                                    paySlipData?.payrollSetting?.bankDetails?.bankName || "-",
                                  ],
                                  [
                                    t("salary.bank_swift_code"),
                                    paySlipData?.payrollSetting?.bankDetails?.swiftCode || "-",
                                  ],
                                  [
                                    t("salary.account_no"),
                                    paySlipData?.payrollSetting?.bankDetails?.accountNumber || "-",
                                  ],
                                ].map(([label, value], i) => (
                                  <div key={i} className="flex flex-col">
                                    <span className="font-semibold text-foreground">{label}</span>
                                    <span className="text-foreground">{value}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                            <div className="border-t border-slate-400 dark:border-muted">
                              <h5 className="text-sm font-semibold mt-6 mb-2 text-foreground">
                                {t("salary.salary_details")}
                              </h5>
                              <div className="grid grid-cols-3 md:grid-cols-3 lg:grid-cols-3 gap-4 text-sm border-t border-slate-400 dark:border-muted">
                                <div className="mt-2">
                                  <p className="text-sm text-muted-foreground">
                                    {t("salary.actual_payable_days")}
                                  </p>
                                  <p className="text-foreground text-base font-medium">
                                    {paySlipData?.summary?.totalPresentDays ?? 0}
                                  </p>
                                </div>
                                <div className="mt-2">
                                  <p className="text-sm text-muted-foreground">
                                    {t("salary.total_working_days")}
                                  </p>
                                  <p className="text-foreground text-base font-medium">
                                    {paySlipData?.summary?.totalWorkingDays ?? 0}
                                  </p>
                                </div>
                                <div className="mt-2">
                                  <p className="text-sm text-muted-foreground">
                                    {t("salary.holidays")}
                                  </p>
                                  <p className="text-foreground text-base font-medium">
                                    {paySlipData?.summary?.totalHolidays ?? 0}
                                  </p>
                                </div>
                              </div>
                            </div>
                            <h5 className="text-sm font-semibold mt-6 text-foreground">
                              {t("salary.earnings")}
                            </h5>
                            <div className="flex flex-col gap-1 text-sm text-foreground sm:w-[60%] lg:w-[40%] ms-auto pe-2">
                              <div className="flex justify-between">
                                <span>{t("salary.basic_wage")}:</span>
                                <span>{formatAppCurrency((paySlipData?.payrollSetting?.basicWage ?? 0).toFixed(2))}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>{t("salary.gross_wage")}:</span>
                                <span>{formatAppCurrency((paySlipData?.payrollSetting?.grossWage ?? 0).toFixed(2))}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>{t("salary.net_wage")}:</span>
                                <span>{formatAppCurrency((paySlipData?.payrollSetting?.netWage ?? 0).toFixed(2))}</span>
                              </div>
                              {/* <div className="flex justify-between">
                        <span>Total Wage:</span>
                        <span>{formatAppCurrency(paySlipData?.payrollSummary?.totalWage?.toFixed(2))}</span>
                      </div> */}
                              <div className="flex justify-between">
                                <span>{t("salary.present_days_wage")}:</span>
                                <span>{formatAppCurrency((paySlipData?.payrollSummary?.presentDaysWage ?? 0).toFixed(2))}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>{t("salary.overtime_amount")}:</span>
                                <span>{formatAppCurrency((paySlipData?.payrollSummary?.overTimeAmount ?? 0).toFixed(2))}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>{t("salary.bonus")}:</span>
                                <span>{formatAppCurrency((paySlipData?.bonus ?? 0).toFixed(2))}</span>
                              </div>
                              {paySlipData?.bonusNote ? (
                                <div className="flex justify-between gap-4">
                                  <span>{t("salary.bonus_note")}:</span>
                                  <span className="text-end">{paySlipData.bonusNote}</span>
                                </div>
                              ) : null}
                              {(Number(paySlipData?.payrollSummary?.penaltyDeductions) || 0) > 0 && (
                                <div className="flex justify-between">
                                  <span>{t("salary.penalty")}:</span>
                                  <span>
                                    {formatAppCurrency(
                                      (paySlipData?.payrollSummary?.penaltyDeductions ?? 0).toFixed(2)
                                    )}
                                  </span>
                                </div>
                              )}
                              <div className="flex justify-between">
                                <span>{t("salary.unpaid_leave_cut")}:</span>
                                <span>
                                  {formatAppCurrency(
                                    (
                                      paySlipData?.payrollSummary?.unpaidLeaveCut ??
                                      paySlipData?.payrollSummary?.leaveDeductions ??
                                      0
                                    ).toFixed(2)
                                  )}
                                </span>
                              </div>
                              {/* <div className="flex justify-between">
                        <span>Tax Amount:</span>
                        <span>{formatAppCurrency(paySlipData?.payrollSummary?.taxAmount?.toFixed(2))}</span>
                      </div> */}
                            </div>

                            <div className="bg-gray-200 my-4 p-2 dark:bg-muted rounded-sm">
                              <div className="flex justify-between text-sm font-semibold sm:w-[60%] lg:w-[40%] ms-auto">
                                <span>{t("salary.payable_salary")}:</span>
                                <span>{formatAppCurrency((paySlipData?.payrollSummary?.netSalary ?? 0).toFixed(2))}</span>
                              </div>
                              <div className="flex justify-between text-sm sm:w-[60%] lg:w-[40%] font-semibold  ms-auto">
                                <span>{t("salary.salary_in_words")}:</span>
                                <span className="italic text-sm">
                                  {toWords(Math.floor(paySlipData?.payrollSummary?.netSalary || 0))}
                                </span>
                              </div>
                            </div>
                            <p className="mb-1 text-sm text-foreground">
                              <strong>{t("salary.note")} :</strong>{" "}
                              <span className="italic">
                                {t("salary.all_amounts_displayed_in_this_payslip_are_in")}{" "}
                                <strong>{t("salary.kwd")}</strong>
                              </span>
                            </p>
                            <p className="italic text-[11px] mt-1 text-foreground">
                              {t(
                                "salary.this_is_computer_generated_statement_does_not_require_signature"
                              )}
                            </p>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  )}
                </>
              )}
            </div>
          </Card>
          <ReleasePayslipModal
            isOpen={modalOpen}
            onClose={() => setModalOpen(false)}
            initialData={paySlipData}
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
            t={t}
          />
        </div>
      ) : isDeletedBeforeJoined ? (
        <Card className="md:col-span-3 flex items-center justify-center min-h-[700px] p-6">
          <CardContent className="text-center max-w-lg w-full">
            {/* Main content container with subtle background */}
            <div className="bg-gradient-to-br from-blue-50/50 to-indigo-50/50 dark:from-blue-950/20 dark:to-indigo-950/20 rounded-2xl p-8 border border-blue-100/50 dark:border-blue-800/30 min-w-0 overflow-hidden">
              {/* Icon container with enhanced styling */}
              <div className="relative mb-6">
                <div className="w-20 h-20 bg-white dark:bg-gray-800 rounded-full shadow-lg flex items-center justify-center mx-auto mb-4 ring-4 ring-blue-50 dark:ring-blue-900/30 transition-transform duration-300 hover:scale-105">
                  <AlertCircle className="w-10 h-10 text-blue-500 dark:text-blue-400" />
                </div>

                {/* Decorative elements */}
                <div className="absolute -top-2 -right-2 w-4 h-4 bg-blue-200 dark:bg-blue-700 rounded-full opacity-60 animate-pulse"></div>
                <div
                  className="absolute -bottom-1 -left-3 w-3 h-3 bg-indigo-200 dark:bg-indigo-700 rounded-full opacity-40 animate-pulse"
                  style={{ animationDelay: "0.5s" }}
                ></div>
              </div>

              {/* Title with improved typography */}
              <h4 className="text-2xl font-bold mb-4 text-gray-800 dark:text-gray-100 tracking-tight">
                {t("salary.no_salary_data")}
              </h4>

              {/* Main description with better spacing */}
              <p className="text-gray-600 dark:text-gray-300 text-lg leading-relaxed">
                {`The guard was removed on ${formatDateInTimezone(guardData?.deletedAt, companyTimezone, "D MMM, YYYY")}, before their joining date of ${formatDateInTimezone(guardData?.guard?.joinDate, companyTimezone, "D MMM, YYYY")}.`}
              </p>
              <div className="mb-2 min-w-0 w-full space-y-1">
                <TableTruncatedCell
                  value={guardData?.name}
                  fallback="N/A"
                  className="text-lg font-semibold text-primary"
                />
                <TableTruncatedCell
                  value={guardData?.email ? `(${guardData.email})` : undefined}
                  fallback="(N/A)"
                  className="text-base text-muted-foreground normal-case"
                />
              </div>
              {/* Join date info with enhanced styling */}
              {joinDateMoment && (
                <div className="bg-white/60 dark:bg-gray-800/60 rounded-xl p-4 mb-6 border border-blue-100/50 dark:border-blue-800/30 backdrop-blur-sm">
                  <div className="flex items-center justify-center gap-2 text-gray-700 dark:text-gray-200">
                    <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                    <p className="text-sm font-medium">
                      <strong>{t("general_module.joining_date")}:</strong>{" "}
                      <span className="text-blue-600 dark:text-blue-400 font-semibold">
                        {formatDateInTimezone(guardData?.guard?.joinDate, companyTimezone, "D MMM, YYYY")}
                      </span>
                    </p>
                  </div>
                </div>
              )}
              <Button
                variant="lightPrimary"
                size="sm"
                onClick={() => navigateTo("payroll/list")}
                className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl transition-all duration-200 transform hover:scale-105 focus:outline-none focus:ring-4 focus:ring-blue-200 dark:focus:ring-blue-800 shadow-lg hover:shadow-xl"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                {t("general_module.back")}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="md:col-span-3 flex items-center justify-center min-h-[700px] p-6">
          <CardContent className="text-center max-w-lg w-full">
            {/* Main content container with subtle background */}
            <div className="bg-muted/30 dark:bg-muted/20 rounded-2xl p-8 border border-border min-w-0 overflow-hidden">
              {/* Icon container with enhanced styling */}
              <div className="relative mb-6">
                <div className="w-20 h-20 bg-gray-200 dark:bg-gray-500 rounded-full shadow-sm flex items-center justify-center mx-auto mb-4 ring-4 ring-gray-100 dark:ring-gray-600 transition-transform duration-300 hover:scale-105">
                  <AlertCircle className="w-10 h-10 text-gray-700 dark:text-gray-200" />
                </div>

                {/* Decorative elements */}
                <div className="absolute -top-2 -right-2 w-4 h-4 bg-muted-foreground/20 rounded-full opacity-60 animate-pulse"></div>
                <div
                  className="absolute -bottom-1 -left-3 w-3 h-3 bg-muted-foreground/20 rounded-full opacity-40 animate-pulse"
                  style={{ animationDelay: "0.5s" }}
                ></div>
              </div>

              {/* Title with improved typography */}
              <h4 className="text-2xl font-bold mb-4 text-gray-800 dark:text-gray-100 tracking-tight">
                {t("salary.no_salary_data")}
              </h4>

              {/* Main description with better spacing */}
              <p className="text-gray-600 dark:text-gray-300 text-lg leading-relaxed">
                {t("salary.guard_not_joined_yet", { joinDate: formatDateInTimezone(guardData?.guard?.joinDate, companyTimezone, "D MMM, YYYY") }) ||
                  "This employee has not joined yet, so no salary data is available."}
              </p>
              <div className="mb-2 min-w-0 w-full space-y-1">
                <TableTruncatedCell
                  value={guardData?.name}
                  fallback="N/A"
                  className="text-lg font-semibold text-muted-foreground"
                />
                <TableTruncatedCell
                  value={guardData?.email ? `(${guardData.email})` : undefined}
                  fallback="(N/A)"
                  className="text-base text-muted-foreground normal-case"
                />
              </div>
              {/* Join date info with enhanced styling */}
              {joinDateMoment && (
                <div className="rounded-md p-4 mb-6 border border-input">
                  <div className="flex items-center justify-center gap-2 text-gray-700 dark:text-gray-200">
                    <div className="w-2 h-2 bg-gray-500 rounded-full"></div>
                    <p className="text-sm font-medium">
                      <strong>{t("general_module.joining_date")}:</strong>{" "}
                      <span className="text-gray-600 dark:text-gray-400 font-semibold">
                        {formatDateInTimezone(guardData?.guard?.joinDate, companyTimezone, "D MMM, YYYY")}
                      </span>
                    </p>
                  </div>
                </div>
              )}

              {/* Status indicator */}
              {/* <div className="flex items-center justify-center mb-6">
                      <div className="flex items-center bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 px-4 py-2 rounded-full border border-amber-200 dark:border-amber-800/50">
                        <div className="w-2 h-2 bg-amber-400 rounded-full mr-2 animate-pulse"></div>
                        <span className="text-sm font-medium">Pending Guard Activation</span>
                      </div>
                    </div> */}

              {/* Enhanced back button */}
              <Button
                variant="lightPrimary"
                size="sm"
                onClick={() => navigateTo("payroll/list")}
                className="px-6 py-3 bg-gray-800 hover:bg-gray-900 dark:bg-gray-700 dark:hover:bg-gray-600 text-white font-medium rounded-xl transition-all duration-200 transform hover:scale-105 focus:outline-none focus:ring-4 focus:ring-gray-200 dark:focus:ring-gray-800 shadow-lg hover:shadow-xl"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                {t("general_module.back")}
              </Button>
            </div>

            {/* Additional info section */}
            {/* <div className="mt-6 bg-blue-50/50 dark:bg-blue-950/20 rounded-xl p-4 border border-blue-100/50 dark:border-blue-800/30">
                    <div className="flex items-start justify-center gap-3">
                      <div className="flex-shrink-0 w-6 h-6 bg-blue-100 dark:bg-blue-800 rounded-full flex items-center justify-center mt-0.5">
                        <AlertCircle className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div className="text-center">
                        <h5 className="font-semibold text-blue-900 dark:text-blue-100 mb-1 text-sm">What's Next?</h5>
                        <p className="text-blue-700 dark:text-blue-300 text-xs leading-relaxed">
                          Once the guard completes onboarding and joins, salary data will be available here.
                        </p>
                      </div>
                    </div>
                  </div> */}
          </CardContent>
        </Card>
      )}
    </>
  );
};

export default PayslipPage;
