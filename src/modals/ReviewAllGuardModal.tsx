import React, { useState } from "react";
import { DataTable } from "@/components/common/tables/DataTable";
import {
   DATA_TABLE_TRUNCATABLE_CLASS,
   TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { cn } from "@/lib/utils";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { bulkMonthlySummary, updateSalary } from "@/actions/payrollAction";
import { handleApiError } from "@/lib/validation";
import Loading2 from "@/components/common/loader2";
import { Badge } from "@/components/ui/badge";
import { Calendar, Building, Phone, Mail, CheckCircle, XCircle, X, Loader, Download } from "lucide-react";
import moment from "moment";
import { downloadExcel } from "@/lib/excelUtils";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import Loading from "@/components/common/loader";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { formatYear } from "@/utils/numeralUtils";
import { formatAppCurrency } from "@/constants/currency";
import { showPayrollFailureAlert } from "@/utils/payrollFailureList";

interface ReviewAllGuardModalProps {
   isOpen: boolean;
   onClose: () => void;
   t: (key: string) => string;
   selectedYear: number;
   selectedMonth: number;
   assigneeUserType?: number;
}

const ReviewAllGuardModal: React.FC<ReviewAllGuardModalProps> = ({
   isOpen,
   onClose,
   t,
   selectedYear,
   selectedMonth,
   assigneeUserType,
}) => {
   const [btnLoading, setBtnLoading] = useState(false);
   const [updatwSalarybtnLoading, setUpdatwSalaryBtnLoading] = useState(false);
   const [currentPage, setCurrentPage] = useState(1);
   const [limit, setLimit] = useState(10);
   const [total, setTotal] = useState(0);
   const [guardData, setGuardData] = useState<any[]>([]);
   const [salaryUpdateAt, setSalaryUpdateAt] = useState("");
   const queryClient = useQueryClient();

   const {
      data: paySlipData,
      isLoading: isListLoading,
      refetch: fetchBulkMonthlySummary,
   } = useQuery(
      ["monthlySummary", currentPage, limit, selectedYear, selectedMonth, assigneeUserType],
      async () => {
         const response = await bulkMonthlySummary({
            month: selectedMonth,
            year: selectedYear,
            page: currentPage,
            limit: limit,
            assigneeUserType,
         });
         if (response?.status === 2) {
            handleApiError(response);
            return null;
         }
         setSalaryUpdateAt(response?.data?.[0]?.company?.companyDetails?.salaryUpdateAt);
         setGuardData(response?.data || []);
         setTotal(response.meta.total);
         return response?.data;
      },
      {
         enabled: isOpen && !!selectedMonth && !!selectedYear,
         refetchOnWindowFocus: false,
         keepPreviousData: true,
      }
   );

   const { mutateAsync: updateBonusOvertimeApi } = useMutation(
      async (data: any) => {
         return await updateSalary(data);
      },
      {
         onSuccess: (data) => {
            console.log(data);
            const errorStatus = data?.status;
            if (errorStatus == 2) {
               handleApiError(data?.error);
            } else {
               const rows = Array.isArray(data?.data) ? data.data : [];
               const missingWage = rows.filter((row: { code?: string }) => row.code === "NET_WAGE_NOT_SET");
               if (missingWage.length) {
                  showPayrollFailureAlert({
                     title: t("payroll.update_salary_before_payroll"),
                     rows: missingWage,
                     labels: {
                        many: t("payroll.could_not_release_many"),
                        one: t("payroll.could_not_release_one"),
                        wageMany: t("payroll.net_wage_missing_many"),
                        wageOne: t("payroll.net_wage_missing_one"),
                        viewList: t("payroll.view_employees"),
                        hideList: t("payroll.hide_employees"),
                     },
                     confirmButtonText: "Okay",
                  });
               } else {
                  toast.success(data?.message);
               }
               queryClient.invalidateQueries(["monthlySummary"]);
            }
            setUpdatwSalaryBtnLoading(false);
         },
         onError: (error) => {
            console.log(error);

            setUpdatwSalaryBtnLoading(false);
            toast.error("Failed to update bonus and overtime");
         },
      }
   );

   const handleDownloadExcel = async () => {
      const startTime = Date.now();
      const MIN_LOADING_TIME = 500; // Minimum 500ms loading time
      try {
         setBtnLoading(true);
         // Prepare data for Excel export with all columns
         const excelData = guardData.map((guard: any, index: number) => ({
            [t("payroll.s_no") || "S.No"]: index + 1,
            [t("payroll.employee_name") || "Employee Name"]: guard.guard?.name || "-",
            [t("payroll.employee_id") || "Employee ID"]: guard.guard?.guardDetails?.guardNumber || "-",
            [t("payroll.email") || "Email"]: guard.guard?.email || "-",
            [t("payroll.phone") || "Phone"]: guard.guard?.mobile || "-",
            [t("payroll.department") || "Department"]: guard.guard?.guardDetails?.guardType?.title || "-",
            [t("payroll.account_number") || "Account Number"]:
               guard.payrollSetting?.bankDetails?.accountNumber || "N/A",
            [t("payroll.account_holder") || "Account Holder"]:
               guard.payrollSetting?.bankDetails?.accountHolderName || "N/A",
            [t("payroll.bank_name") || "Bank Name"]: guard.payrollSetting?.bankDetails?.bankName || "N/A",
            [t("payroll.swift_code") || "SWIFT Code"]: guard.payrollSetting?.bankDetails?.swiftCode || "N/A",
            [t("payroll.attendance") || "Attendance"]:
               `${guard.summary?.totalPresentDays || 0}/${guard.summary?.totalWorkingDays || 0}`,
            [t("payroll.attendance_percentage") || "Attendance %"]:
               guard.summary?.totalWorkingDays > 0
                  ? `${((guard.summary?.totalPresentDays / guard.summary?.totalWorkingDays) * 100).toFixed(1)}%`
                  : "0%",
            [t("payroll.total_leaves") || "Total Leaves"]: guard.summary?.totalLeaves || 0,
            [t("payroll.paid_leaves") || "Paid Leaves"]: guard.summary?.leaves?.paid || 0,
            [t("payroll.unpaid_leaves") || "Unpaid Leaves"]: guard.summary?.leaves?.unpaid || 0,
            [t("payroll.basic_wage") || "Basic Wage"]:
               formatAppCurrency(+guard.payrollSetting?.netWage || 0),
            [t("payroll.per_day_wage") || "Per Day Wage"]:
               formatAppCurrency(guard.payrollSummary?.perDayWage || 0),
            [t("payroll.present_days_wage") || "Present Days Wage"]:
               formatAppCurrency(guard.payrollSummary?.presentDaysWage || 0),
            [t("payroll.bonus") || "Bonus"]: formatAppCurrency(guard.bonus || 0),
            [t("payroll.leave_deductions") || "Leave Deductions"]: formatAppCurrency(guard.payrollSummary?.leaveDeductions || 0),
            [t("payroll.absent_deductions") || "Absent Deductions"]: formatAppCurrency(guard.payrollSummary?.absentDeductions || 0),
            [t("payroll.penalty_deductions") || "Penalty Deductions"]: formatAppCurrency(guard.payrollSummary?.penaltyDeductions || 0),
            [t("payroll.net_salary") || "Net Salary"]: formatAppCurrency(guard.payrollSummary?.netSalary || 0),
            [t("payroll.salary_status") || "Salary Status"]: guard.isSalaryGiven
               ? t("payroll.paid") || "Paid"
               : t("payroll.pending") || "Pending",
         }));

         // Generate filename with current date and month
         const monthName = new Date(selectedYear, selectedMonth - 1).toLocaleString("default", { month: "long" });
         const filename = `${t("payroll.payroll_report") || "Payroll_Report"}_${monthName}_${selectedYear}.xlsx`;

         downloadExcel(excelData, filename);
         // Ensure minimum loading time
         const elapsed = Date.now() - startTime;
         if (elapsed < MIN_LOADING_TIME) {
            await new Promise((resolve) => setTimeout(resolve, MIN_LOADING_TIME - elapsed));
         }
         toast.success(
            t("common.download_success") || `Excel file downloaded successfully with ${guardData.length} records`
         );
      } catch (error) {
         console.error("Download error:", error);
         toast.error(t("common.download_error") || "Failed to download Excel file");
      } finally {
         setBtnLoading(false);
      }
   };

   const columns: ColumnDef<any>[] = [
      {
         accessorKey: "guard.name",
         header: t("payroll.employee_name"),
         cell: ({ row }) => (
            <div className="flex flex-col gap-1">
               <TableTruncatedCell
                  value={row.original.guard?.name}
                  className="font-medium text-secondary dark:text-gray-300"
               />
               <span className="text-xs text-gray-400">{row.original.guard?.guardDetails?.guardNumber || "-"}</span>
            </div>
         ),
      },
      {
         accessorKey: "guard.email",
         header: t("payroll.contact"),
         cell: ({ row }) => {
            const email = String(row.original.guard?.email ?? "").trim();
            const mobile = String(row.original.guard?.mobile ?? "").trim();
            const hasEmail = email.length > 0 && email !== "-";
            const hasMobile = mobile.length > 0 && mobile !== "-";
            if (!hasEmail && !hasMobile) return <span className="text-xs text-gray-400">-</span>;
            return (
               <div className="flex flex-col gap-1">
                  {hasEmail && (
                     <div className="flex items-center gap-1 text-xs min-w-0">
                        <Mail className="h-3 w-3 shrink-0" />
                        <TableTruncatedCell value={email} className="text-xs" />
                     </div>
                  )}
                  {hasMobile && (
                     <div className="flex items-center gap-1 text-xs">
                        <Phone className="h-3 w-3" />
                        <span>{mobile}</span>
                     </div>
                  )}
               </div>
            );
         },
      },
      {
         accessorKey: "bankDetails",
         header: t("payroll.bank_details"),
         cell: ({ row }) => {
            const bank = row.original?.payrollSetting?.bankDetails || {};
            return (
               <div className="flex flex-col gap-1 text-xs text-gray-800 dark:text-gray-300">
                  <span className="flex items-center gap-1">
                     <strong className="text-secondary/80 dark:text-gray-200">
                        {t("payroll.account_number_short")}:
                     </strong>{" "}
                     {bank.accountNumber || "N/A"}
                  </span>
                  <span className="flex items-center gap-1 min-w-0">
                     <strong className="shrink-0 text-secondary/80 dark:text-gray-200">
                        {t("payroll.account_holder_short")}:
                     </strong>{" "}
                     <TableTruncatedCell value={bank.accountHolderName} fallback="N/A" className="inline" />
                  </span>
                  <span className="flex items-center gap-1">
                     <strong className="text-secondary/80 dark:text-gray-200">{t("payroll.bank_name_short")}:</strong>{" "}
                     {bank.bankName || "N/A"}
                  </span>
                  <span className="flex items-center gap-1">
                     <strong className="text-secondary/80 dark:text-gray-200">{t("payroll.swift_code_short")}:</strong>{" "}
                     {bank.swiftCode || "N/A"}
                  </span>
               </div>
            );
         },
      },
      {
         accessorKey: "guard.guardDetails.guardType.title",
         header: t("payroll.department"),
         cell: ({ row }) => (
            <Badge variant="lightPrimary" className="text-xs text-secondary/80 dark:text-gray-200">
               {row.original.guard?.guardDetails?.guardType?.title || "-"}
            </Badge>
         ),
      },
      {
         accessorKey: "payrollSetting.basicWage",
         header: t("payroll.basic_wage"),
         cell: ({ row }) => (
            <div className="flex flex-col gap-1">
               <span className="font-medium text-secondary/90 dark:text-gray-200">
                  {formatAppCurrency(+row.original.payrollSetting?.netWage || 0)}
               </span>
               <span className="text-xs text-gray-400">
                  {t("payroll.per_day")}: {formatAppCurrency(row.original.payrollSummary?.perDayWage || 0)}
               </span>
            </div>
         ),
      },
      {
         accessorKey: "payrollSummary.presentDaysWage",
         header: t("payroll.present_days_wage"),
         cell: ({ row }) => (
            <div className="flex flex-col gap-1">
               <span className="font-medium text-secondary/90 dark:text-gray-200">
                  {formatAppCurrency(row.original.payrollSummary?.presentDaysWage || 0)}
               </span>
               <span className="text-xs text-gray-400">
                  {row.original.summary?.totalPresentDays || 0} {t("payroll.days")}
               </span>
            </div>
         ),
      },
      {
         accessorKey: "payrollSummary.bonus",
         header: t("payroll.bonus"),
         cell: ({ row }) => (
            <div className="flex flex-col ">
               <span className="font-medium text-secondary/90 dark:text-gray-200">
                  {formatAppCurrency(row.original?.bonus || 0)}
               </span>
            </div>
         ),
      },
      {
         accessorKey: "payrollSummary.leaveDeductions",
         header: t("payroll.leave_deductions") || "Leave Deductions",
         cell: ({ row }) => (
            <div className="flex flex-col">
               <span className="font-medium text-red-500">
                  {formatAppCurrency(row.original.payrollSummary?.leaveDeductions || 0)}
               </span>
            </div>
         ),
      },
      {
         accessorKey: "payrollSummary.absentDeductions",
         header: t("payroll.absent_deductions") || "Absent Deductions",
         cell: ({ row }) => (
            <div className="flex flex-col">
               <span className="font-medium text-red-500">
                  {formatAppCurrency(row.original.payrollSummary?.absentDeductions || 0)}
               </span>
            </div>
         ),
      },
      {
         accessorKey: "payrollSummary.penaltyDeductions",
         header: t("payroll.penalty_deductions") || "Penalty Deductions",
         cell: ({ row }) => (
            <div className="flex flex-col">
               <span className="font-medium text-red-500">
                  {formatAppCurrency(row.original.payrollSummary?.penaltyDeductions || 0)}
               </span>
            </div>
         ),
      },

      {
         accessorKey: "payrollSummary.netSalary",
         header: t("payroll.net_salary"),
         cell: ({ row }) => (
            <div className="flex flex-col">
               <span className="font-semibold text-lg text-secondary/80 dark:text-gray-300">
                  {formatAppCurrency(row.original.payrollSummary?.netSalary || 0)}
               </span>
            </div>
         ),
      },
      {
         accessorKey: "isSalaryGiven",
         header: t("payroll.salary_status"),
         cell: ({ row }) => (
            <div className="flex items-center gap-2">
               {row.original.isSalaryGiven ? (
                  <Badge variant="lightSuccess">
                     <CheckCircle className="h-3 w-3 mr-1" />
                     {t("payroll.paid")}
                  </Badge>
               ) : (
                  <Badge variant="lightDanger" className="text-red-500">
                     <XCircle className="h-3 w-3 mr-1" />
                     {t("payroll.pending")}
                  </Badge>
               )}
            </div>
         ),
      },
   ];

   // Handle page change
   const handlePageChange = (page: number) => {
      setCurrentPage(page);
   };

   // Handle rows per page change
   const handleLimitChange = (newLimit: number) => {
      setLimit(newLimit);
      setCurrentPage(1); // Reset to first page when changing limit
   };
   const handleClose = () => {
      onClose();
   };

   useHeadlessDialogEscapeClose(isOpen, handleClose);

   const handleProcessPayroll = () => {
      setUpdatwSalaryBtnLoading(true);
      const payload = {
         month: selectedMonth,
         year: selectedYear,
         assigneeUserType,
      };
      updateBonusOvertimeApi(payload);
   };

   return (
      <Dialog
         open={isOpen}
         onOpenChange={v => { if (!v) { handleClose(); } }}>
         <DialogContent className="max-w-[100vw] w-full h-[100vh] !rounded-none border-0 p-0 overflow-hidden flex flex-col">
            <Card className="h-full w-full border-0 shadow-none rounded-none flex flex-col">
               <CardHeader className="flex-row justify-between items-center space-y-0 flex-wrap gap-4">
                  <CardTitle className="flex items-center gap-2">
                     <Building className="h-5 w-5" />
                     {t("payroll.monthly_salary_summury")} -{" "}
                     {moment()
                        .month(selectedMonth - 1)
                        .format("MMMM")}
                     , {formatYear(selectedYear)}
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
                     <Button onClick={handleClose} variant="outline" className="w-8 h-8 p-0 rounded-lg">
                        <X className="h-4 w-4" />
                     </Button>
                  </div>
               </CardHeader>

               <div className="flex-1 overflow-auto">
                  {/* Data Table */}
                  <div className="p-4 xl:p-6">
                     {isListLoading ? (
                        <Loading2 />
                     ) : (
                        <>
                           {moment()
                              .month(selectedMonth - 1)
                              .month() === moment().month() && (
                                 <div className="p-4 flex flex-col items-end justify-between space-y-3">
                                    <Button
                                       size="sm"
                                       onClick={handleProcessPayroll}
                                       disabled={updatwSalarybtnLoading}
                                    >
                                       {updatwSalarybtnLoading ? (
                                          <Loader className="w-4 h-4 animate-spin mr-2" />
                                       ) : null}
                                       {t("payroll.process_payroll")}
                                    </Button>
                                    {salaryUpdateAt && (
                                       <span className="text-md font-semibold text-primary">
                                          {t("payroll.last_processed")} :{" "}
                                          {moment(salaryUpdateAt).format("MMMM D, YYYY, h:mm A")}
                                       </span>
                                    )}
                                 </div>
                              )}
                           <DataTable
                              columns={columns}
                              data={paySlipData || []}
                              showCheckbox={false}
                              showPagination={true}
                              className="[&_>div]:overflow-x-auto"
                              tableClass={cn(DATA_TABLE_TRUNCATABLE_CLASS, "[&_>div]:min-w-[1700px]")}
                              totalCount={total}
                              currentPage={currentPage}
                              limit={limit}
                              totalPages={Math.ceil(total / limit)}
                              onPageChange={handlePageChange}
                              handleLimitChange={handleLimitChange}
                              loadingComponent={<Loading />}
                              isLoading={isListLoading}
                           />
                        </>
                     )}
                  </div>
               </div>
            </Card>
         </DialogContent>
      </Dialog>
   );
};

export default ReviewAllGuardModal;
