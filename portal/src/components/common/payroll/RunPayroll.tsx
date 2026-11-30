"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react";
import { AlertTriangle, ArrowLeft, Briefcase, ChevronsUpDownIcon, CircleCheck, List, UserPlus } from "lucide-react";
import moment from "moment";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { UserType } from "@/actions/clientCommon";
import ProcessPayrollModal from "@/modals/ProcessPayrollModal";
import BankDetailsModal from "@/modals/BankDetailsModal";
import { useQuery } from "react-query";
import { dashboardSummuryPayload, monthlyPayrollStatus } from "@/actions/payrollAction";
import BonusOvertimeModal from "@/modals/BonusOvertimeModal";
import ReviewAllGuardModal from "@/modals/ReviewAllGuardModal";
import BulkLeaveApproveRejectModal from "@/modals/BulkLeaveApproveRejectModal";
import PayrollPenaltyListModal from "@/modals/PayrollPenaltyListModal";
import Loading2 from "../loader2";
import { getProfile } from "@/actions/authAction";
import { handleApiError } from "@/lib/validation";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import { formatYear } from "@/utils/numeralUtils";
import { formatAppCurrency } from "@/constants/currency";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import { syncQueryParam } from "@/helpers/workforceUrlHelper";

enum PayrollStatus {
    PENDING = "PENDING",
    PARTIAL = "PARTIAL",
    COMPLETED = "COMPLETED",
    CURRENT = "CURRENT",
    UPCOMING = "UPCOMING",
}

