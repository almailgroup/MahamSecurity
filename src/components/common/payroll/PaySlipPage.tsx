import React, { useRef, useState } from 'react';
import clsx from 'clsx';
import { ChevronDown, ArrowDownToLine, ArrowLeft, Loader, AlertCircle, FileX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from '@headlessui/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from 'react-query';
import { getMonthlySummary, downloadSalarySlip } from '@/actions/payrollAction';
import { handleApiError } from '@/lib/validation';
import Loading from '../loader';
import { toWords } from 'number-to-words';
import { isEmpty } from 'lodash';
import ReleasePayslipModal from '@/modals/ReleasePayslipModal';
import Image from "next/image";
import { toast } from 'react-toastify';
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

// Types
// interface PayslipData {
//   guard: {
//     _id: string;
//     name: string;
//     email: string;
//     mobile: string;
//   };
//   company: {
//     name: string;
//     address: string;
//     city: string;
//     state: string;
//     pincode: string;
//   };
//   payrollSetting: {
//     _id: string;
//     basicWage: number;
//     grossWage: number;
//     netWage: number;
//     hourlyWage: number;
//     overTimeWage: number;
//     bankDetails: {
//       accountNumber: string;
//       accountHolderName: string;
//       bankName: string;
//       swiftCode: string;
//     };
//   };
//   summary: {
//     totalWorkingDays: number;
//     totalPresentDays: number;
//     leaves: {
//       paid: number;
//       unpaid: number;
//       compOffs: number;
//       floater: number;
//     };
//     totalLeaves: number;
//     totalHolidays: number;
//     totalGrossMinutes: number;
//     totalEffectiveMinutes: number;
//     overtimeMinutes: number;
//   };
//   payrollSummary: {
//     totalWage: number;
//     perDayWage: number;
//     presentDaysWage: number;
//     overTimeAmount: number;
//     unpaidLeaveCut: number;
//     taxAmount: number;
//     netSalary: number;
//   };
//   isSalaryGiven: boolean;
//   salaryReleasedAt: string;
//   salaryReleasedBy: string;
//   salaryStatus: number;
//   bonus: number;
//   notes: string;
// }

const getMonthNumber = (monthName: string): number | null => {
  const monthIndex = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ].indexOf(monthName);

  return monthIndex !== -1 ? monthIndex + 1 : null;
};

const formatDate = (dateString: string): string => {
  const date = new Date(dateString);
  const day = date.getDate().toString().padStart(2, '0');
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const year = date.getFullYear();
  return `${day}-${month}-${year}`;
};

