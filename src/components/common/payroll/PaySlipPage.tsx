import React, { useRef, useState } from 'react';
import clsx from 'clsx';
import { ChevronDown, ArrowDownToLine } from 'lucide-react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from '@headlessui/react';
import MainLogo from '@/components/icons/mainLogo';
import { PayslipSkeleton } from './PayslipSkeleton';

// Types
interface PayslipData {
  month: number;
  year: number;
  entity: {
    entityName: string;
    addressLine1: string;
    addressLine2: string;
    city: string;
    state: string;
    zipCode: string;
  };
  payslips: {
    userId: {
      empNumber: string;
      joinday: string;
      department: { name: string };
      jobTitle: { name: string };
      mobileNumber: string;
      paymentMode: string;
      bankName: string;
      ifscCode: string;
      bankAccount: string;
      panNumber: string;
    };
    totalWorkingDays: number;
    lopDays: number;
    payableDays: number;
    totalSalary: number;
    tax: number;
  };
}

interface User {
  name: string;
  joinday: string;
}

// Static data
const staticUser: User = {
  name: "MAHAM",
  joinday: "2022-01-15"
};

const staticPayslipData: PayslipData = {
  month: 11, // November
  year: 2024,
  entity: {
    entityName: "Elaunch Technologies Pvt Ltd",
    addressLine1: "123 Business District",
    addressLine2: "Tech Park",
    city: "Ahmedabad",
    state: "Gujarat",
    zipCode: "380001"
  },
  payslips: {
    userId: {
      empNumber: "EMP001",
      joinday: "2022-01-15",
      department: { name: "Software Development" },
      jobTitle: { name: "Software Engineer" },
      mobileNumber: "+91 9876543210",
      paymentMode: "Bank Transfer",
      bankName: "HDFC Bank",
      ifscCode: "HDFC0000123",
      bankAccount: "50100123456789",
      panNumber: "ABCDE1234F"
    },
    totalWorkingDays: 30,
    lopDays: 0,
    payableDays: 30,
    totalSalary: 50000,
    tax: 5000
  }
};

const getYearsAndMonths = (joinYear: number): { years: number[]; monthsByYear: { [key: number]: string[] } } => {
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth();

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const years: number[] = [];
  const monthsByYear: { [key: number]: string[] } = {};

  for (let year = joinYear; year <= currentYear; year++) {
    years.push(year);
    if (year === currentYear) {
      monthsByYear[year] = monthNames.slice(0, currentMonth + 1);
    } else {
      monthsByYear[year] = monthNames;
    }
  }

  return { years, monthsByYear };
};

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

const getMonthName = (monthNumber: number): string => {
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  return monthNames[monthNumber - 1] || '-';
};

