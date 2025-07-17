import React, { useMemo, useState } from "react";
import { DataTable } from "@/components/common/tables/DataTable";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { useQuery } from "react-query";
import { bulkMonthlySummary } from "@/actions/payrollAction";
import { handleApiError } from "@/lib/validation";
import Loading2 from '@/components/common/loader2';
import { Badge } from "@/components/ui/badge";
import {
    Calendar,
    Building,
    Phone,
    Mail,
    CheckCircle,
    XCircle,
    X,
    Loader,
    Download
} from "lucide-react";
import moment from "moment";
import { downloadExcel } from '@/lib/excelUtils';
import { toast } from "react-toastify";
import Loading from "@/components/common/loader";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogBackdrop, DialogPanel } from "@headlessui/react";

interface ReviewAllGuardModalProps {
    isOpen: boolean;
    onClose: () => void;
    t: (key: string) => string;
    selectedYear: number;
    selectedMonth: number;
}

const ReviewAllGuardModal: React.FC<ReviewAllGuardModalProps> = ({ isOpen, onClose, t, selectedYear, selectedMonth }) => {
    const [btnLoading, setBtnLoading] = useState(false)
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [guardData, setGuardData] = useState<any[]>([]);


    const { data: paySlipData, isFetching, refetch: fetchBulkMonthlySummary } = useQuery(
        ['monthlySummary', currentPage, limit, selectedYear, selectedMonth],
        async () => {
            const response = await bulkMonthlySummary({
                month: selectedMonth,
                year: selectedYear,
                page: currentPage,
                limit: limit,
            });
            if (response?.status === 2) {
                handleApiError(response);
                return null;
            }
            setGuardData(response?.data || [])
            setTotal(response.meta.total);
            return response?.data;
        },
        {
            enabled: isOpen && !!selectedMonth && !!selectedYear,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    // Calculate summary statistics
    const summaryStats = useMemo(() => {
        if (!paySlipData || paySlipData.length === 0) return null;

        const totalGuards = paySlipData.length;
        const totalSalary = paySlipData.reduce((sum: number, item: any) => sum + (item.payrollSummary?.netSalary || 0), 0);
        const totalPresentDays = paySlipData.reduce((sum: number, item: any) => sum + (item.summary?.totalPresentDays || 0), 0);
        const totalWorkingDays = paySlipData.reduce((sum: number, item: any) => sum + (item.summary?.totalWorkingDays || 0), 0);
        const salaryGivenCount = paySlipData.filter((item: any) => item.isSalaryGiven).length;
        const salaryPendingCount = totalGuards - salaryGivenCount;

        return {
            totalGuards,
            totalSalary,
            salaryGivenCount,
            salaryPendingCount,
            attendanceRate: totalWorkingDays > 0 ? ((totalPresentDays / totalWorkingDays) * 100).toFixed(1) : 0
        };
    }, [paySlipData]);

    const handleDownloadExcel = async () => {
        const startTime = Date.now();
        const MIN_LOADING_TIME = 500; // Minimum 500ms loading time
        try {
            setBtnLoading(true)
            // Prepare data for Excel export with all columns
            const excelData = guardData.map((guard: any, index: number) => ({
                [t('payroll.s_no') || 'S.No']: index + 1,
                [t('payroll.employee_name') || 'Employee Name']: guard.guard?.name || "-",
                [t('payroll.employee_id') || 'Employee ID']: guard.guard?.guardDetails?.guardNumber || "-",
                [t('payroll.email') || 'Email']: guard.guard?.email || "-",
                [t('payroll.phone') || 'Phone']: guard.guard?.mobile || "-",
                [t('payroll.department') || 'Department']: guard.guard?.guardDetails?.guardType?.title || "-",
                [t('payroll.account_number') || 'Account Number']: guard.payrollSetting?.bankDetails?.accountNumber || "N/A",
                [t('payroll.account_holder') || 'Account Holder']: guard.payrollSetting?.bankDetails?.accountHolderName || "N/A",
                [t('payroll.bank_name') || 'Bank Name']: guard.payrollSetting?.bankDetails?.bankName || "N/A",
                [t('payroll.swift_code') || 'SWIFT Code']: guard.payrollSetting?.bankDetails?.swiftCode || "N/A",
                [t('payroll.attendance') || 'Attendance']: `${guard.summary?.totalPresentDays || 0}/${guard.summary?.totalWorkingDays || 0}`,
                [t('payroll.attendance_percentage') || 'Attendance %']: guard.summary?.totalWorkingDays > 0
                    ? `${((guard.summary?.totalPresentDays / guard.summary?.totalWorkingDays) * 100).toFixed(1)}%`
                    : "0%",
                [t('payroll.total_leaves') || 'Total Leaves']: guard.summary?.totalLeaves || 0,
                [t('payroll.paid_leaves') || 'Paid Leaves']: guard.summary?.leaves?.paid || 0,
                [t('payroll.unpaid_leaves') || 'Unpaid Leaves']: guard.summary?.leaves?.unpaid || 0,
                [t('payroll.comp_offs') || 'Comp Offs']: guard.summary?.leaves?.compOffs || 0,
                [t('payroll.floater_leaves') || 'Floater Leaves']: guard.summary?.leaves?.floater || 0,
                [t('payroll.basic_wage') || 'Basic Wage']: `$${(+guard.payrollSetting?.basicWage + +guard.payrollSetting?.grossWage + +guard.payrollSetting?.netWage || 0).toLocaleString()}`,
                [t('payroll.per_day_wage') || 'Per Day Wage']: `$${guard.payrollSummary?.perDayWage?.toLocaleString() || 0}`,
                [t('payroll.present_days_wage') || 'Present Days Wage']: `$${guard.payrollSummary?.presentDaysWage?.toLocaleString() || 0}`,
                [t('payroll.overtime_amount') || 'Overtime Amount']: `$${guard.payrollSummary?.overTimeAmount?.toLocaleString() || 0}`,
                [t('payroll.overtime_hours') || 'Overtime Hours']: (() => {
                    const minutes = guard.summary?.overtimeMinutes || 0;
                    const hrs = Math.floor(minutes / 60);
                    const mins = minutes % 60;
                    return `${hrs > 0 ? `${hrs} hr${hrs > 1 ? "s" : ""} ` : ""}${mins} min${mins !== 1 ? "s" : ""}`;
                })(),
                [t('payroll.bonus') || 'Bonus']: `$${guard.bonus?.toLocaleString() || 0}`,
                [t('payroll.deductions') || 'Deductions']: `$${guard.payrollSummary?.unpaidLeaveCut?.toLocaleString() || 0}`,
                [t('payroll.net_salary') || 'Net Salary']: `$${guard.payrollSummary?.netSalary?.toLocaleString() || 0}`,
                [t('payroll.salary_status') || 'Salary Status']: guard.isSalaryGiven
                    ? (t('payroll.paid') || 'Paid')
                    : (t('payroll.pending') || 'Pending')
            }));

            // Generate filename with current date and month
            const monthName = new Date(selectedYear, selectedMonth - 1).toLocaleString('default', { month: 'long' });
            const filename = `${t('payroll.payroll_report') || 'Payroll_Report'}_${monthName}_${selectedYear}.xlsx`;

            downloadExcel(excelData, filename);
            // Ensure minimum loading time
            const elapsed = Date.now() - startTime;
            if (elapsed < MIN_LOADING_TIME) {
                await new Promise(resolve => setTimeout(resolve, MIN_LOADING_TIME - elapsed));
            }
            toast.success(t('common.download_success') || `Excel file downloaded successfully with ${guardData.length} records`);
        } catch (error) {
            console.error('Download error:', error);
            toast.error(t('common.download_error') || 'Failed to download Excel file');
        } finally {
            setBtnLoading(false)
        }
    };

    const columns: ColumnDef<any>[] = [
        {
            accessorKey: "guard.name",
            header: t('payroll.employee_name'),
            cell: ({ row }) => (
                <div className="flex flex-col gap-1">
                    <span className="font-medium text-secondary dark:text-gray-300">{row.original.guard?.name || "-"}</span>
                    <span className="text-xs text-gray-400">{row.original.guard?.guardDetails?.guardNumber || "-"}</span>
                </div>
            ),
        },
        {
            accessorKey: "guard.email",
            header: t('payroll.contact'),
            cell: ({ row }) => (
                <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-1 text-xs">
                        <Mail className="h-3 w-3" />
                        <span>{row.original.guard?.email || "-"}</span>
                    </div>
                    <div className="flex items-center gap-1 text-xs">
                        <Phone className="h-3 w-3" />
                        <span>{row.original.guard?.mobile || "-"}</span>
                    </div>
                </div>
            ),
        },
        {
            accessorKey: "bankDetails",
            header: t('payroll.bank_details'),
            cell: ({ row }) => {
                const bank = row.original?.payrollSetting?.bankDetails || {};
                return (
                    <div className="flex flex-col gap-1 text-xs text-gray-800 dark:text-gray-300">
                        <span className="flex items-center gap-1"><strong className="text-secondary/80 dark:text-gray-200">{t('payroll.account_number_short')}:</strong> {bank.accountNumber || "N/A"}</span>
                        <span className="flex items-center gap-1"><strong className="text-secondary/80 dark:text-gray-200">{t('payroll.account_holder_short')}:</strong> {bank.accountHolderName || "N/A"}</span>
                        <span className="flex items-center gap-1"><strong className="text-secondary/80 dark:text-gray-200">{t('payroll.bank_name_short')}:</strong> {bank.bankName || "N/A"}</span>
                        <span className="flex items-center gap-1"><strong className="text-secondary/80 dark:text-gray-200">{t('payroll.swift_code_short')}:</strong> {bank.swiftCode || "N/A"}</span>
                    </div>
                );
            },
        },
        {
            accessorKey: "guard.guardDetails.guardType.title",
            header: t('payroll.department'),
            cell: ({ row }) => (
                <Badge variant="lightPrimary" className="text-xs text-secondary/80 dark:text-gray-200">
                    {row.original.guard?.guardDetails?.guardType?.title || "-"}
                </Badge>
            ),
        },
        {
            accessorKey: "summary.totalWorkingDays",
            header: t('payroll.attendance'),
            cell: ({ row }) => (
                <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-1 text-xs">
                        <Calendar className="h-3 w-3" />
                        <span>{row.original.summary?.totalPresentDays || 0}/{row.original.summary?.totalWorkingDays || 0}</span>
                    </div>
                    <span className="text-xs text-gray-400">
                        {row.original.summary?.totalWorkingDays > 0
                            ? `${((row.original.summary?.totalPresentDays / row.original.summary?.totalWorkingDays) * 100).toFixed(1)}%`
                            : "0%"}
                    </span>
                </div>
            ),
        },
        {
            accessorKey: "summary.leaves",
            header: t('payroll.leaves'),
            cell: ({ row }) => {
                const leaves = row.original.summary?.leaves || {};
                const totalLeaves = row.original.summary?.totalLeaves || 0;

                return (
                    <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-1 text-xs">
                            <span className="font-medium">{t('payroll.total')}:</span>
                            <span className="bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded text-xs font-medium">
                                {totalLeaves} {t('payroll.days')}
                            </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1 text-xs">
                            <div className="flex items-center gap-1">
                                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                                <span>{t('payroll.paid')}: {leaves.paid || 0}</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                                <span>{t('payroll.unpaid')}: {leaves.unpaid || 0}</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <div className="w-2 h-2 bg-primary rounded-full"></div>
                                <span>{t('payroll.comp_offs')}: {leaves.compOffs || 0}</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                                <span>{t('payroll.floater_leaves')}: {leaves.floater || 0}</span>
                            </div>
                        </div>
                    </div>
                );
            },
        },
        {
            accessorKey: "payrollSetting.basicWage",
            header: t('payroll.basic_wage'),
            cell: ({ row }) => (
                <div className="flex flex-col gap-1">
                    <span className="font-medium text-secondary/90 dark:text-gray-200">${+row.original.payrollSetting?.basicWage + +row.original.payrollSetting?.grossWage + +row.original.payrollSetting?.netWage || 0}</span>
                    <span className="text-xs text-gray-400">{t('payroll.per_day')}: ${row.original.payrollSummary?.perDayWage?.toLocaleString() || 0}</span>
                </div>
            ),
        },
        {
            accessorKey: "payrollSummary.presentDaysWage",
            header: t('payroll.present_days_wage'),
            cell: ({ row }) => (
                <div className="flex flex-col gap-1">
                    <span className="font-medium text-secondary/90 dark:text-gray-200">${row.original.payrollSummary?.presentDaysWage?.toLocaleString() || 0}</span>
                    <span className="text-xs text-gray-400">
                        {row.original.summary?.totalPresentDays || 0} {t('payroll.days')}
                    </span>
                </div>
            ),
        },
        {
            accessorKey: "payrollSummary.overTimeAmount",
            header: t('payroll.overtime'),
            cell: ({ row }) => (
                <div className="flex flex-col gap-1">
                    <span className="font-medium text-secondary/90 dark:text-gray-200">${row.original.payrollSummary?.overTimeAmount?.toLocaleString() || 0}</span>
                    <span className="text-xs text-gray-400">
                        {(() => {
                            const minutes = row.original.summary?.overtimeMinutes || 0;
                            const hrs = Math.floor(minutes / 60);
                            const mins = minutes % 60;
                            return `${hrs > 0 ? `${hrs} ${t('payroll.hr')}${hrs > 1 ? "s" : ""} ` : ""}${mins} ${t('payroll.min')}${mins !== 1 ? "s" : ""}`;
                        })()}
                    </span>
                </div>
            ),
        },
        {
            accessorKey: "payrollSummary.bonus",
            header: t('payroll.bonus'),
            cell: ({ row }) => (
                <div className="flex flex-col ">
                    <span className="font-medium text-secondary/90 dark:text-gray-200">${row.original?.bonus?.toLocaleString() || 0}</span>
                </div>
            ),
        },
        {
            accessorKey: "payrollSummary.unpaidLeaveCut",
            header: t('payroll.deductions'),
            cell: ({ row }) => (
                <div className="flex flex-col">
                    <span className="font-medium text-red-500">${row.original.payrollSummary?.unpaidLeaveCut?.toLocaleString() || 0}</span>
                    {/* <span className="text-xs text-gray-400">
                        Tax: ${row.original.payrollSummary?.taxAmount?.toLocaleString() || 0}
                    </span> */}
                </div>
            ),
        },
        {
            accessorKey: "payrollSummary.netSalary",
            header: t('payroll.net_salary'),
            cell: ({ row }) => (
                <div className="flex flex-col">
                    <span className="font-semibold text-lg text-secondary/80 dark:text-gray-300">${row.original.payrollSummary?.netSalary?.toLocaleString() || 0}</span>
                    {/* <span className="text-xs text-gray-400">
                        Final: ${row.original.payrollSummary?.finalPay?.toLocaleString() || 0}
                    </span> */}
                </div>
            ),
        },
        {
            accessorKey: "isSalaryGiven",
            header: t('payroll.salary_status'),
            cell: ({ row }) => (
                <div className="flex items-center gap-2">
                    {row.original.isSalaryGiven ? (
                        <Badge variant="lightSuccess">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            {t('payroll.paid')}
                        </Badge>
                    ) : (
                        <Badge variant="lightDanger" className="text-red-500">
                            <XCircle className="h-3 w-3 mr-1" />
                            {t('payroll.pending')}
                        </Badge>
                    )}
                </div>
            ),
        },
    ];

    // Handle page change
    const handlePageChange = (page: number) => {
        setCurrentPage(page)
    }

    // Handle rows per page change
    const handleLimitChange = (newLimit: number) => {
        setLimit(newLimit)
        setCurrentPage(1) // Reset to first page when changing limit
    }
    const handleClose = () => {
        onClose();
    }

    return (
        <Dialog open={isOpen} onClose={() => { }} className="relative z-20 focus:outline-none">
            <DialogBackdrop className="fixed inset-0 bg-black/60" />
            <div className="fixed inset-0 z-10 overflow-y-auto">
                <div className="">
                    <DialogPanel className="w-srceen h-screen shadow-lg bg-white dark:bg-[#050505] backdrop-blur-2xl">
                        <Card className="mb-6 border-0">
                            <CardHeader className="flex-row justify-between items-center space-y-0 flex-wrap gap-4">
                                <CardTitle className="flex items-center gap-2">
                                    <Building className="h-5 w-5" />
                                    {t("payroll.monthly_salary_summury")} - {moment().month(selectedMonth - 1).format("MMMM")}, {selectedYear}
                                </CardTitle>
                                <div className="flex items-center gap-4">
                                    {paySlipData && paySlipData.length > 0 && (
                                        <div className="flex items-center justify-end">
                                            <Button
                                                onClick={handleDownloadExcel}
                                                variant="outline"
                                                disabled={btnLoading}
                                                className="w-12 h-8 p-0 rounded-lg"
                                            >
                                                {btnLoading ? <Loader className="w-4 h-4 animate-spin mr-2" /> : null}
                                                <Download className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    )}
                                    <Button
                                        onClick={handleClose}
                                        variant="outline"
                                        className="w-8 h-8 p-0 rounded-lg"
                                    >
                                        <X className="h-4 w-4" />
                                    </Button>
                                </div>
                            </CardHeader>

                            <div className="mt-4 space-y-4">
                                {/* Summary Statistics Cards */}
                                {/* {summaryStats && !isFetching && (
                        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                            <Card>
                                <CardHeader className="pb-2">
                                    <CardTitle className="text-sm flex items-center gap-2">
                                        <User className="h-4 w-4" />
                                        Total Employees
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="text-2xl font-bold">{summaryStats.totalGuards}</div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="pb-2">
                                    <CardTitle className="text-sm flex items-center gap-2">
                                        <DollarSign className="h-4 w-4" />
                                        Total Salary
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="text-2xl font-bold">${summaryStats.totalSalary.toLocaleString()}</div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="pb-2">
                                    <CardTitle className="text-sm flex items-center gap-2">
                                        <CheckCircle className="h-4 w-4 text-green-600" />
                                        Salary Paid
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="text-2xl font-bold text-green-600">{summaryStats.salaryGivenCount}</div>
                                    <div className="text-xs text-gray-400">of {summaryStats.totalGuards}</div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="pb-2">
                                    <CardTitle className="text-sm flex items-center gap-2">
                                        <AlertCircle className="h-4 w-4 text-orange-600" />
                                        Salary Pending
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="text-2xl font-bold text-orange-600">{summaryStats.salaryPendingCount}</div>
                                    <div className="text-xs text-gray-400">of {summaryStats.totalGuards}</div>
                                </CardContent>
                            </Card>
                        </div>
                    )} */}

                                {/* Data Table */}
                                <div className="p-4 xl:p-6">


                                    {isFetching ? (
                                        <Loading2 />
                                    ) : (
                                        <DataTable
                                            columns={columns}
                                            data={paySlipData || []}
                                            showCheckbox={false}
                                            showPagination={true}
                                            className="[&_>div]:overflow-x-auto"
                                            tableClass="[&_>div]:min-w-[1700px]"
                                            totalCount={total}
                                            currentPage={currentPage}
                                            limit={limit}
                                            totalPages={Math.ceil(total / limit)}
                                            onPageChange={handlePageChange}
                                            handleLimitChange={handleLimitChange}
                                            loadingComponent={<Loading />}
                                            isLoading={isFetching}
                                        />
                                    )}
                                </div>
                            </div>
                        </Card>
                    </DialogPanel>
                </div>
            </div>
        </Dialog>
    );
};

export default ReviewAllGuardModal;