const PayslipPage = ({ t }: { t: (key: string) => string }) => {
  const [downloadFlag, setDownloadFlag] = useState(false);
  const router = useRouter()
  const queryClient = useQueryClient();
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const printRef = useRef<HTMLDivElement>(null);
  const searchParams = useSearchParams() as { get: (key: string) => string | null };
  const guardId: any = searchParams.get("id");
  // Get previous month
  const getPreviousMonth = () => {
    const date = new Date();
    date.setMonth(date.getMonth() - 1);
    return date.toLocaleString('default', { month: 'long' });
  };

  const [selectedMonth, setSelectedMonth] = useState<string>(getPreviousMonth());

  const { data: paySlipData, isLoading } = useQuery(
    ['monthlySummary', selectedYear, selectedMonth, guardId],
    async () => {
      const monthNumber = getMonthNumber(selectedMonth);
      if (!monthNumber || !guardId) return null;

      const response = await getMonthlySummary({
        month: monthNumber,
        year: selectedYear,
        guardId
      });
      if (response?.status === 2) {
        handleApiError(response);
        return null;
      }

      return response?.data;
    },
    {
      enabled: !!guardId && !!selectedMonth && !!selectedYear,
      refetchOnWindowFocus: false,
    }
  );

  // Get years and months based on guard's join date
  const getYearsAndMonthsFromJoinDate = () => {
    if (!paySlipData?.guard?.guardDetails?.joinDate) return { years: [], monthsByYear: {} };

    const joinDate = new Date(paySlipData.guard.guardDetails.joinDate);
    const joinYear = joinDate.getFullYear();
    const joinMonth = joinDate.getMonth(); // 0-based
    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth(); // 0-based

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    // If join year is in the future, or join year is current year but join month is after current month, show nothing
    if (joinYear > currentYear || (joinYear === currentYear && joinMonth >= currentMonth)) {
      return { years: [], monthsByYear: {} };
    }

    const years: number[] = [];
    const monthsByYear: { [key: number]: string[] } = {};

    for (let year = joinYear; year <= currentYear; year++) {
      years.push(year);
      if (year === joinYear && year === currentYear) {
        // Join year is current year: show from join month up to previous month
        monthsByYear[year] = monthNames.slice(joinMonth, currentMonth);
      } else if (year === joinYear) {
        // Join year (not current year): show from join month to December
        monthsByYear[year] = monthNames.slice(joinMonth);
      } else if (year === currentYear) {
        // Current year (not join year): show from January up to previous month
        monthsByYear[year] = monthNames.slice(0, currentMonth);
      } else {
        // Years in between: show all months
        monthsByYear[year] = monthNames;
      }
    }

    return { years, monthsByYear };
  };

  const { years, monthsByYear } = getYearsAndMonthsFromJoinDate();

  const handleDownloadPdf = async (): Promise<void> => {
    try {
      setDownloadFlag(true);
      const monthNumber = getMonthNumber(selectedMonth);
      if (!monthNumber) {
        toast.error('Invalid month selected');
        return;
      }

      const response = await downloadSalarySlip({
        guardId,
        month: monthNumber,
        year: selectedYear
      });
      if (!response) {
        toast.error('Failed to download payslip');
        return;
      }
      const buffer = new Uint8Array(response);
      const blob = new Blob([buffer], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `payslip-${paySlipData?.guard?.guardDetails?.guardNumber}-${selectedMonth}-${selectedYear}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      toast.error('Failed to download payslip');
    } finally {
      setDownloadFlag(false);
    }
  };

  const [modalOpen, setModalOpen] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);



  if (isLoading) {
    return <Loading />;
  }

  if (!paySlipData) {
    return <div>No data available</div>;
  }

  return (
    <>
      {!isEmpty(monthsByYear) ?
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="flex items-center justify-end gap-3 mb-2 col-span-full">
            <Listbox value={selectedYear} onChange={setSelectedYear}>
              <ListboxButton
                className={clsx(
                  'w-[200px] rounded border border-primary p-2 text-sm font-medium flex items-center justify-between',
                  'focus:outline-none data-[focus]:outline-2 data-[focus]:-outline-offset-2 data-[focus]:outline-white/25',
                  'dark:border-muted'
                )}
              >
                {t("salary.year")} {selectedYear}
                <ChevronDown className="h-4 w-4" />
              </ListboxButton>
              <ListboxOptions
                anchor="bottom start"
                transition
                className={clsx(
                  'w-[210px] rounded-xl shadow-custom border border-border bg-white !max-h-[300px] overflow-auto focus:outline-none',
                  'transition duration-100 ease-in data-[leave]:data-[closed]:opacity-0',
                  'dark:bg-card dark:border-white/20'
                )}
              >
                {years.map((year) => (
                  <ListboxOption
                    key={year}
                    value={year}
                    className="group bg-white text-dark border-b dark:border-white/20 flex cursor-pointer items-center justify-between gap-2 py-1.5 px-2 select-none hover:bg-secondary/20 dark:bg-card dark:hover:bg-secondary/40 dark:text-foreground last:border-0"
                  >
                    <div className="text-sm font-medium">{year}</div>
                  </ListboxOption>
                ))}
              </ListboxOptions>
            </Listbox>
            {
              !paySlipData?.isSalaryGiven ?
                <Button>{t("salary.not_released")}</Button>
                // onClick={() => setModalOpen(true)}
                :
                <Button
                  className="px-2 text-sm rounded border border-primary bg-white text-primary hover:text-white font-semibold dark:bg-card dark:text-primary-foreground"
                  onClick={handleDownloadPdf}
                  disabled={downloadFlag}
                >
                  {downloadFlag ?
                    <>
                      {t("general_module.downloading")}
                      <Loader className="h-4 w-4 ml-2 inline-block" />
                    </> :
                    <>
                      {selectedMonth} {t("salary.pay_slip")}
                      <ArrowDownToLine className="h-4 w-4 ml-2 inline-block" />
                    </>
                  }
                </Button>
            }
            <Button
              variant="lightPrimary"
              size="sm"
              onClick={() => router.back()}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              {t("general_module.back")}
            </Button>
          </div>
          <Card className='col-span-1 border-solid'>
            <CardContent>
              <div className="p-2 rounded-md text-white dark:text-muted-foreground dark:border-muted my-2">
                <ul className='max-md:flex max-md:flex-wrap gap-2'>
                  {monthsByYear[selectedYear]?.map((month) => (
                    <li
                      key={month}
                      className={clsx(
                        "rounded-md px-1 md:px-2 cursor-pointer border dark:border-white/20 text-black text-sm mb-1 ",
                        month === selectedMonth ? "bg-slate-300" : "",
                        "hover:bg-slate-200",
                        "dark:bg-card",
                        "dark:text-foreground",
                        "dark:hover:bg-muted"
                      )}
                      onClick={() => setSelectedMonth(month)}
                    >
                      <p className="p-1 md:p-2">{month}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
          <Card className="md:col-span-3 relative border-solid">
            <div className='absolute -rotate-45 top-1/2 start-1/2 -translate-x-1/2 -translate-y-1/2 opacity-20'>
              {paySlipData?.company?.companyDetails?.logo && <Image src={`${BASE_URL}/${paySlipData?.company?.companyDetails?.logo}`} alt="Preview" height={500} width={500} className='h-32' onError={(e) => {
                e.currentTarget.style.display = 'none';
              }} />}
            </div>
            <div className="flex flex-1 flex-col w-full h-full min-h-[650px]">
              {!paySlipData?.isSalaryGiven ?
                <div className="flex flex-1 flex-col items-center justify-center py-12 gap-4">
                  <FileX className="w-12 h-12 text-muted-foreground" />
                  <p className="text-lg font-semibold text-muted-foreground">
                    {t("salary.no_payslip_found")}
                  </p>
                  <p className="text-sm text-muted-foreground text-center max-w-md">
                    {t("salary.payslip_will_be_generated_once_salary_is_released")}
                  </p>
                </div>
                // <div className="relative">
                //   <PayslipSkeleton paySlipData={paySlipData} />
                // </div>
                :
                <CardContent className="">
                  <div className="flex-1 rounded-md py-1 dark:border-muted dark:bg-card">
                    <div className="flex items-center justify-center flex-col">
                      <div className="w-full p-4 my-2 rounded dark:bg-background" ref={printRef}>
                        <div className="flex justify-between">
                          <div className="w-[40%]">
                            <h4 className="text-lg font-semibold text-foreground">
                              {t("salary.payslip")} {selectedMonth} {selectedYear}
                            </h4>
                            <p className="mt-1 text-gray-600 text-sm dark:text-muted-foreground">{paySlipData?.company?.companyDetails?.companyName}</p>
                            {!isEmpty(paySlipData?.company?.companyDetails?.address?.fullAddress) ? (
                              <>
                                <p className="text-gray-500 text-sm mt-1 dark:text-muted-foreground">
                                  {paySlipData?.company?.companyDetails?.address?.fullAddress}, {paySlipData?.company?.companyDetails?.address?.city}
                                </p>
                                <p className="text-gray-500 text-sm mt-1 dark:text-muted-foreground">
                                  {paySlipData?.company?.companyDetails?.address?.state}, {paySlipData?.company?.companyDetails?.address?.country}, {paySlipData?.company?.companyDetails?.address?.zipCode}.
                                </p>
                              </>
                            ) : t("general_module.na")}
                          </div>
                          {paySlipData?.company?.companyDetails?.logo && <Image src={`${BASE_URL}/${paySlipData?.company?.companyDetails?.logo}`} alt="Preview" height={120} width={120} className='h-10' onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }} />}
                        </div>
                        <p className="mt-4 mb-1 font-semibold text-base text-foreground">{paySlipData?.guard?.name}</p>
                        <div className="gap-4 border-t border-slate-600 py-4 text-sm grid gap-y-1 dark:border-muted">
                          <div className="grid gap-4 py-2 grid-cols-1 xsm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 border-b dark:border-muted">
                            {[
                              [t("salary.emp_number"), paySlipData?.guard?.guardDetails?.guardNumber ?? t("general_module.na")],
                              [t("salary.date_joined"), formatDate(paySlipData?.guard?.guardDetails?.joinDate) ?? t("general_module.na")],
                              [t("salary.job_title"), paySlipData?.guard?.jobTitle ?? t("salary.security_guard")],
                              [t("salary.guard_type"), paySlipData?.guard?.guardDetails?.guardType?.title ?? t("general_module.na")],
                              [t("salary.email"), paySlipData?.guard?.email ?? t("general_module.na")],
                              [t("salary.mobile_number"), paySlipData?.guard?.mobile ?? t("general_module.na")],
                              [t("salary.account_holder"), paySlipData?.payrollSetting?.bankDetails?.accountHolderName ?? t("general_module.na")],
                              [t("salary.bank_name1"), paySlipData?.payrollSetting?.bankDetails?.bankName ?? t("general_module.na")],
                              [t("salary.bank_swift_code"), paySlipData?.payrollSetting?.bankDetails?.swiftCode ?? t("general_module.na")],
                              [t("salary.account_no"), paySlipData?.payrollSetting?.bankDetails?.accountNumber ?? t("general_module.na")],
                            ].map(([label, value], i) => (
                              <div key={i} className="flex flex-col">
                                <span className="font-semibold text-foreground">{label}</span>
                                <span className="text-foreground">{value}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                        <div className="border-t border-slate-400 dark:border-muted">
                          <h5 className="text-sm font-semibold mt-6 mb-2 text-foreground">{t("salary.salary_details")}</h5>
                          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-4 gap-4 text-sm border-t border-slate-400 dark:border-muted">
                            <div className="mt-2">
                              <p className="text-sm text-muted-foreground">{t("salary.actual_payable_days")}</p>
                              <p className="text-foreground text-base font-medium">{paySlipData?.summary?.totalPresentDays}</p>
                            </div>
                            <div className="mt-2">
                              <p className="text-sm text-muted-foreground">{t("salary.total_working_days")}</p>
                              <p className="text-foreground text-base font-medium">{paySlipData?.summary?.totalWorkingDays}</p>
                            </div>
                            <div className="mt-2">
                              <p className="text-sm text-muted-foreground">{t("salary.loss_of_pay_days")}</p>
                              <p className="text-foreground text-base font-medium">{paySlipData?.summary?.leaves?.unpaid}</p>
                            </div>
                            <div className="mt-2">
                              <p className="text-sm text-muted-foreground">{t("salary.holidays")}</p>
                              <p className="text-foreground text-base font-medium">{paySlipData?.summary?.totalHolidays}</p>
                            </div>
                          </div>
                        </div>
                        <h5 className="text-sm font-semibold mt-6 text-foreground">{t("salary.earnings")}</h5>
                        <div className="flex flex-col gap-1 text-sm text-foreground sm:w-[60%] lg:w-[40%] ms-auto pe-2">
                          <div className="flex justify-between">
                            <span>{t("salary.basic_wage")}:</span>
                            <span>${(paySlipData?.payrollSetting?.basicWage ?? 0).toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>{t("salary.gross_wage")}:</span>
                            <span>${(paySlipData?.payrollSetting?.grossWage ?? 0).toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>{t("salary.net_wage")}:</span>
                            <span>${(paySlipData?.payrollSetting?.netWage ?? 0).toFixed(2)}</span>
                          </div>
                          {/* <div className="flex justify-between">
                        <span>Total Wage:</span>
                        <span>${paySlipData?.payrollSummary?.totalWage?.toFixed(2)}</span>
                      </div> */}
                          <div className="flex justify-between">
                            <span>{t("salary.present_days_wage")}:</span>
                            <span>${paySlipData?.payrollSummary?.presentDaysWage?.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>{t("salary.overtime_amount")}:</span>
                            <span>${paySlipData?.payrollSummary?.overTimeAmount?.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>{t("salary.bonus")}:</span>
                            <span>${paySlipData?.bonus?.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>{t("salary.unpaid_leave_cut")}:</span>
                            <span>${paySlipData?.payrollSummary?.unpaidLeaveCut?.toFixed(2)}</span>
                          </div>
                          {/* <div className="flex justify-between">
                        <span>Tax Amount:</span>
                        <span>₹{paySlipData?.payrollSummary?.taxAmount?.toFixed(2)}</span>
                      </div> */}
                        </div>

                        <div className="bg-gray-200 my-4 p-2 dark:bg-secondary rounded-sm">
                          <div className="flex justify-between text-sm font-semibold sm:w-[60%] lg:w-[40%] ms-auto">
                            <span>{t("salary.payable_salary")}:</span>
                            <span>${paySlipData?.payrollSummary?.netSalary?.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between text-sm sm:w-[60%] lg:w-[40%] font-semibold  ms-auto">
                            <span>{t("salary.salary_in_words")}:</span>
                            <span className="italic text-sm">
                              {toWords(Math.floor(paySlipData?.payrollSummary?.netSalary || 0))}
                            </span>
                          </div>
                        </div>
                        <p className="mb-1 text-sm text-foreground">
                          <strong>{t("salary.note")} :</strong>{' '}
                          <span className="italic">
                            {t("salary.all_amounts_displayed_in_this_payslip_are_in")} <strong>{t("salary.usd")} ($)</strong>
                          </span>
                        </p>
                        <p className="italic text-[11px] mt-1 text-foreground">
                          {t("salary.this_is_computer_generated_statement_does_not_require_signature")}
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              }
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
        :
        <Card className="md:col-span-3 flex items-center justify-center h-[700px]">
          <CardContent className="text-center">
            <AlertCircle className="w-10 h-10 text-muted-foreground mx-auto mb-2" />

            <h4 className="text-lg font-semibold mb-1">
              {t("salary.no_salary_data")}
            </h4>

            <p className="text-sm text-muted-foreground mb-2">
              {t("salary.guard_not_joined_yet") || "This guard has not joined yet, so no salary data is available."}
            </p>

            {paySlipData?.guard?.guardDetails?.joinDate && (
              <p className="text-sm text-muted-foreground mb-4">
                <strong>{t("general_module.joining_date")}:</strong>{" "}
                {new Date(paySlipData?.guard?.guardDetails?.joinDate).toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </p>
            )}

            <Button
              variant="lightPrimary"
              size="sm"
              onClick={() => router.back()}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              {t("general_module.back")}
            </Button>
          </CardContent>
        </Card>

      }
    </>
  );
};

export default PayslipPage;