const PayslipPage = ({ t }: { t: (key: string) => string }) => {
  const joinYear = parseInt(staticUser.joinday.split('-')[0]);
  const { years, monthsByYear } = getYearsAndMonths(joinYear);
  const [selectedYear, setSelectedYear] = useState<number>(years[years.length - 1]);
  const [selectedMonth, setSelectedMonth] = useState<string>(new Date().toLocaleString('default', { month: 'long' }));
  const printRef = useRef<HTMLDivElement>(null);
  const [skeletonLoader, setSkeletonLoader] = useState(false);

  // Static payslip data - in a real app, this would be filtered by selected month/year
  const paySlip: PayslipData = staticPayslipData;

  const handleDownloadPdf = async (): Promise<void> => {
    const element = printRef.current;
    if (!element) return;

    try {
      const canvas = await html2canvas(element);
      const data = canvas.toDataURL('image/png');

      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgProps = pdf.getImageProperties(data);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

      pdf.addImage(data, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save('payslip.pdf');
    } catch (error) {
      console.error('Error generating PDF:', error);
    }
  };

  const calculateSalaryComponents = (totalSalary: number) => {
    const basic = totalSalary * 0.4;
    const hra = totalSalary * 0.16;
    const medical = 1250;
    const conveyance = 1600;
    const professional = 800;

    const fixedComponents = basic + hra + medical + conveyance + professional;
    const specialAllowance = Math.max(totalSalary - fixedComponents, 0);

    return {
      basic,
      hra,
      medical,
      conveyance,
      professional,
      specialAllowance
    };
  };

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

          skeletonLoader ?
            <Button>Create PaySlip</Button>
            :
            <Button
              className="px-2 text-sm rounded border border-primary bg-white text-primary hover:text-white font-semibold dark:bg-card dark:text-primary-foreground"
              onClick={handleDownloadPdf}
            >
              {selectedMonth} Pay Slip
              <ArrowDownToLine className="h-4 w-4 ml-2 inline-block" />
            </Button>
        }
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
          <MainLogo className='h-32' />
        </div>
        <div className="flex flex-col w-full">
          {
            skeletonLoader ?
              <div className="relative">
                <PayslipSkeleton />
              </div>
              :
              <CardContent className="">
                <div className="flex-1 rounded-md py-1 dark:border-muted dark:bg-card">
                  <div className="flex items-center justify-center flex-col">
                    <div className="w-full p-4 my-2 rounded dark:bg-background" ref={printRef}>
                      <div className="flex justify-between">
                        <div className="w-[40%]">
                          <h4 className="text-lg font-semibold text-foreground">
                            PAYSLIP {getMonthName(paySlip.month)} {selectedYear}
                          </h4>
                          <p className="mt-1 text-gray-600 text-sm dark:text-muted-foreground">{paySlip.entity.entityName}</p>
                          <p className="text-gray-500 text-sm mt-1 dark:text-muted-foreground">
                            {paySlip.entity.addressLine1}, {paySlip.entity.addressLine2},
                          </p>
                          <p className="text-gray-500 text-sm mt-1 dark:text-muted-foreground">
                            {paySlip.entity.city}, {paySlip.entity.state}, {paySlip.entity.zipCode}
                          </p>
                        </div>
                        <MainLogo className='h-10' />
                      </div>
                      <p className="mt-4 mb-1 font-semibold text-base text-foreground">{staticUser.name}</p>
                      <div className="gap-4 border-t border-slate-600 py-4 text-sm grid gap-y-1 dark:border-muted">
                        <div className="grid gap-4 py-2 grid-cols-1 md:grid-cols-4 border-b dark:border-muted">
                          {[
                            ['EMP NUMBER: ', paySlip.payslips.userId.empNumber],
                            ['Date Joined:', formatDate(paySlip.payslips.userId.joinday)],
                            ['Department:', paySlip.payslips.userId.department.name],
                            ['Job Title:', paySlip.payslips.userId.jobTitle.name],
                            ['Mobile Number:', paySlip.payslips.userId.mobileNumber],
                            ['Payment Mode:', paySlip.payslips.userId.paymentMode],
                            ['Bank:', paySlip.payslips.userId.bankName],
                            ['Bank IFSC:', paySlip.payslips.userId.ifscCode],
                            ['Account #:', paySlip.payslips.userId.bankAccount],
                            ['PAN:', paySlip.payslips.userId.panNumber],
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
                            <p className="text-foreground text-base font-medium">{paySlip.payslips.totalWorkingDays}</p>
                          </div>
                          <div className="mt-2">
                            <p className="text-sm text-muted-foreground">Total Working Days</p>
                            <p className="text-foreground text-base font-medium">{paySlip.payslips.totalWorkingDays}</p>
                          </div>
                          <div className="mt-2">
                            <p className="text-sm text-muted-foreground">Loss of Pay Days</p>
                            <p className="text-foreground text-base font-medium">{paySlip.payslips.lopDays}</p>
                          </div>
                          <div className="mt-2">
                            <p className="text-sm text-muted-foreground">Days Payable</p>
                            <p className="text-foreground text-base font-medium">{paySlip.payslips.payableDays}</p>
                          </div>
                        </div>
                      </div>
                      <h5 className="text-sm font-semibold mt-6 text-foreground">EARNINGS</h5>
                      {(() => {
                        const components = calculateSalaryComponents(paySlip.payslips.totalSalary);
                        return (
                          <div className="flex flex-col gap-1 text-sm text-foreground w-[40%] ms-auto pe-2">
                            <div className="flex justify-between">
                              <span>Basic (40%):</span>
                              <span>₹{components.basic.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>HRA (16%):</span>
                              <span>₹{components.hra.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Medical Allowance:</span>
                              <span>₹{components.medical}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Conveyance Allowance:</span>
                              <span>₹{components.conveyance}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Professional Allowance:</span>
                              <span>₹{components.professional}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Special Allowance:</span>
                              <span>₹{components.specialAllowance.toFixed(2)}</span>
                            </div>
                          </div>
                        );
                      })()}
                      <div className="bg-gray-200 my-4 p-2 dark:bg-secondary rounded-sm">
                        <div className="flex justify-between text-sm font-semibold w-[40%] ms-auto">
                          <span>Payable Salary:</span>
                          <span>₹{(paySlip.payslips.totalSalary - paySlip.payslips.tax).toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-sm w-[40%] font-semibold  ms-auto">
                          <span>Salary in Words:</span>
                          <span className="italic text-sm">
                            {/* {toWords.convert(paySlip.payslips.totalSalary - paySlip.payslips.tax)} */}
                          </span>
                        </div>
                      </div>
                      <p className="mb-1 text-sm text-foreground">
                        <strong>**Note :</strong>{' '}
                        <span className="italic">
                          All amounts displayed in this payslip are in <strong>INR</strong>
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
    </div>

  );
};

export default PayslipPage;
