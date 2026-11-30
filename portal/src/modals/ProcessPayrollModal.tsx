import React, { useState, useMemo, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import PaginationCard from "@/components/common/PaginationCard";
import { Checkbox } from "@/components/ui/checkbox";
import { useQuery, useQueryClient } from "react-query";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import Loading2 from "@/components/common/loader2";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import { bulkMonthlySummary, releaseSalaryInBulk, sendPayslipByEmail, updateSalary, getIncompleteTasksForSalaryRelease } from "@/actions/payrollAction";
import IncompleteTaskPenaltyDecisionModal from "@/modals/IncompleteTaskPenaltyDecisionModal";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import { getGuardTypeList } from "@/actions/authAction";
import { Loader, X } from "lucide-react";
import { SearchInput } from "@/components/ui/search-input";
import { downloadExcel } from "@/lib/excelUtils";
import { handleApiError } from "@/lib/validation";
import moment from "moment";
import { formatYear } from "@/utils/numeralUtils";
import { formatAppCurrency } from "@/constants/currency";
import { showPayrollFailureAlert } from "@/utils/payrollFailureList";

const formatError = (error: any): string => {
   if (!error) return "";
   if (typeof error === "string") return error;
   if (typeof error === "object") {
      if (error.error) {
         return formatError(error.error);
      }
      return Object.values(error)
         .map((val: any) => (typeof val === "object" ? formatError(val) : String(val)))
         .join(", ");
   }
   return String(error);
};


interface ProcessPayrollModalProps {
   isOpen: boolean;
   onClose: () => void;
   selectedYear: number;
   selectedMonth: number;
   assigneeUserType?: number;
   t: (key: string) => string;
}

const ProcessPayrollModal: React.FC<ProcessPayrollModalProps> = ({
   isOpen,
   onClose,
   selectedYear,
   selectedMonth,
   assigneeUserType,
   t,
}) => {
   const [searchText, setSearchText] = useState("");
   const [guardTypeId, setGuardTypeId] = useState<string>("all");
   const [guardTypes, setGuardTypes] = useState<any[]>([]);

   useEffect(() => {
      const fetchGuardTypes = async () => {
         const response = await getGuardTypeList({ page: 1, limit: 500, isPermission: true });
         if (response?.status == 2) {
            handleApiError(response);
         }
         setGuardTypes(response?.data || []);
      };
      if (isOpen) {
         fetchGuardTypes();
      }
   }, [isOpen]);

   const [currentPage, setCurrentPage] = useState(1);
   const [limit, setLimit] = useState(10);
   const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
   const [isAllSelected, setIsAllSelected] = useState(false);
   const [guardData, setGuardData] = useState<any[]>([]);
   const [total, setTotal] = useState(0);
   const queryClient = useQueryClient();
   const [btnLoading, setBtnLoading] = useState(false);
   const [incompletePenaltyModalOpen, setIncompletePenaltyModalOpen] = useState(false);
   const [incompletePenaltyTasks, setIncompletePenaltyTasks] = useState<any[]>([]);
   const [pendingReleaseGuardIds, setPendingReleaseGuardIds] = useState<string[]>([]);

   const selectableGuards = useMemo(
      () =>
         guardData.filter(
            (guard: any) =>
               guard.payrollSetting &&
               (!guard.isSalaryGiven || // can release
                  (guard.isSalaryGiven && !guard.isEmailSent)) // can send mail
         ),
      [guardData]
   );

   const {
      data: paySlipData,
      isLoading,
      refetch: fetchBulkMonthlySummary,
   } = useQuery(
      ["monthlySummary", selectedYear, selectedMonth, assigneeUserType],
      async () => {
         const payload: any = {
            month: selectedMonth,
            year: selectedYear,
            page: currentPage,
            limit: limit,
            assigneeUserType,
         };
         if (searchText) payload.search = searchText;
         if (guardTypeId && guardTypeId !== "all") payload.guardTypeId = guardTypeId;

         const response = await bulkMonthlySummary(payload);

         if (response?.status === 2) {
            handleApiError(response);
            return null;
         }

         setGuardData(response.data || []);
         setTotal(response?.meta?.total);
         return response?.data;
      },
      {
         enabled: isOpen && !!selectedMonth && !!selectedYear,
         refetchOnWindowFocus: false,
         keepPreviousData: true,
      }
   );

   // Total pages for pagination
   const totalPages = useMemo(() => Math.ceil(total / limit), [total, limit]);

   const handleSelectAll = (isChecked: boolean) => {
      const selectableIds = selectableGuards.map((guard: any) => guard?.guard?._id);

      if (isChecked) {
         // Add all selectable IDs to current selection
         setSelectedRows(new Set([...Array.from(selectedRows), ...selectableIds]));
      } else {
         // Remove all selectable IDs from current selection
         const updatedSet = new Set(selectedRows);
         selectableIds.forEach((id: string) => updatedSet.delete(id));
         setSelectedRows(updatedSet);
      }
   };

   // Handle select one row
   const handleSelectRow = (rowId: string) => {
      setSelectedRows((prev) => {
         const updatedSet = new Set(prev);
         if (updatedSet.has(rowId)) {
            updatedSet.delete(rowId);
         } else {
            updatedSet.add(rowId);
         }
         return updatedSet;
      });
   };

   const isRowSelected = (rowId: string) => selectedRows.has(rowId);

   // Check if any selected rows have unreleased payslips
   const hasUnreleasedPayslips = useMemo(() => {
      return Array.from(selectedRows).some((rowId) => {
         const guard = guardData.find((g: any) => g?.guard?._id === rowId);
         return guard && !guard.isSalaryGiven && guard.payrollSetting;
      });
   }, [selectedRows, guardData]);

   // Check if any selected rows have unreleased payslips that haven't been emailed
   const hasUnsentEmails = useMemo(() => {
      return Array.from(selectedRows).some((rowId) => {
         const guard = guardData.find((g: any) => g?.guard?._id === rowId);
         return guard && guard.payrollSetting && guard.isSalaryGiven && !guard.isEmailSent;
      });
   }, [selectedRows, guardData]);

   // Handle Excel download for all records
   const handleDownloadExcel = async () => {
      const startTime = Date.now();
      const MIN_LOADING_TIME = 500; // Minimum 500ms loading time

      try {
         if (guardData.length === 0) {
            toast.error(t("common.no_data_found") || "No data found to download");
            return;
         }
         setBtnLoading(true);
         // Prepare data for Excel export
         const excelData = guardData.map((data: any, index: number) => ({
            [t("payroll.s_no")]: index + 1,
            [t("payroll.guard_name")]: data?.guard?.name || "-",
            [t("payroll.email")]: data.guard?.email || "-",
            [t("payroll.guard_type")]: data?.guard?.guardDetails?.guardType?.title || "-",
            [t("payroll.job_title")]: data?.jobTitle || "Security Employee",
            [t("payroll.month")]: moment()
               .month(selectedMonth - 1)
               .format("MMMM"),
            [t("payroll.year")]: selectedYear,
            [t("payroll.net_salary")]: formatAppCurrency(data?.payrollSummary?.netSalary ?? 0),
            [t("payroll.payslip_release")]: data?.isSalaryGiven ? t("common.yes") : t("common.no"),
            [t("payroll.email_sent")]: data?.isEmailSent ? t("common.yes") : t("common.no"),
         }));

         // Generate filename with current date and month
         const filename = `Payroll_All_Records_${moment()
            .month(selectedMonth - 1)
            .format("MMMM")}_${selectedYear}.xlsx`;
         downloadExcel(excelData, filename);
         // Ensure minimum loading time
         const elapsed = Date.now() - startTime;
         if (elapsed < MIN_LOADING_TIME) {
            await new Promise((resolve) => setTimeout(resolve, MIN_LOADING_TIME - elapsed));
         }
         toast.success(t("common.download_success") || `Excel file downloaded successfully`);
      } catch (error) {
         console.error("Download error:", error);
         toast.error(t("common.download_error") || "Failed to download Excel file");
      } finally {
         setBtnLoading(false);
      }
   };

   // Handle release payslips
   const runReleasePayslips = async (guardIds: string[]) => {
      const result = await Swal.fire({
         title: t("common.confirmation"),
         text: t("salary.release_payslips_confirmation"),
         icon: "warning",
         showCancelButton: true,
         confirmButtonColor: "#3085d6",
         cancelButtonColor: "#d33",
         confirmButtonText: t("salary.yes_release"),
         cancelButtonText: t("common.cancel"),
         reverseButtons: true,
         showLoaderOnConfirm: true,
         allowOutsideClick: () => !Swal.isLoading(),
         preConfirm: async () => {
            try {
               const payloadData = {
                  month: selectedMonth,
                  year: selectedYear,
                  guardIds,
                  assigneeUserType,
               };

               const response = await releaseSalaryInBulk(payloadData);
               return response;
            } catch (error) {
               Swal.showValidationMessage("Failed to release payslips.");
               return false;
            }
         },
      });

      if (result.isConfirmed && result.value) {
         const response = result.value;

         if (response.status === 2) {
            if (response.error?.error === "recalculation_required") {
               const confirmCalc = await Swal.fire({
                  title: t("common.warning") || "Warning",
                  text: t("salary.recalculation_warning_text") || "Salary calculations are not up to date for all employees. Some payroll-related changes have been made and the salaries need to be recalculated before release. Please calculate the salaries first and then proceed with the release.",
                  icon: "warning",
                  showCancelButton: true,
                  confirmButtonColor: "#3085d6",
                  cancelButtonColor: "#d33",
                  confirmButtonText: t("salary.calculate") || "Calculate",
                  cancelButtonText: t("common.cancel") || "Cancel",
                  reverseButtons: true,
               });

               if (confirmCalc.isConfirmed) {
                  Swal.fire({
                     title: "Calculating...",
                     allowOutsideClick: false,
                     didOpen: () => {
                        Swal.showLoading();
                     }
                  });

                  try {
                     const calcResponse = await updateSalary({
                        month: selectedMonth,
                        year: selectedYear,
                        assigneeUserType,
                     });

                     if (calcResponse?.status === 2) {
                        Swal.fire(t("common.error"), formatError(calcResponse.error) || "Calculation failed", "error");
                        return;
                     }

                     Swal.close();
                     const calcRows = Array.isArray(calcResponse?.data) ? calcResponse.data : [];
                     const missingWage = calcRows.filter(
                        (row: { code?: string }) => row.code === "NET_WAGE_NOT_SET"
                     );
                     if (missingWage.length) {
                        await showPayrollFailureAlert({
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
                     }
                     handleReleasePayslips();
                  } catch (calcError) {
                     Swal.fire(t("common.error"), "Failed to calculate salary", "error");
                  }
               }
               return;
            }
            Swal.fire(t("common.error"), formatError(response.error) || t("common.failedToDelete"), "error");
            return;
         }

         const failedGuards = response?.data || [];
         if (failedGuards.length > 0) {
            showPayrollFailureAlert({
               title: t("salary.some_salaries_were_not_released"),
               rows: failedGuards,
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
            Swal.fire(t("common.success"), t("salary.Bulk_release_success"), "success");
         }
         setSelectedRows(new Set());
         queryClient.invalidateQueries(["bulkMonthlySummary"]);
         queryClient.invalidateQueries(["payroll-dashboard-summury"]);
         queryClient.invalidateQueries(["payroll-monthly-status"]);
         queryClient.invalidateQueries(["monthlySummary"]);
         fetchBulkMonthlySummary();
      }
   };

   const handleReleasePayslips = async () => {
      const guardsToRelease = guardData.filter(
         (guard: any) => selectedRows.has(guard?.guard?._id) && guard?.payrollSetting && !guard.isSalaryGiven
      );

      if (guardsToRelease.length === 0) {
         Swal.fire(t("common.info"), t("salary.no_eligible_guards_to_release"), "info");
         return;
      }

      const guardIds = guardsToRelease.map((g) => g.guard._id);
      const incompleteRes = await getIncompleteTasksForSalaryRelease({
         guardIds,
         month: selectedMonth,
         year: selectedYear,
      });

      if (incompleteRes?.status === 2) {
         Swal.fire(t("common.error"), formatError(incompleteRes.error) || t("common.error"), "error");
         return;
      }

      const incompleteTasks = incompleteRes?.data || [];
      if (incompleteTasks.length > 0) {
         setPendingReleaseGuardIds(guardIds);
         setIncompletePenaltyTasks(incompleteTasks);
         setIncompletePenaltyModalOpen(true);
         return;
      }

      await runReleasePayslips(guardIds);
   };

   const handleEmailSend = async () => {
      const guardsToEmail = guardData.filter(
         (guard: any) =>
            selectedRows.has(guard?.guard?._id) && guard?.payrollSetting && guard.isSalaryGiven && !guard.isEmailSent
      );

      if (guardsToEmail.length === 0) {
         Swal.fire(t("common.info"), t("salary.no_eligible_guards_to_email"), "info");
         return;
      }

      const result = await Swal.fire({
         title: t("common.confirmation"),
         text: t("salary.send_payslips_confirmation"),
         icon: "warning",
         showCancelButton: true,
         confirmButtonColor: "#3085d6",
         cancelButtonColor: "#d33",
         confirmButtonText: t("salary.yes_send"),
         cancelButtonText: t("common.cancel"),
         reverseButtons: true,
         showLoaderOnConfirm: true,
         allowOutsideClick: () => !Swal.isLoading(),
         preConfirm: async () => {
            try {
               const payloadData = {
                  month: selectedMonth,
                  year: selectedYear,
                  guardIds: guardsToEmail.map((g) => g.guard._id),
               };

               const response = await sendPayslipByEmail(payloadData);
               return response;
            } catch (error) {
               Swal.showValidationMessage("Failed to send email.");
               return false;
            }
         },
      });

      if (result.isConfirmed && result.value) {
         const response = result.value;

         if (response.status === 2) {
            Swal.fire(t("common.error"), formatError(response.error) || t("common.failedToDelete"), "error");
            return;
         }

         const failedGuards = response?.data || [];
         if (failedGuards.length > 0) {
            showPayrollFailureAlert({
               title: t("salary.some_salaries_were_not_sent"),
               rows: failedGuards,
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
            Swal.fire(t("common.success"), t("salary.Email_send_success"), "success");
         }

         setSelectedRows(new Set());
         queryClient.invalidateQueries(["payroll-dashboard-summury"]);
         queryClient.invalidateQueries(["payroll-monthly-status"]);
         queryClient.invalidateQueries(["monthlySummary"]);
         fetchBulkMonthlySummary();
      }
   };

   const handlePageChange = (page: number) => {
      setCurrentPage(page);
   };

   const handleLimitChange = (limit: Number) => {
      setLimit(+limit);
   };

   // Update selectAll if all rows are selected
   useEffect(() => {
      const selectableIds = selectableGuards.map((guard: any) => guard?.guard?._id);
      const selectedSelectableIds = selectableIds.filter((id: string) => selectedRows.has(id));

      setIsAllSelected(selectableIds.length > 0 && selectedSelectableIds.length === selectableIds.length);
   }, [selectedRows, selectableGuards]);

   // Prefetch data when modal is about to open
   useEffect(() => {
      if (isOpen) {
         fetchBulkMonthlySummary();
      }
   }, [currentPage, limit, guardTypeId, isOpen]);

   // Handle search
   const handleSearch = () => {
      setCurrentPage(1);
      fetchBulkMonthlySummary();
   };

   const handleClose = () => {
      onClose();
      setSelectedRows(new Set());
      setIsAllSelected(false);
   setSearchText("");
      setGuardTypeId("all");
      setCurrentPage(1);
   };

   return (
      <>
      <Dialog open={isOpen}>
         <DialogContent
            onPointerDownOutside={(e) => e.preventDefault()}
            onEscapeKeyDown={(e) => e.preventDefault()}
            className="max-w-[100vw] w-full h-[100vh] !rounded-none border-0 p-0 overflow-hidden flex flex-col"
         >
            <Card className="h-full w-full border-0 shadow-none rounded-none flex flex-col">
               <CardHeader className="flex-row justify-between items-center space-y-0 flex-wrap gap-4">
                  <CardTitle>
                     {t("payroll.guard") || "Employees"} -{" "}
                     {moment()
                        .month(selectedMonth - 1)
                        .format("MMMM")}
                     , {formatYear(selectedYear)}
                  </CardTitle>
                  <Button
                     onClick={handleClose}
                     variant="outline"
                     className="absolute end-4 top-4 w-8 h-8 p-0 rounded-lg"
                  >
                     <X className="h-4 w-4" />
                  </Button>
               </CardHeader>
               <div className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-4 xl:p-6">
                  <Card className="mb-4 min-w-0">
                     <div className="flex flex-col gap-3 p-4 xl:px-6 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
                        <div className="flex w-full min-w-0 flex-col gap-2 sm:flex-row sm:items-center lg:w-auto">
                           <SearchInput
                              placeholder={t("common.search")}
                              value={searchText}
                              onChange={setSearchText}
                              onSearch={handleSearch}
                              className="w-full sm:w-60"
                              onClear={() => {
                                 setSearchText("");
                                 setCurrentPage(1);
                                 setTimeout(() => {
                                    fetchBulkMonthlySummary();
                                 }, 0);
                              }}
                           />
                           <Select
                              value={guardTypeId}
                              onValueChange={(val) => {
                                 setGuardTypeId(val);
                                 setCurrentPage(1);
                              }}
                           >
                              <SelectTrigger className="h-10 w-full sm:w-[180px]">
                                 <SelectValue placeholder={t("payroll.employee_type") || "Employee Type"} />
                              </SelectTrigger>
                              <SelectContent>
                                 <SelectItem value="all" className="cursor-pointer">
                                    {t("common.all") || "All"}
                                 </SelectItem>
                                 {guardTypes.map((type: any) => (
                                    <SelectItem key={type._id} value={type._id} className="cursor-pointer">
                                       {type.title}
                                    </SelectItem>
                                 ))}
                              </SelectContent>
                           </Select>
                        </div>

                        <div className="flex w-full flex-wrap gap-2 lg:w-auto lg:justify-end">
                           {/* {selectedRows.size > 0 && ( */}
                           <>
                              <Button
                                 size="sm"
                                 className="shrink-0"
                                 onClick={handleReleasePayslips}
                                 variant="default"
                                 disabled={!hasUnreleasedPayslips}
                              >
                                 {t("payroll.release_payslips") || "Release Payslips"}
                              </Button>
                              <Button
                                 size="sm"
                                 className="shrink-0"
                                 onClick={handleEmailSend}
                                 variant="default"
                                 disabled={!hasUnsentEmails}
                              >
                                 {t("payroll.send_payslips_by_email") || "Send Payslips by email"}
                              </Button>
                           </>
                           {/* // )} */}
                           {guardData && guardData.length > 0 && (
                              <Button
                                 size="sm"
                                 className="shrink-0"
                                 variant="default"
                                 onClick={handleDownloadExcel}
                                 disabled={btnLoading}
                              >
                                 {btnLoading ? (
                                    <>
                                       <Loader className="w-4 h-4 animate-spin mr-2" />
                                       {t("common.download")}
                                    </>
                                 ) : (
                                    t("common.download")
                                 )}
                              </Button>
                           )}
                        </div>
                     </div>
                     <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
                        <div className="w-full">
                           <div className="mb-4">
                              {isLoading ? (
                                 <Loading2 />
                              ) : (
                                 <>
                                    <div className="max-h-[calc(100vh-320px)] overflow-auto xl:max-h-[calc(100vh-360px)]">
                                       <Table>
                                          <THead>
                                             <TR>
                                                {guardData.length > 0 && selectableGuards.length > 0 && (
                                                   <TH className="w-[50px]">
                                                      <Checkbox
                                                         id="select-all"
                                                         checked={isAllSelected}
                                                         onCheckedChange={(value) => handleSelectAll(!!value)}
                                                         aria-label="Select all"
                                                         className="ml-1.5"
                                                      />
                                                   </TH>
                                                )}

                                                <TH>{t("payroll.guard_name") || "Employee Name"}</TH>
                                                <TH>{t("payroll.email") || "Email"}</TH>
                                                <TH>{t("payroll.guard_type") || "Department"}</TH>
                                                <TH>{t("payroll.job_title") || "Job Title"}</TH>
                                                <TH>{t("payroll.net_salary") || 0}</TH>
                                                {/* <TH>{t('payroll.month') || 'Month'}</TH> */}
                                                <TH>{t("payroll.payslip_release") || "Payslip Release"}</TH>
                                                <TH>{t("payroll.email_sent") || "Payslip Release"}</TH>
                                             </TR>
                                          </THead>
                                          <TBody>
                                             {guardData && guardData.length > 0 ? (
                                                guardData.map((guard: any, index: number) => {
                                                   const isDisabled = !guard.payrollSetting;

                                                   return (
                                                      <TR
                                                         key={guard?.guard?._id}
                                                         className={`${isDisabled ? "opacity-50 cursor-not-allowed" : ""}`}
                                                         title={isDisabled ? "Payroll setting not found" : ""}
                                                      >
                                                         {guardData.length > 0 && selectableGuards.length > 0 && (
                                                            <TD>
                                                               {guard.payrollSetting &&
                                                                  (!guard.isSalaryGiven || // for release
                                                                     (guard.isSalaryGiven && !guard.isEmailSent)) ? ( // for email
                                                                  (<Checkbox
                                                                     id={`select-row-${index}`}
                                                                     checked={isRowSelected(guard?.guard?._id)}
                                                                     onCheckedChange={() =>
                                                                        handleSelectRow(guard?.guard?._id)
                                                                     }
                                                                     aria-label={`Select row ${index}`}
                                                                  />)
                                                               ) : null}
                                                            </TD>
                                                         )}
                                                         <TD className="max-w-0 align-top">
                                                            <TableTruncatedCell value={guard?.guard?.name} />
                                                         </TD>
                                                         <TD className="max-w-0 align-top">
                                                            <TableTruncatedCell value={guard?.guard?.email} />
                                                         </TD>
                                                         <TD>
                                                            {guard?.guard?.guardDetails?.guardType?.title || "-"}
                                                         </TD>
                                                         <TD>{guard?.jobTitle || "Security Employee"}</TD>
                                                         <TD>
                                                            {formatAppCurrency(guard?.payrollSummary?.netSalary ?? 0)}
                                                         </TD>
                                                         <TD>
                                                            {guard?.isSalaryGiven
                                                               ? t("common.yes")
                                                               : t("common.no")}
                                                         </TD>
                                                         <TD>
                                                            {guard?.isEmailSent
                                                               ? t("common.yes")
                                                               : t("common.no")}
                                                         </TD>
                                                      </TR>
                                                   );
                                                })
                                             ) : (
                                                <TR>
                                                   <TD colSpan={8} className="h-24 text-center">
                                                      {t("common.data_not_found") || "Data not found"}
                                                   </TD>
                                                </TR>
                                             )}
                                          </TBody>
                                       </Table>
                                    </div>
                                 </>
                              )}
                           </div>
                           {guardData && guardData.length > 0 && (
                              <div className="flex flex-col gap-3 border-t px-4 py-2 sm:flex-row sm:items-center sm:justify-between">
                                 <div className="flex items-center gap-2">
                                    <span className="text-sm text-gray-600">
                                       {t("common.rows_per_page") || "Rows per page"}:
                                    </span>
                                    <Select
                                       onValueChange={(value) => handleLimitChange(Number(value))}
                                       defaultValue={String(limit)}
                                    >
                                       <SelectTrigger className="w-[100px] h-10">
                                          <SelectValue placeholder={String(limit)} />
                                       </SelectTrigger>
                                       <SelectContent>
                                          <SelectItem value="10" className="cursor-pointer">10</SelectItem>
                                          <SelectItem value="20" className="cursor-pointer">20</SelectItem>
                                          <SelectItem value="30" className="cursor-pointer">30</SelectItem>
                                          <SelectItem value="40" className="cursor-pointer">40</SelectItem>
                                          <SelectItem value="50" className="cursor-pointer">50</SelectItem>
                                       </SelectContent>
                                    </Select>
                                 </div>
                                 <div>
                                    <PaginationCard
                                       totalCount={total}
                                       currentPage={currentPage}
                                       totalPages={totalPages}
                                       onPageChange={handlePageChange}
                                    />
                                 </div>
                              </div>
                           )}
                        </div>
                     </CardContent>
                  </Card>
               </div>
            </Card>
         </DialogContent>
      </Dialog>

      {incompletePenaltyModalOpen && (
         <IncompleteTaskPenaltyDecisionModal
            open={incompletePenaltyModalOpen}
            close={() => {
               setIncompletePenaltyModalOpen(false);
               setIncompletePenaltyTasks([]);
               setPendingReleaseGuardIds([]);
            }}
            tasks={incompletePenaltyTasks}
            month={selectedMonth}
            year={selectedYear}
            t={t}
            onCompleted={async () => {
               setIncompletePenaltyModalOpen(false);
               setIncompletePenaltyTasks([]);
               const ids = pendingReleaseGuardIds;
               setPendingReleaseGuardIds([]);
               if (ids.length > 0) {
                  await runReleasePayslips(ids);
               }
            }}
         />
      )}
   </>
   );
};

export default ProcessPayrollModal;