const RunPayroll = ({ t }: { t: (key: string) => string }) => {
    const { navigateTo } = useAppNavigation();
    const router = useRouter();
    const searchParams = useSearchParams();
    const isSiteSupervisorPayroll = searchParams.get("workforce") === "siteSupervisor";
    const assigneeUserType = isSiteSupervisorPayroll ? UserType.SITE_SUPERVISOR : UserType.GUARD;
    const penaltyListFromUrl = searchParams.get("penaltyList") === "1";
    const generateMonthData = (year: number, salaryStatusByMonth: any[], startYear: number, startMonthIndex: number) => {
        const today = moment();
        const months = [];

        for (let i = 0; i < 12; i++) {
            const monthData = salaryStatusByMonth.find((m) => m.month === i + 1); // month is 1-indexed in API
            const hasPeople = Number(monthData?.totalGuards) > 0;
            // Hide months before the company existed, unless people are already on payroll that month.
            if (year === startYear && i < startMonthIndex && !hasPeople) continue;

            const month = moment({ year, month: i, day: 1 });
            let status: PayrollStatus = PayrollStatus.UPCOMING;
            if (month.isBefore(today, "month")) {
                if (!monthData || monthData?.paid === 0 || monthData.totalGuards === 0) {
                    status = PayrollStatus.PENDING;
                } else if (monthData.paid === monthData.totalGuards) {
                    status = PayrollStatus.COMPLETED;
                } else {
                    status = PayrollStatus.PARTIAL;
                }
            } else if (month.isSame(today, "month")) {
                status = PayrollStatus.CURRENT;
            }

            months.push({
                label: month.format("MMM YYYY"),
                start: month.clone().startOf("month").format("MMM DD"),
                end: month.clone().endOf("month").format("MMM DD"),
                days: month.daysInMonth(),
                status,
                statusLabel: t(`payroll_status.${status}`),
                month: month.month(),
            });
        }

        return months;
    };
    const currentYear = moment().year();
    const [selectedYear, setSelectedYear] = useState(currentYear);
    // Index into the filtered `months` list, not a calendar month (0–11).
    // Calendar month 9 is October, but a company that started in October only
    // has Oct–Dec in the list, so using 9 reads past the end and becomes NaN.
    const [selectedMonthIndex, setSelectedMonthIndex] = useState(-1);

    // Company start date must come from the query result. Setting it inside the
    // request handler is lost when that request is shared with an unmounted screen,
    // which leaves the month list empty and disables every action.
    const { data: profileData, isLoading: isProfileLoading } = useQuery(
        useMemo(() => ["adminProfile"], []),
        async () => {
            const response = await getProfile({ isPermission: true });
            if (response?.status === 2) {
                handleApiError(response);
            }
            return response?.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    const profileRecord = profileData?.createdAt || profileData?.startDate ? profileData : profileData?.data;
    const companyStartedAt =
        profileRecord?.startDate || profileRecord?.createdAt || profileRecord?.companyDetails?.createdAt;
    const companyStarted =
        companyStartedAt && moment(companyStartedAt).isValid() ? moment(companyStartedAt) : null;
    const startYear = companyStarted ? companyStarted.year() : currentYear;
    const startMonthIndex = companyStarted ? companyStarted.month() : 0;

    const endYear = currentYear;
    const years = useMemo(() => {
        if (startYear === null) return [];
        return Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i);
    }, [startYear]);

    const { data: salaryStatusByMonth = [], isLoading: isMonthlyStatusLoading } = useQuery(
        ["payroll-monthly-status", selectedYear, assigneeUserType],
        async () => {
            const response = await monthlyPayrollStatus({ year: selectedYear, assigneeUserType });
            return response?.data || [];
        },
        {
            enabled: !!selectedYear,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );
    const months = useMemo(() => {
        const rawStatus = salaryStatusByMonth as { data?: { month: number; paid?: number; totalGuards?: number }[] } | { month: number; paid?: number; totalGuards?: number }[];
        const statusRows = Array.isArray(rawStatus) ? rawStatus : Array.isArray(rawStatus?.data) ? rawStatus.data : [];
        return generateMonthData(selectedYear, statusRows, startYear, startMonthIndex);
    }, [selectedYear, salaryStatusByMonth, startYear, startMonthIndex]);

    const [processPayrollModalOpen, setProcessPayrollModalOpen] = useState(false);
    const [bankDetailsModalOpen, setBankDetailsModalOpen] = useState(false);
    const [bonusModalOpen, setBonusModalOpen] = useState(false);
    const [reviewAllGuardModalOpen, setReviewAllGuardModalOpen] = useState(false);
    const resolvedMonthIndex = useMemo(() => {
        if (!months.length) return -1;
        if (selectedMonthIndex >= 0 && selectedMonthIndex < months.length) {
            return selectedMonthIndex;
        }
        const currentIdx = months.findIndex((m) => m.status === PayrollStatus.CURRENT);
        return currentIdx !== -1 ? currentIdx : months.length - 1;
    }, [months, selectedMonthIndex]);
    const currentMonthData = resolvedMonthIndex >= 0 ? months[resolvedMonthIndex] : undefined;
    const [leaveModalOpen, setLeaveModalOpen] = useState(false);
    const [penaltyModalOpen, setPenaltyModalOpen] = useState(penaltyListFromUrl);

    // Restore penalty list modal after Back from attendance/manual details.
    useEffect(() => {
        setPenaltyModalOpen(penaltyListFromUrl);
    }, [penaltyListFromUrl]);
    // 1–12 for the API. 0 means the month list is not ready yet.
    const currentMonthIndex = currentMonthData ? currentMonthData.month + 1 : 0;
    const prevSelectedMonth = useRef<{ month: number; year: number } | null>(null);

    const handleProcessPayroll = () => {
        setProcessPayrollModalOpen(true);
    };

    const handlReviewAllGuard = () => {
        setReviewAllGuardModalOpen(true);
    };

    const handleBankDetails = () => {
        setBankDetailsModalOpen(true);
    };

    const handleLeaveDetails = () => {
        setLeaveModalOpen(true);
    };

    const handlePenaltyList = () => {
        setPenaltyModalOpen(true);
        syncQueryParam(router, searchParams, "penaltyList", "1");
    };

    const handleClosePenaltyList = () => {
        setPenaltyModalOpen(false);
        const next = new URLSearchParams(searchParams.toString());
        next.delete("penaltyList");
        next.delete("module");
        const qs = next.toString();
        router.replace(qs ? `?${qs}` : "?", { scroll: false });
    };

    // Fetch guard list
    const queryKey = useMemo(
        () => ["payroll-dashboard-summury", currentMonthIndex, selectedYear, assigneeUserType],
        [currentMonthIndex, selectedYear, assigneeUserType]
    );

    const { data: dashboardSummuryData, refetch: fetchDashboardSummury } = useQuery(
        queryKey,
        async () => {
            const params = {
                month: currentMonthIndex,
                year: selectedYear,
                assigneeUserType,
            };
            const response = await dashboardSummuryPayload(params);
            return response?.data || {};
        },
        {
            enabled: !!selectedYear && currentMonthIndex >= 1,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    useEffect(() => {
        if (currentMonthIndex < 1) return;
        fetchDashboardSummury();
    }, [currentMonthIndex, selectedYear]);

    const handleBonusOvertime = () => {
        setBonusModalOpen(true);
    };

    useEffect(() => {
        // Store the previous selected month before months change
        if (months.length && selectedMonthIndex >= 0 && selectedMonthIndex < months.length) {
            prevSelectedMonth.current = {
                month: months[selectedMonthIndex].month,
                year: selectedYear,
            };
        }
    }, [selectedMonthIndex, selectedYear]);

    useEffect(() => {
        if (months.length) {
            let idx = -1;
            // Try to find the previously selected month
            if (prevSelectedMonth.current) {
                idx = months.findIndex(
                    (m) => m.month === prevSelectedMonth.current?.month
                    // If you have year in month object, compare year too
                );
            }
            // If not found, use your default logic
            if (idx === -1) {
                const currentMonthIdx = months.findIndex((m) => m.status === PayrollStatus.CURRENT);
                idx = currentMonthIdx !== -1 ? currentMonthIdx : months.length - 1;
            }
            setSelectedMonthIndex(idx);
        }
    }, [months]);

    return (
        <>
            <Card className="">
                {isProfileLoading || isMonthlyStatusLoading ? (
                    <Loading2 />
                ) : (
                    <CardContent className="dark:bg-card rounded-lg">
                        <div className="space-y-4">
                            <div className="w-full flex items-center justify-end gap-2">
                                <Button
                                    variant="lightPrimary"
                                    size="sm"
                                    onClick={() =>
                                        navigateTo(
                                            isSiteSupervisorPayroll
                                                ? "payroll/list?workforce=siteSupervisor"
                                                : "payroll/list?workforce=employee"
                                        )
                                    }
                                    className="flex items-center gap-2"
                                >
                                    <ArrowLeft className="w-4 h-4" />
                                    {t("general_module.back")}
                                </Button>

                                <Listbox value={selectedYear} onChange={setSelectedYear}>
                                    <div className="relative">
                                        <ListboxButton className="relative w-full cursor-pointer rounded-md bg-transparent py-2 pl-3 pr-10 text-left border border-input focus:outline-none focus-visible:ring-1 focus-visible:ring-input sm:text-sm text-gray-900 dark:text-gray-100">
                                            <span className="block truncate">{formatYear(+selectedYear)}</span>
                                            <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                                                <ChevronsUpDownIcon className="h-4 w-4 text-gray-400 dark:text-gray-500" />
                                            </span>
                                        </ListboxButton>

                                        <ListboxOptions className="absolute z-10 mt-1 max-h-60 theme-scrollbar w-full overflow-auto rounded-md bg-card border border-border py-1 text-sm shadow-md focus:outline-none">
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
                                                            <span className={`text-start ${selected ? "font-medium" : "font-normal"}`}>
                                                                {formatYear(year)}
                                                            </span>
                                                        </>
                                                    )}
                                                </ListboxOption>
                                            ))}
                                        </ListboxOptions>
                                    </div>
                                </Listbox>
                            </div>

                            <div className="flex justify-between gap-2 border dark:border-gray-600 rounded-lg p-2.5 overflow-x-auto theme-scrollbar">
                                {months.map((m, idx) => {
                                    const isSelected = idx === resolvedMonthIndex;
                                    const isDisabled = m.status === PayrollStatus.UPCOMING;

                                    return (
                                        <div
                                            key={idx}
                                            onClick={() => !isDisabled && setSelectedMonthIndex(idx)}
                                            className={`border dark:border-gray-600 rounded-lg ${isDisabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"
                                                } 
                                                ${isSelected
                                                    ? "bg-primary/10"
                                                    : "bg-white dark:bg-card text-gray-700 dark:text-gray-200"
                                                }`}
                                        >
                                            <button
                                                className="px-4 py-2 text-sm text-center whitespace-nowrap transition-all duration-200"
                                                disabled={isDisabled}
                                            >
                                                <div>{m.label}</div>
                                                <div className="text-xs">
                                                    {m.start} - {m.end}
                                                </div>
                                            </button>

                                            <div
                                                className={`py-1 flex items-center justify-center w-full border-t dark:border-gray-600 pt-1 rounded-b-md
                                                    ${isSelected
                                                        ? "bg-primary text-white"
                                                        : m.status === PayrollStatus.COMPLETED
                                                            ? "bg-[#8dca50] text-white"
                                                            : m.status === PayrollStatus.PARTIAL
                                                                ? "bg-yellow-200 text-black"
                                                                : "bg-gray-100 dark:bg-background/80 text-gray-700 dark:text-gray-200"
                                                    }`}
                                            >
                                                <div className="flex gap-0.5 text-xs">
                                                    {(m.status === PayrollStatus.COMPLETED ||
                                                        m.status === PayrollStatus.CURRENT) && <CircleCheck className="h-4 w-4" />}
                                                    {m.statusLabel}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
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
                                        <p className="text-sm text-black dark:text-white">KWD {employeeList?.totalPayrollCost}</p>
                                        <p className="text-xs text-black dark:text-gray-300">
                                            {pastEmployeeList?.monthName}:{" "}
                                            <span className="text-primary"> KWD {pastEmployeeList?.totalPayrollCost}</span>
                                        </p>
                                    </div>
                                    <span className="text-gray-500 dark:text-gray-400">=</span>
                                    <div className="flex flex-col">
                                        <p className="text-xs text-gray-500 dark:text-gray-400">Employee Deposit</p>
                                        <p className="text-sm text-black dark:text-white">KWD {employeeList?.totalSalary}</p>
                                        <p className="text-xs text-black dark:text-gray-300">
                                            {pastEmployeeList?.monthName}:{" "}
                                            <span className="text-primary"> KWD {pastEmployeeList?.totalSalary}</span>
                                        </p>
                                    </div>
                                    <span className="text-gray-500 dark:text-gray-400">+</span>
                                    <div className="flex flex-col">
                                        <p className="text-xs text-gray-500 dark:text-gray-400">Total Deduction</p>
                                        <p className="text-sm text-black dark:text-white">KWD {employeeList?.totalDeductions}</p>
                                        <p className="text-xs text-black dark:text-gray-300">
                                            {pastEmployeeList?.monthName}:{" "}
                                            <span className="text-primary"> KWD {pastEmployeeList?.totalDeductions}</span>
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div> */}

                            <div className="">
                                <div className="border dark:border-gray-600 p-4 w-full rounded-md">
                                    <div className="flex border-b dark:border-gray-600 pb-4">
                                        <p className="text-sm text-gray-900 dark:text-gray-100">{t("payroll.run_payroll")}</p>
                                    </div>
                                    <>
                                        <div className="flex flex-col gap-4 text-sm flex-grow mt-6">
                                            <div className="flex justify-end gap-2 mt-2">
                                                <TooltipProvider>
                                                    <Tooltip>
                                                        <TooltipTrigger asChild>
                                                            <span>
                                                                <Button
                                                                    size="sm"
                                                                    onClick={handleProcessPayroll}
                                                                    disabled={
                                                                        !currentMonthData ||
                                                                        [PayrollStatus.CURRENT, PayrollStatus.UPCOMING].includes(
                                                                            currentMonthData.status
                                                                        )
                                                                    }
                                                                >
                                                                    {t("payroll.process_payroll")}
                                                                </Button>
                                                            </span>
                                                        </TooltipTrigger>

                                                        {(currentMonthData?.status === PayrollStatus.CURRENT ||
                                                            currentMonthData?.status === PayrollStatus.UPCOMING) && (
                                                                <TooltipContent>
                                                                    <p>{t("payroll.current_month_disabled_tooltip")}</p>
                                                                </TooltipContent>
                                                            )}
                                                    </Tooltip>
                                                </TooltipProvider>
                                                <Button
                                                    size={"sm"}
                                                    disabled={!currentMonthData || currentMonthData.status === PayrollStatus.UPCOMING}
                                                    onClick={handlReviewAllGuard}
                                                >
                                                    {isSiteSupervisorPayroll
                                                        ? t("payroll.review_all_site_supervisors")
                                                        : t("payroll.review_all_employees")}
                                                </Button>
                                                {/* <Button size={'sm'}>
                                                Lock Payroll
                                            </Button> */}
                                            </div>
                                            <TooltipProvider>
                                                <div className="grid xl:grid-cols-4 lg:grid-cols-2 md:grid-cols-2 grid-cols-1 gap-2.5">
                                                    {[
                                                        {
                                                            icon: <List className="w-4 h-4 text-teal-600" />,
                                                            bg: "bg-teal-100 dark:bg-teal-900/70",
                                                            title: t("payroll.leaves_summary"),
                                                            onClick: handleLeaveDetails,
                                                            disabled:
                                                                !currentMonthData ||
                                                                currentMonthData.status === PayrollStatus.UPCOMING,
                                                        },
                                                        {
                                                            icon: <UserPlus className="w-4 h-4 text-pink-700" />,
                                                            bg: "bg-pink-200 dark:bg-pink-900/50",
                                                            title: t("payroll.bank_details"),
                                                            onClick: handleBankDetails,
                                                            disabled:
                                                                !currentMonthData ||
                                                                currentMonthData.status === PayrollStatus.UPCOMING,
                                                        },
                                                        {
                                                            icon: <Briefcase className="w-4 h-4 text-indigo-600" />,
                                                            bg: "bg-indigo-200 dark:bg-indigo-900/50",
                                                            title: t("payroll.bonus_overtime"),
                                                            onClick: handleBonusOvertime,
                                                            disabled:
                                                                !currentMonthData ||
                                                                [PayrollStatus.CURRENT, PayrollStatus.UPCOMING].includes(
                                                                    currentMonthData.status
                                                                ),
                                                        },
                                                        {
                                                            icon: <AlertTriangle className="w-4 h-4 text-amber-600" />,
                                                            bg: "bg-amber-100 dark:bg-amber-900/50",
                                                            title: t("payroll.penalty_list"),
                                                            onClick: handlePenaltyList,
                                                            disabled:
                                                                !currentMonthData ||
                                                                currentMonthData.status === PayrollStatus.UPCOMING,
                                                        },
                                                    ].map((item: any, index) => {
                                                        const card = (
                                                            <div
                                                                className={`border dark:border-gray-600 rounded-lg py-3 px-4 flex gap-4 items-center bg-white dark:bg-card
                                                                ${item.disabled
                                                                        ? "cursor-not-allowed opacity-50"
                                                                        : "cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/50"
                                                                    }`}
                                                                onClick={() => !item.disabled && item.onClick?.()}
                                                            >
                                                                <div className={`${item.bg} p-2 rounded-full`}>{item.icon}</div>
                                                                <div className="flex flex-col">
                                                                    <p className="font-medium text-gray-900 dark:text-gray-100">
                                                                        {item.title}
                                                                    </p>
                                                                    {(currentMonthData?.status === PayrollStatus.COMPLETED ||
                                                                        currentMonthData?.status === PayrollStatus.UPCOMING) && (
                                                                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                                                                {t("payroll.no_action_taken")}
                                                                            </p>
                                                                        )}
                                                                </div>
                                                            </div>
                                                        );

                                                        return (
                                                            <div key={index}>
                                                                {item.disabled ? (
                                                                    <Tooltip>
                                                                        <TooltipTrigger asChild>
                                                                            <div>{card}</div>
                                                                        </TooltipTrigger>
                                                                        <TooltipContent>
                                                                            <p>{t("payroll.disabled_tooltip_message")}</p>
                                                                        </TooltipContent>
                                                                    </Tooltip>
                                                                ) : (
                                                                    card
                                                                )}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </TooltipProvider>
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
                                <div className="p-6 rounded-md border dark:border-gray-600 pt-2 pb-2">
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
                                        <h3 className="text-base font-medium mb-2 text-gray-900 dark:text-gray-100">
                                            {isSiteSupervisorPayroll
                                                ? t("payroll.site_supervisors_payables")
                                                : t("payroll.guards_payables")}
                                        </h3>
                                        <div className="grid grid-cols-5 gap-4 items-center">
                                            <div>
                                                <p className="text-sm text-gray-500 dark:text-gray-400">
                                                    {isSiteSupervisorPayroll
                                                        ? t("payroll.total_site_supervisor")
                                                        : t("payroll.total_guard")}
                                                </p>
                                                <p className="font-medium text-base text-gray-900 dark:text-gray-100">
                                                    {dashboardSummuryData?.totalGuards || 0}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-sm text-gray-500 dark:text-gray-400">
                                                    {isSiteSupervisorPayroll
                                                        ? t("payroll.site_supervisor_to_be_paid")
                                                        : t("payroll.guard_to_be_paid")}
                                                </p>
                                                <p className="font-medium text-base text-gray-900 dark:text-gray-100">
                                                    {dashboardSummuryData?.guardToBePaid || 0}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-sm text-gray-500 dark:text-gray-400">
                                                    {t("payroll.bank_transfer")}
                                                </p>
                                                <p className="font-medium text-base text-gray-900 dark:text-gray-100">
                                                    {formatAppCurrency(dashboardSummuryData?.totalBankTransfer || 0)}
                                                </p>
                                            </div>
                                            {/* <div>
                                            <p className="text-sm text-gray-500 dark:text-gray-400">Cheques</p>
                                            <p className="font-medium text-base text-gray-900 dark:text-gray-100">KWD 0.00</p>
                                        </div>
                                        <div>
                                            <p className="text-sm text-gray-500 dark:text-gray-400">Cash</p>
                                            <p className="font-medium text-base text-gray-900 dark:text-gray-100">KWD 0.00</p>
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
                                                <p className="font-medium text-base text-gray-900 dark:text-gray-100">KWD 0.00</p>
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
                )}
            </Card>
            <ProcessPayrollModal
                isOpen={processPayrollModalOpen}
                onClose={() => setProcessPayrollModalOpen(false)}
                selectedYear={selectedYear}
                selectedMonth={currentMonthIndex}
                assigneeUserType={assigneeUserType}
                t={t}
            />

            <BankDetailsModal
                isOpen={bankDetailsModalOpen}
                onClose={() => setBankDetailsModalOpen(false)}
                selectedYear={selectedYear}
                selectedMonth={currentMonthIndex}
                assigneeUserType={assigneeUserType}
                t={t}
            />

            <BonusOvertimeModal
                isOpen={bonusModalOpen}
                onClose={() => setBonusModalOpen(false)}
                selectedYear={selectedYear}
                selectedMonth={currentMonthIndex}
                assigneeUserType={assigneeUserType}
                t={t}
            />

            <ReviewAllGuardModal
                isOpen={reviewAllGuardModalOpen}
                onClose={() => setReviewAllGuardModalOpen(false)}
                t={t}
                selectedYear={selectedYear}
                selectedMonth={currentMonthIndex}
                assigneeUserType={assigneeUserType}
            />

            <BulkLeaveApproveRejectModal
                isOpen={leaveModalOpen}
                onClose={() => setLeaveModalOpen(false)}
                selectedYear={selectedYear}
                selectedMonth={currentMonthIndex}
                assigneeUserType={assigneeUserType}
                t={t}
            />

            <PayrollPenaltyListModal
                isOpen={penaltyModalOpen}
                onClose={handleClosePenaltyList}
                selectedYear={selectedYear}
                selectedMonth={currentMonthIndex}
                workforce={isSiteSupervisorPayroll ? "siteSupervisor" : "employee"}
                t={t}
            />
        </>
    );
};

export default RunPayroll;
