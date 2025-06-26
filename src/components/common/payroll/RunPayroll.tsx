"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react"
import {
    ArrowLeft, Briefcase, ChevronDown, ChevronsUpDownIcon, ChevronUp, CircleCheck, Hourglass, Keyboard, List, ScrollText, UserPlus, UserRoundCheck,
} from "lucide-react"
import moment from "moment"
import { useEffect, useMemo, useState } from "react"
import ProcessPayrollModal from '@/modals/ProcessPayrollModal'
import BankDetailsModal from '@/modals/BankDetailsModal'
import { useQuery } from "react-query"
import { DashboardSummuryPayload, bulkMonthlySummary } from "@/actions/payrollAction"
import { handleApiError } from "@/lib/validation"
import BonusOvertimeModal from '@/modals/BonusOvertimeModal'
import ReviewAllGuardModal from '@/modals/ReviewAllGuardModal'
import BulkLeaveApproveRejectModal from '@/modals/BulkLeaveApproveRejectModal'

// const generateMonthData = (year: any, salaryStatusByMonth: any) => {
//     const months = []
//     for (let i = 0; i < 12; i++) {
//         const month = moment().year(year).month(i)
//         const monthNum = i + 1
//         let status = "UPCOMING"
//         const today = moment()

//         if (month.isBefore(today, "month")) {
//             const stat = salaryStatusByMonth[monthNum]
//             if (!stat) {
//                 status = "PENDING"
//             } else if (stat.paid === 0) {
//                 status = "PENDING"
//             } else if (stat.paid === stat.total) {
//                 status = "COMPLETED"
//             } else {
//                 status = "PARTIAL"
//             }
//         } else if (month.isSame(today, "month")) {
//             status = "CURRENT"
//         }

//         months.push({
//             label: month.format("MMM YYYY"),
//             start: month.startOf("month").format("MMM DD"),
//             end: month.endOf("month").format("MMM DD"),
//             days: month.daysInMonth(),
//             status,
//         })
//     }
//     return months
// }

const generateMonthData = (year: any) => {
    const months = []
    for (let i = 0; i < 12; i++) {
        const month = moment().year(year).month(i)
        months.push({
            label: month.format("MMM YYYY"),
            start: month.startOf("month").format("MMM DD"),
            end: month.endOf("month").format("MMM DD"),
            days: month.daysInMonth(),
            status: moment().isSame(month, "month")
                ? "CURRENT"
                : moment().isBefore(month, "month")
                    ? "UPCOMING"
                    : "COMPLETED",
        })
    }
    return months
}

