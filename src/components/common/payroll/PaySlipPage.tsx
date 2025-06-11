import React, { useRef, useState } from 'react';
import clsx from 'clsx';
import { ChevronDown, ArrowDownToLine, ArrowLeft, Loader } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from '@headlessui/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from 'react-query';
import { getMonthlySummary, releaseSalary, downloadSalarySlip } from '@/actions/payrollAction';
import { handleApiError } from '@/lib/validation';
import Loading from '../loader';
import { PayslipSkeleton } from './PayslipSkeleton';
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

  const handleRelease = async (form: any) => {
    setModalLoading(true);
    try {
      const response = await releaseSalary({
        guardId: guardId,
        month: getMonthNumber(selectedMonth),
        year: selectedYear,
        ...form,
      });
      setModalOpen(false);
      queryClient.invalidateQueries(['monthlySummary']);
      if (response?.status === 2) {
        handleApiError(response);
      } else {
        toast.success('Salary released successfully');
      }
    } catch (e) {
    } finally {
      setModalLoading(false);
    }
  };

  if (isLoading) {
    return <Loading />;
  }

  if (!paySlipData) {
    return <div>No data available</div>;
  }

  return (
    <div className="grid grid-cols-4 gap-6">
      <div className="flex items-center justify-end gap-3 mb-2 col-span-full">
        <Listbox value={selectedYear} onChange={setSelectedYear}>
          <ListboxButton
            className={clsx(
              'w-[200px] rounded border border-primary p-2 text-sm font-medium flex items-center justify-between',
              'focus:outline-none data-[focus]:outline-2 data-[focus]:-outline-offset-2 data-[focus]:outline-white/25',
              'dark:border-muted'
            )}
          >
            Year {selectedYear}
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
            <Button onClick={() => setModalOpen(true)}>Create PaySlip</Button>
            :
            <Button
              className="px-2 text-sm rounded border border-primary bg-white text-primary hover:text-white font-semibold dark:bg-card dark:text-primary-foreground"
              onClick={handleDownloadPdf}
              disabled={downloadFlag}
            >
              {downloadFlag ?
                <>
                  Downloading...
                  <Loader className="h-4 w-4 ml-2 inline-block" />
                </> :
                <>
                  {selectedMonth} Pay Slip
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
          Back
        </Button>
      </div>
      <Card className='col-span-1 border-solid'>
        <CardContent>
          <div className="p-2 rounded-md text-white dark:text-muted-foreground dark:border-muted my-2">
            <ul className=''>
              {monthsByYear[selectedYear]?.map((month) => (
                <li
                  key={month}
                  className={clsx(
                    "rounded-md px-2 cursor-pointer border dark:border-white/20 text-black text-sm mb-1 ",
                    month === selectedMonth ? "bg-slate-300" : "",
                    "hover:bg-slate-200",
                    "dark:bg-card",
                    "dark:text-foreground",
                    "dark:hover:bg-muted"
                  )}
                  onClick={() => setSelectedMonth(month)}
                >
                  <p className="p-2">{month}</p>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
      <Card className="col-span-3 relative border-solid">
        <div className='absolute -rotate-45 top-1/2 start-1/2 -translate-x-1/2 -translate-y-1/2 opacity-20'>
          {paySlipData?.company?.companyDetails?.logo && <Image src={`${BASE_URL}/${paySlipData?.company?.companyDetails?.logo}`} alt="Preview" height={500} width={500} className='h-32' onError={(e) => {
            e.currentTarget.style.display = 'none';
          }} />}
        </div>
        <div className="flex flex-col w-full">
          {!paySlipData?.isSalaryGiven ?
            <div className="relative">
              <PayslipSkeleton paySlipData={paySlipData} />
            </div>
            :
            <CardContent className="">
              <div className="flex-1 rounded-md py-1 dark:border-muted dark:bg-card">
                <div className="flex items-center justify-center flex-col">
                  <div className="w-full p-4 my-2 rounded dark:bg-background" ref={printRef}>
                    <div className="flex justify-between">
                      <div className="w-[40%]">
                        <h4 className="text-lg font-semibold text-foreground">
                          PAYSLIP {selectedMonth} {selectedYear}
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
                        ) : "N/A"}
                      </div>
                      {paySlipData?.company?.companyDetails?.logo && <Image src={`${BASE_URL}/${paySlipData?.company?.companyDetails?.logo}`} alt="Preview" height={120} width={120} className='h-10' onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }} />}
                    </div>
                    <p className="mt-4 mb-1 font-semibold text-base text-foreground">{paySlipData?.guard?.name}</p>
                    <div className="gap-4 border-t border-slate-600 py-4 text-sm grid gap-y-1 dark:border-muted">
                      <div className="grid gap-4 py-2 grid-cols-1 md:grid-cols-4 border-b dark:border-muted">
                        {[
                          ['EMP NUMBER: ', paySlipData?.guard?.guardDetails?.guardNumber ?? "N/A"],
                          ['Date Joined:', formatDate(paySlipData?.guard?.guardDetails?.joinDate) ?? "N/A"],
                          ['Job Title:', "Security Guard"],
                          ['Guard Type:', paySlipData?.guard?.guardDetails?.guardType?.title ?? "N/A"],
                          ['Email:', paySlipData?.guard?.email ?? "N/A"],
                          ['Mobile Number:', paySlipData?.guard?.mobile ?? "N/A"],
                          ['Account Holder:', paySlipData?.payrollSetting?.bankDetails?.accountHolderName ?? "N/A"],
                          ['Bank Name:', paySlipData?.payrollSetting?.bankDetails?.bankName ?? "N/A"],
                          ['Bank Swift Code:', paySlipData?.payrollSetting?.bankDetails?.swiftCode ?? "N/A"],
                          ['Account No:', paySlipData?.payrollSetting?.bankDetails?.accountNumber ?? "N/A"],
                        ].map(([label, value], i) => (
                          <div key={i} className="flex flex-col">
                            <span className="font-semibold text-foreground">{label}</span>
                            <span className="text-foreground">{value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="border-t border-slate-400 dark:border-muted">
                      <h5 className="text-sm font-semibold mt-6 mb-2 text-foreground">SALARY DETAILS</h5>
                      <div className="grid grid-cols-4 gap-4 text-sm border-t border-slate-400 dark:border-muted">
                        <div className="mt-2">
                          <p className="text-sm text-muted-foreground">Actual Payable Days</p>
                          <p className="text-foreground text-base font-medium">{paySlipData?.summary?.totalPresentDays}</p>
                        </div>
                        <div className="mt-2">
                          <p className="text-sm text-muted-foreground">Total Working Days</p>
                          <p className="text-foreground text-base font-medium">{paySlipData?.summary?.totalWorkingDays}</p>
                        </div>
                        <div className="mt-2">
                          <p className="text-sm text-muted-foreground">Loss of Pay Days</p>
                          <p className="text-foreground text-base font-medium">{paySlipData?.summary?.totalLeaves}</p>
                        </div>
                        <div className="mt-2">
                          <p className="text-sm text-muted-foreground">Holidays</p>
                          <p className="text-foreground text-base font-medium">{paySlipData?.summary?.totalHolidays}</p>
                        </div>
                      </div>
                    </div>
                    <h5 className="text-sm font-semibold mt-6 text-foreground">EARNINGS</h5>
                    <div className="flex flex-col gap-1 text-sm text-foreground w-[40%] ms-auto pe-2">
                      <div className="flex justify-between">
                        <span>Basic Wage:</span>
                        <span>${paySlipData?.payrollSetting?.basicWage?.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Gross Wage:</span>
                        <span>${paySlipData?.payrollSetting?.grossWage?.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Net Wage:</span>
                        <span>${paySlipData?.payrollSetting?.netWage?.toFixed(2)}</span>
                      </div>
                      {/* <div className="flex justify-between">
                        <span>Total Wage:</span>
                        <span>${paySlipData?.payrollSummary?.totalWage?.toFixed(2)}</span>
                      </div> */}
                      <div className="flex justify-between">
                        <span>Present Days Wage:</span>
                        <span>${paySlipData?.payrollSummary?.presentDaysWage?.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Overtime Amount:</span>
                        <span>${paySlipData?.payrollSummary?.overTimeAmount?.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Bonus:</span>
                        <span>${paySlipData?.bonus?.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Unpaid Leave Cut:</span>
                        <span>${paySlipData?.payrollSummary?.unpaidLeaveCut?.toFixed(2)}</span>
                      </div>
                      {/* <div className="flex justify-between">
                        <span>Tax Amount:</span>
                        <span>₹{paySlipData?.payrollSummary?.taxAmount?.toFixed(2)}</span>
                      </div> */}
                    </div>

                    <div className="bg-gray-200 my-4 p-2 dark:bg-secondary rounded-sm">
                      <div className="flex justify-between text-sm font-semibold w-[40%] ms-auto">
                        <span>Net Salary:</span>
                        <span>${paySlipData?.payrollSummary?.netSalary?.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-sm w-[40%] font-semibold  ms-auto">
                        <span>Salary in Words:</span>
                        <span className="italic text-sm">
                          {toWords(Math.floor(paySlipData?.payrollSummary?.netSalary || 0))}
                        </span>
                      </div>
                    </div>
                    <p className="mb-1 text-sm text-foreground">
                      <strong>**Note :</strong>{' '}
                      <span className="italic">
                        All amounts displayed in this payslip are in <strong>USD ($)</strong>
                      </span>
                    </p>
                    <p className="italic text-[11px] mt-1 text-foreground">
                      *This is computer generated statement, does not require signature.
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
        onSubmit={handleRelease}
        initialData={paySlipData}
        t={t}
      />
    </div>
  );
};

export default PayslipPage;
