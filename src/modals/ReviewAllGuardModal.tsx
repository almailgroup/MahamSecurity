import React, { useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogClose } from "@/components/ui/dialog";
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
    X
} from "lucide-react";
import moment from "moment";

interface ReviewAllGuardModalProps {
    isOpen: boolean;
    onClose: () => void;
    t: (key: string) => string;
    selectedYear: number;
    selectedMonth: number;
}

const ReviewAllGuardModal: React.FC<ReviewAllGuardModalProps> = ({ isOpen, onClose, t, selectedYear, selectedMonth }) => {

    const { data: paySlipData, isFetching, refetch: fetchBulkMonthlySummary } = useQuery(
        ['monthlySummary', selectedYear, selectedMonth],
        async () => {
            const response = await bulkMonthlySummary({
                month: selectedMonth,
                year: selectedYear,
            });
            if (response?.status === 2) {
                handleApiError(response);
                return null;
            }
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

    // Define columns for the DataTable
    const columns: ColumnDef<any>[] = [
        {
            accessorKey: "guard.name",
            header: "Employee Name",
            cell: ({ row }) => (
                <div className="flex flex-col">
                    <span className="font-medium">{row.original.guard?.name || "-"}</span>
                    <span className="text-xs text-gray-500">{row.original.guard?.guardDetails?.guardNumber || "-"}</span>
                </div>
            ),
        },
        {
            accessorKey: "guard.email",
            header: "Contact",
            cell: ({ row }) => (
                <div className="flex flex-col">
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
            header: "Bank Details",
            cell: ({ row }) => {
                const bank = row.original?.payrollSetting?.bankDetails || {};
                console.log(row.original);

                return (
                    <div className="flex flex-col text-xs text-gray-800 dark:text-gray-200">
                        <span><strong>Acc:</strong> {bank.accountNumber || "N/A"}</span>
                        <span><strong>Name:</strong> {bank.accountHolderName || "N/A"}</span>
                        <span><strong>Bank:</strong> {bank.bankName || "N/A"}</span>
                        <span><strong>SWIFT:</strong> {bank.swiftCode || "N/A"}</span>
                    </div>
                );
            },
        },
        {
            accessorKey: "guard.guardDetails.guardType.title",
            header: "Department",
            cell: ({ row }) => (
                <Badge variant="lightSecondary" className="text-xs">
                    {row.original.guard?.guardDetails?.guardType?.title || "-"}
                </Badge>
            ),
        },
        {
            accessorKey: "summary.totalWorkingDays",
            header: "Attendance",
            cell: ({ row }) => (
                <div className="flex flex-col">
                    <div className="flex items-center gap-1 text-xs">
                        <Calendar className="h-3 w-3" />
                        <span>{row.original.summary?.totalPresentDays || 0}/{row.original.summary?.totalWorkingDays || 0}</span>
                    </div>
                    <span className="text-xs text-gray-500">
                        {row.original.summary?.totalWorkingDays > 0
                            ? `${((row.original.summary?.totalPresentDays / row.original.summary?.totalWorkingDays) * 100).toFixed(1)}%`
                            : "0%"
                        }
                    </span>
                </div>
            ),
        },
        {
            accessorKey: "summary.leaves",
            header: "Leaves",
            cell: ({ row }) => {
                const leaves = row.original.summary?.leaves || {};
                const totalLeaves = row.original.summary?.totalLeaves || 0;

                return (
                    <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-1 text-xs">
                            <span className="font-medium">Total:</span>
                            <span className="bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded text-xs font-medium">
                                {totalLeaves} days
                            </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1 text-xs">
                            <div className="flex items-center gap-1">
                                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                                <span>Paid: {leaves.paid || 0}</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                                <span>Unpaid: {leaves.unpaid || 0}</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                                <span>Comp: {leaves.compOffs || 0}</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                                <span>Float: {leaves.floater || 0}</span>
                            </div>
                        </div>
                    </div>
                );
            },
        },
        {
            accessorKey: "payrollSetting.basicWage",
            header: "Basic Wage",
            cell: ({ row }) => (
                <div className="flex flex-col">
                    <span className="font-medium">${+row.original.payrollSetting?.basicWage + +row.original.payrollSetting?.grossWage + +row.original.payrollSetting?.netWage || 0}</span>
                    <span className="text-xs text-gray-500">Per Day: ${row.original.payrollSummary?.perDayWage?.toLocaleString() || 0}</span>
                </div>
            ),
        },
        {
            accessorKey: "payrollSummary.presentDaysWage",
            header: "Present Days Wage",
            cell: ({ row }) => (
                <div className="flex flex-col">
                    <span className="font-medium">${row.original.payrollSummary?.presentDaysWage?.toLocaleString() || 0}</span>
                    <span className="text-xs text-gray-500">
                        {row.original.summary?.totalPresentDays || 0} days
                    </span>
                </div>
            ),
        },
        {
            accessorKey: "payrollSummary.overTimeAmount",
            header: "Overtime",
            cell: ({ row }) => (
                <div className="flex flex-col">
                    <span className="font-medium">${row.original.payrollSummary?.overTimeAmount?.toLocaleString() || 0}</span>
                    <span className="text-xs text-gray-500">
                        {(() => {
                            const minutes = row.original.summary?.overtimeMinutes || 0;
                            const hrs = Math.floor(minutes / 60);
                            const mins = minutes % 60;
                            return `${hrs > 0 ? `${hrs} hr${hrs > 1 ? "s" : ""} ` : ""}${mins} min${mins !== 1 ? "s" : ""}`;
                        })()}
                    </span>

                </div>
            ),
        },
        {
            accessorKey: "payrollSummary.bonus",
            header: "Bonus",
            cell: ({ row }) => (
                <div className="flex flex-col">
                    <span className="font-medium">${row.original?.bonus?.toLocaleString() || 0}</span>

                </div>
            ),
        },
        {
            accessorKey: "payrollSummary.unpaidLeaveCut",
            header: "Deductions",
            cell: ({ row }) => (
                <div className="flex flex-col">
                    <span className="font-medium text-red-600">${row.original.payrollSummary?.unpaidLeaveCut?.toLocaleString() || 0}</span>
                    {/* <span className="text-xs text-gray-500">
                        Tax: ${row.original.payrollSummary?.taxAmount?.toLocaleString() || 0}
                    </span> */}
                </div>
            ),
        },
        {
            accessorKey: "payrollSummary.netSalary",
            header: "Net Salary",
            cell: ({ row }) => (
                <div className="flex flex-col">
                    <span className="font-bold text-lg">${row.original.payrollSummary?.netSalary?.toLocaleString() || 0}</span>
                    {/* <span className="text-xs text-gray-500">
                        Final: ${row.original.payrollSummary?.finalPay?.toLocaleString() || 0}
                    </span> */}
                </div>
            ),
        },
        {
            accessorKey: "isSalaryGiven",
            header: "Salary Status",
            cell: ({ row }) => (
                <div className="flex items-center gap-2">
                    {row.original.isSalaryGiven ? (
                        <Badge variant="lightSuccess">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Paid
                        </Badge>
                    ) : (
                        <Badge variant="lightDanger">
                            <XCircle className="h-3 w-3 mr-1" />
                            Pending
                        </Badge>
                    )}
                </div>
            ),
        },
    ];

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-[99vw] w-[99vw] max-h-[98vh]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Building className="h-5 w-5" />
                        Monthly Salary Summary - {moment().month(selectedMonth).format("MMMM")}, {selectedYear}
                    </DialogTitle>
                    <DialogClose asChild>
                        <Button
                            onClick={onClose}
                            variant="outline"
                            className="absolute right-4 top-4 w-8 h-8 p-0 rounded-lg"
                        >
                            <X className="h-4 w-4" />
                        </Button>
                    </DialogClose>
                </DialogHeader>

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
                                    <div className="text-xs text-gray-500">of {summaryStats.totalGuards}</div>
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
                                    <div className="text-xs text-gray-500">of {summaryStats.totalGuards}</div>
                                </CardContent>
                            </Card>
                        </div>
                    )} */}

                    {/* Data Table */}
                    <div className="overflow-y-auto" style={{ maxHeight: '100vh' }}>
                        {isFetching ? (
                            <Loading2 />
                        ) : (
                            <DataTable
                                columns={columns}
                                data={paySlipData || []}
                                showCheckbox={false}
                                showPagination={true}
                                className=""
                                tableClass=""
                            />
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default ReviewAllGuardModal;