const RunPayroll = ({ t }: { t: (key: string) => string }) => {
    const currentYear = moment().year()
    const [selectedYear, setSelectedYear] = useState(currentYear)
    const [selectedMonthIndex, setSelectedMonthIndex] = useState(moment().year() === selectedYear ? moment().month() : 0)
    const startYear = 1999
    const endYear = moment().year();
    const years = Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i)
    const [salaryStatusByMonth, setSalaryStatusByMonth] = useState({})
    const months = useMemo(() => generateMonthData(selectedYear), [selectedYear])
    // const months = useMemo(() => generateMonthData(selectedYear, salaryStatusByMonth), [selectedYear, salaryStatusByMonth])
    // const startDate = moment().month(selectedMonthIndex).startOf("month").format("YYYY-MM-DD")
    // const endDate = moment().month(selectedMonthIndex).endOf("month").format("YYYY-MM-DD")
    // const currentMonth = months[selectedMonthIndex]
    // const isFutureMonth = currentMonth?.status === "UPCOMING"
    const [processPayrollModalOpen, setProcessPayrollModalOpen] = useState(false)
    const [bankDetailsModalOpen, setBankDetailsModalOpen] = useState(false)
    const [dashboardSummuryData, setdDshboardSummuryData] = useState<any>({})
    const [bonusModalOpen, setBonusModalOpen] = useState(false)
    const [reviewAllGuardModalOpen, setReviewAllGuardModalOpen] = useState(false)
    const currentMonthData = months[selectedMonthIndex];
    const isDisabled = currentMonthData?.status !== "COMPLETED";
    const isFutureDisabled = currentMonthData?.status === "UPCOMING";
    const [leaveModalOpen, setLeaveModalOpen] = useState(false)


    const handleProcessPayroll = () => {
        setProcessPayrollModalOpen(true)
    }

    const handlReviewAllGuard = () => {
        setReviewAllGuardModalOpen(true)
    }

    const handleBankDetails = () => {
        setBankDetailsModalOpen(true)
    }

    const handleLeaveDetails = () => {
        setLeaveModalOpen(true)
    }

    // Fetch guard list
    const queryKey = useMemo(
        () => ['payroll-dashboard-summury', selectedMonthIndex, selectedYear],
        [selectedMonthIndex, selectedYear]
    );

    const { isFetching, refetch: fetchDashboardSummury } = useQuery(
        queryKey,
        async () => {
            const params = {
                month: selectedMonthIndex + 1, // because moment month is 0-indexed
                year: selectedYear,
            };
            const response = await DashboardSummuryPayload(params);
            setdDshboardSummuryData(response?.data)
            return response.data || [];
        },
        {
            enabled: !!selectedYear,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    useEffect(() => {
        fetchDashboardSummury();
    }, [selectedMonthIndex, selectedYear]);


    const handleBonusOvertime = () => {
        setBonusModalOpen(true)
    }

    return (
        <>
            <Card className="">
                <CardContent className="dark:bg-card rounded-lg">
                    <div className="space-y-4">
                        <div className="w-full flex items-center justify-end gap-2">
                            <Button size={'sm'}><ArrowLeft size={20} className="me-2" />Back</Button>
                            <Listbox value={selectedYear} onChange={setSelectedYear}>
                                <div className="relative">
                                    <ListboxButton className="relative w-full h-9 cursor-pointer rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-secondary/80 py-2 pl-3 pr-10 text-left shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm text-gray-900 dark:text-gray-100">
                                        <span className="block truncate">{selectedYear}</span>
                                        <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                                            <ChevronsUpDownIcon className="h-4 w-4 text-gray-400 dark:text-gray-500" />
                                        </span>
                                    </ListboxButton>

                                    <ListboxOptions className="absolute z-10 mt-1 max-h-60 theme-scrollbar w-full overflow-auto rounded-md bg-white dark:bg-background py-1 text-sm shadow-lg ring-1 ring-black dark:ring-gray-600 ring-opacity-5 focus:outline-none">
                                        {years.map((year) => (
                                            <ListboxOption
                                                key={year}
                                                value={year}
                                                className={({ active }) =>
                                                    `cursor-pointer select-none py-2 pl-4 pr-4 ${active ? "bg-primary/10 text-primary" : "text-gray-900 dark:text-gray-100"
                                                    }`
                                                }
                                            >
                                                {({ selected }) => (
                                                    <>
                                                        <span className={`text-start ${selected ? "font-medium" : "font-normal"}`}>{year}</span>
                                                    </>
                                                )}
                                            </ListboxOption>
                                        ))}
                                    </ListboxOptions>
                                </div>
                            </Listbox>
                        </div>

                        <div className="flex justify-between gap-2 border dark:border-gray-600 rounded-lg p-2.5 overflow-x-auto theme-scrollbar bg-white dark:bg-secondary/80">
                            {months.map((m, idx) => (
                                <div
                                    onClick={() => setSelectedMonthIndex(idx)}
                                    key={idx}
                                    className={`border dark:border-gray-600 rounded-lg 
                                        ${idx === selectedMonthIndex
                                            ? "bg-primary/50 text-white"
                                            : "bg-white dark:bg-card text-gray-700 dark:text-gray-200"
                                        }`}
                                >
                                    <button className="px-4 py-2 text-sm text-center whitespace-nowrap transition-all duration-200">
                                        <div>{m.label}</div>
                                        <div className="text-xs">
                                            {m.start} - {m.end}
                                        </div>
                                    </button>
                                    <div
                                        className={`${idx === selectedMonthIndex ? "bg-primary text-white" : m.status === "COMPLETED" ? "bg-[#8dca50] text-white" : "bg-gray-100 dark:bg-background/80 text-gray-700 dark:text-gray-200"} cursor-pointer py-1 flex items-center justify-center w-full border-t dark:border-gray-600 pt-1 rounded-b-md`}
                                    >
                                        <div className="flex gap-0.5 text-xs">
                                            {(m.status === "COMPLETED" || m.status === "CURRENT") && <CircleCheck className="h-4 w-4" />}
                                            {m.status}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* <div className="border border-gray-200 dark:border-gray-600 rounded-xl p-2.5 bg-white dark:bg-secondary/80">
                            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                                {currentMonth.label}
                                <span className="text-xs text-gray-400 dark:text-gray-500">
                                    {" "}
                                    ({currentMonth.start} - {currentMonth.end}, {currentMonth.days} days)
                                </span>
                            </h2>
                            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mt-2">
                                <div className="flex justify-between gap-8 text-sm border dark:border-gray-600 px-4 py-2 rounded-lg bg-gray-100 dark:bg-card xl:w-fit w-full">
                                    <div className="flex flex-col gap-y-0.5">
                                        <p className="text-xs text-gray-500 dark:text-gray-400">Total Employees</p>
                                        <div className="flex gap-1">
                                            <p className="text-base text-black dark:text-white">{employeeList?.totalEmployee}</p>
                                            <div className="flex gap-0.5 mt-1">
                                                <p>
                                                    <ChevronUp className="h-4 w-4 text-[#8dca50]" />
                                                </p>
                                                <p className="text-xs text-gray-700 dark:text-gray-300">{employeeList?.employeesJoined}</p>
                                                <p>
                                                    <ChevronDown className="h-4 w-4 text-red-300" />
                                                </p>
                                                <p className="text-xs text-gray-700 dark:text-gray-300">{employeeList?.employeesLeft}</p>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex flex-col gap-y-0.5">
                                        <p className="text-xs text-gray-500 dark:text-gray-400">Calendar Days</p>
                                        <p className="text-base text-black dark:text-white">{currentMonth1.days}</p>
                                    </div>
                                    <div className="flex flex-col gap-y-1">
                                        <p className="text-xs text-gray-500 dark:text-gray-400">Payroll Processed</p>
                                        <p className="text-sm text-black dark:text-white">
                                            {employeeList?.processedEmployees}/{employeeList?.totalEmployee} Employees
                                        </p>
                                    </div>
                                </div>
                                <div className="flex gap-8 justify-between">
                                    <div className="flex flex-col">
                                        <p className="text-xs text-gray-500 dark:text-gray-400">Total Payroll Cost</p>
                                        <p className="text-sm text-black dark:text-white">INR {employeeList?.totalPayrollCost}</p>
                                        <p className="text-xs text-black dark:text-gray-300">
                                            {pastEmployeeList?.monthName}:{" "}
                                            <span className="text-primary"> INR {pastEmployeeList?.totalPayrollCost}</span>
                                        </p>
                                    </div>
                                    <span className="text-gray-500 dark:text-gray-400">=</span>
                                    <div className="flex flex-col">
                                        <p className="text-xs text-gray-500 dark:text-gray-400">Employee Deposit</p>
                                        <p className="text-sm text-black dark:text-white">INR {employeeList?.totalSalary}</p>
                                        <p className="text-xs text-black dark:text-gray-300">
                                            {pastEmployeeList?.monthName}:{" "}
                                            <span className="text-primary"> INR {pastEmployeeList?.totalSalary}</span>
                                        </p>
                                    </div>
                                    <span className="text-gray-500 dark:text-gray-400">+</span>
                                    <div className="flex flex-col">
                                        <p className="text-xs text-gray-500 dark:text-gray-400">Total Deduction</p>
                                        <p className="text-sm text-black dark:text-white">INR {employeeList?.totalDeductions}</p>
                                        <p className="text-xs text-black dark:text-gray-300">
                                            {pastEmployeeList?.monthName}:{" "}
                                            <span className="text-primary"> INR {pastEmployeeList?.totalDeductions}</span>
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div> */}

                        <div className="">
                            <div className="border dark:border-gray-600 p-4 w-full rounded-md bg-white dark:bg-secondary/80">
                                <div className="flex border-b dark:border-gray-600 pb-4">
                                    <p className="text-sm text-gray-900 dark:text-gray-100">Run payroll</p>
                                </div>
                                <>
                                    <div className="flex flex-col gap-4 text-sm flex-grow mt-6">

                                        <div className="flex justify-end space-x-2 mt-2">
                                            <Button
                                                size="sm"
                                                onClick={handleProcessPayroll}
                                                disabled={isDisabled}
                                                title={isDisabled ? "Payroll can only be processed for completed months" : ""}
                                            >
                                                Process Payroll
                                            </Button>
                                            <Button
                                                size={'sm'}
                                                disabled={isDisabled}
                                                onClick={handlReviewAllGuard}
                                            >
                                                Review all employees
                                            </Button>
                                            {/* <Button size={'sm'}>
                                                Lock Payroll
                                            </Button> */}
                                        </div>
                                        <div className="grid xl:grid-cols-3 lg:grid-cols-1 md:grid-cols-2 grid-cols-1 gap-2.5">
                                            {[
                                                {
                                                    icon: <List className="w-4 h-4 text-teal-600" />,
                                                    bg: "bg-teal-100 dark:bg-teal-900/70",
                                                    title: "Leave, Attendance & Payable Units",
                                                    onClick: handleLeaveDetails,
                                                    disabled: isFutureDisabled,
                                                },
                                                {
                                                    icon: <UserPlus className="w-4 h-4 text-pink-700" />,
                                                    bg: "bg-pink-200 dark:bg-pink-900/50",
                                                    title: "Bank Details",
                                                    onClick: handleBankDetails,
                                                    disabled: false,
                                                },
                                                {
                                                    icon: <Briefcase className="w-4 h-4 text-indigo-600" />,
                                                    bg: "bg-indigo-200 dark:bg-indigo-900/50",
                                                    title: "Bonus & Overtime",
                                                    onClick: handleBonusOvertime,
                                                    disabled: isDisabled,
                                                },
                                            ].map((item: any, index) => (
                                                <div
                                                    key={index}
                                                    className={`border dark:border-gray-600 rounded-lg py-3 px-4 flex gap-4 items-center bg-white dark:bg-card
                ${item.disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/50"}`}
                                                    onClick={() => !item.disabled && item.onClick?.()}
                                                >
                                                    <div className={`${item.bg} p-2 rounded-full`}>{item.icon}</div>
                                                    <div className="flex flex-col">
                                                        <p className="font-medium text-gray-900 dark:text-gray-100">{item.title}</p>
                                                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">No Action taken</p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>


                                    </div>
                                </>
                            </div>

                            {/* <div className="xl:col-span-3 lg:col-span-4 col-span-full border dark:border-gray-600 rounded-md shadow-sm bg-white dark:bg-secondary/80">
                                <p className="text-sm font-medium mb-2 border-b dark:border-gray-600 py-2 px-3 text-gray-900 dark:text-gray-100">
                                    Activity
                                </p>
                                <div className={`overflow-y-auto ${activityLog?.length === 0 ? "h-auto" : "max-h-[320px]"}`}>
                                    {activityLog?.length > 0 ? (
                                        activityLog.map((employee, index) => (
                                            <div key={index} className="flex flex-col px-3 border-b dark:border-gray-600 py-1">
                                                <div className="flex items-center justify-between text-xs">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-semibold uppercase h-6 w-6 p-2 text-white bg-primary rounded-full flex items-center justify-center text-sm hover:z-[9]">
                                                            {employee?.userName
                                                                ?.split(" ")
                                                                .slice(0, 2)
                                                                .map((name) => name[0])
                                                                .join("")}
                                                        </span>
                                                        <p className="font-medium text-sm text-gray-900 dark:text-gray-100">{employee?.userName}</p>
                                                    </div>
                                                    <p className="text-gray-500 dark:text-gray-400">
                                                        {employee?.createdAt ? moment(employee.createdAt).format("MMM-DD, (HH:mm A)") : ""}
                                                    </p>
                                                </div>
                                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{employee?.module}</p>
                                                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{employee?.action}</p>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="text-xs text-gray-500 dark:text-gray-400 pt-2 px-3">No Activity</div>
                                    )}
                                </div>
                            </div> */}
                        </div>
                        <div className="w-full">
                            <div className="p-6 bg-white dark:bg-secondary/80 rounded-md border dark:border-gray-600 pt-2 pb-2">
                                {/* <div className="flex justify-between items-center">
                                    <div className="flex gap-2">
                                        <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">Payroll Outcome</p>
                                    </div>
                                    <div className="flex space-x-4 text-sm">
                                        <p className="px-4 py-2 text-primary flex gap-1 cursor-pointer hover:text-primary/80">
                                            <Keyboard className="h-5 w-5" />
                                            View Pay Register
                                        </p>
                                        <p className="px-4 py-2 text-primary flex gap-1 cursor-pointer hover:text-primary/80">
                                            <ScrollText className="h-5 w-5" />
                                            Manage PaySlip
                                        </p>
                                    </div>
                                </div> */}

                                {/* <div className="border dark:border-gray-600 rounded-lg p-4 mb-6 pt-2 bg-gray-50 dark:bg-card"> */}
                                <div>
                                    <h3 className="text-base font-medium mb-2 text-gray-900 dark:text-gray-100">Employee payables</h3>
                                    <div className="grid grid-cols-5 gap-4 items-center">
                                        <div>
                                            <p className="text-sm text-gray-500 dark:text-gray-400">Employees to be paid</p>
                                            <p className="font-medium text-base text-gray-900 dark:text-gray-100">{dashboardSummuryData?.employeesToBePaid || 0}</p>
                                        </div>
                                        <div>
                                            <p className="text-sm text-gray-500 dark:text-gray-400">Bank Transfer</p>
                                            <p className="font-medium text-base text-gray-900 dark:text-gray-100">{dashboardSummuryData?.totalBankTransfer || 0}</p>
                                        </div>
                                        {/* <div>
                                            <p className="text-sm text-gray-500 dark:text-gray-400">Cheques</p>
                                            <p className="font-medium text-base text-gray-900 dark:text-gray-100">INR 0.00</p>
                                        </div>
                                        <div>
                                            <p className="text-sm text-gray-500 dark:text-gray-400">Cash</p>
                                            <p className="font-medium text-base text-gray-900 dark:text-gray-100">INR 0.00</p>
                                        </div> */}
                                        {/* <div className="text-right">
                                            <button className="px-4 py-2 bg-primary text-white rounded text-xs cursor-pointer hover:bg-primary/90">
                                                Manage payments
                                            </button>
                                        </div> */}
                                    </div>
                                </div>

                                {/* <div className="border dark:border-gray-600 rounded-lg p-4 mb-6 pt-2 bg-gray-50 dark:bg-card">
                                    <h3 className="text-lg font-medium mb-2 text-gray-900 dark:text-gray-100">Income Tax (TDS)</h3>
                                    <div className="flex justify-between gap-4 items-center">
                                        <div className="flex gap-36">
                                            <div>
                                                <p className="text-sm text-gray-500 dark:text-gray-400">No. of employees</p>
                                                <p className="font-medium text-base text-gray-900 dark:text-gray-100">0</p>
                                            </div>
                                            <div>
                                                <p className="text-sm text-gray-500 dark:text-gray-400">Income Tax</p>
                                                <p className="font-medium text-base text-gray-900 dark:text-gray-100">INR 0.00</p>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <button className="px-4 py-2 bg-primary text-white rounded text-xs cursor-pointer hover:bg-primary/90">
                                                Review
                                            </button>
                                        </div>
                                    </div>
                                </div> */}
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>
            <ProcessPayrollModal
                isOpen={processPayrollModalOpen}
                onClose={() => setProcessPayrollModalOpen(false)}
                selectedYear={selectedYear}
                selectedMonth={selectedMonthIndex + 1}
                t={t}
            />

            <BankDetailsModal
                isOpen={bankDetailsModalOpen}
                onClose={() => setBankDetailsModalOpen(false)}
                t={t}
            />

            <BonusOvertimeModal
                isOpen={bonusModalOpen}
                onClose={() => setBonusModalOpen(false)}
                selectedYear={selectedYear}
                selectedMonth={selectedMonthIndex + 1}
                t={t}
            />

            <ReviewAllGuardModal
                isOpen={reviewAllGuardModalOpen}
                onClose={() => setReviewAllGuardModalOpen(false)}
                t={t}
                selectedYear={selectedYear}
                selectedMonth={selectedMonthIndex + 1}
            />

            <BulkLeaveApproveRejectModal
                isOpen={leaveModalOpen}
                onClose={() => setLeaveModalOpen(false)}
                selectedYear={selectedYear}
                selectedMonth={selectedMonthIndex + 1}
                t={t}
            />
        </>
    )
}

export default RunPayroll