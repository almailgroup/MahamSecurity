import React, { useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogClose } from "@/components/ui/dialog";
import { DataTable } from "@/components/common/tables/DataTable";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { useQuery } from "react-query";
import { bulkMonthlySummary } from "@/actions/payrollAction";
import { handleApiError } from "@/lib/validation";
import { Loader, Loader2 } from "lucide-react";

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
            enabled: !!selectedMonth && !!selectedYear,
            refetchOnWindowFocus: false,
        }
    );
    console.log("paySlipData::::::::::", isFetching,paySlipData);

    useEffect(() => {
        fetchBulkMonthlySummary();
    }, [isOpen]);

    // Define columns for the DataTable
    const columns: ColumnDef<any>[] = [
        {
            accessorKey: "guard.guardDetails.guardNumber",
            header: t("guard_module.guard_number"),
            cell: ({ row }) => row.original.guard?.guardDetails?.guardNumber || "-",
        },
        {
            accessorKey: "guard.name",
            header: t("guard_module.guard_name"),
            cell: ({ row }) => row.original.guard?.name || "-",
        },
        {
            accessorKey: "guard.email",
            header: t("common.email"),
            cell: ({ row }) => row.original.guard?.email || "-",
        },
        {
            accessorKey: "guard.mobile",
            header: t("common.mobile"),
            cell: ({ row }) => row.original.guard?.mobile || "-",
        },
        {
            accessorKey: "guard.guardDetails.guardType.title",
            header: t("guard_type_module.guard_type"),
            cell: ({ row }) => row.original.guard?.guardDetails?.guardType?.title || "-",
        },
        {
            accessorKey: "summary.totalWorkingDays",
            header: t("attendance.total_working_days"),
            cell: ({ row }) => row.original.summary?.totalWorkingDays ?? "-",
        },
        {
            accessorKey: "summary.totalPresentDays",
            header: t("attendance.total_present_days"),
            cell: ({ row }) => row.original.summary?.totalPresentDays ?? "-",
        },
        {
            accessorKey: "summary.leaves.paid",
            header: t("leave.paid"),
            cell: ({ row }) => row.original.summary?.leaves?.paid ?? "-",
        },
        {
            accessorKey: "summary.leaves.unpaid",
            header: t("leave.unpaid"),
            cell: ({ row }) => row.original.summary?.leaves?.unpaid ?? "-",
        },
        {
            accessorKey: "summary.leaves.compOffs",
            header: t("leave.comp_offs"),
            cell: ({ row }) => row.original.summary?.leaves?.compOffs ?? "-",
        },
        {
            accessorKey: "summary.leaves.floater",
            header: t("leave.floater"),
            cell: ({ row }) => row.original.summary?.leaves?.floater ?? "-",
        },
        {
            accessorKey: "summary.totalHolidays",
            header: t("attendance.total_holidays"),
            cell: ({ row }) => row.original.summary?.totalHolidays ?? "-",
        },
        {
            accessorKey: "summary.overtimeMinutes",
            header: t("attendance.overtime_minutes"),
            cell: ({ row }) => row.original.summary?.overtimeMinutes ?? "-",
        },
        {
            accessorKey: "payrollSummary.totalWage",
            header: t("payroll.total_wage"),
            cell: ({ row }) => row.original.payrollSummary?.totalWage ?? "-",
        },
        {
            accessorKey: "payrollSummary.finalPay",
            header: t("payroll.final_pay"),
            cell: ({ row }) => row.original.payrollSummary?.finalPay ?? "-",
        },
        {
            accessorKey: "payrollSummary.netSalary",
            header: t("payroll.net_salary"),
            cell: ({ row }) => row.original.payrollSummary?.netSalary ?? "-",
        },
        {
            accessorKey: "salaryStatus",
            header: t("payroll.salary_status"),
            cell: ({ row }) => (row.original.isSalaryGiven ? t("payroll.given") : t("payroll.not_given")),
        },
    ];

    return (
        <>
            {!isFetching ? <Loader2 />
                : <Dialog open={isOpen} onOpenChange={onClose}>
                    <DialogContent className="max-w-[99vw] w-[99vw] max-h-[98vh]">
                        <DialogHeader>
                            <DialogTitle>
                                {t("payroll.review_all_guards")}: {t("payroll.month")}: {selectedMonth}, {t("payroll.year")}: {selectedYear}
                            </DialogTitle>
                            <DialogClose asChild>
                                <Button variant="outline" size="sm" className="absolute right-4 top-4" onClick={onClose}>
                                    {t("common.close")}
                                </Button>
                            </DialogClose>
                        </DialogHeader>
                        <div className="mt-4 overflow-y-auto" style={{ maxHeight: '85vh' }}>
                            <DataTable
                                columns={columns}
                                data={paySlipData || []}
                                showCheckbox={false}
                                showPagination={true}
                                className=""
                                tableClass=""
                            />
                        </div>
                    </DialogContent>
                </Dialog>}

        </>
    );
};

export default ReviewAllGuardModal;
