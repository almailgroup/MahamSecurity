"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import PaginationCard from "@/components/common/PaginationCard";
import { Checkbox } from "@/components/ui/checkbox";
import { useMutation, useQuery } from "react-query";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import Loading2 from "@/components/common/loader2";
import { payrollGuardList, updateBonusOvertime } from "@/actions/payrollAction";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import { handleApiError } from "@/lib/validation";
import { toast } from "react-toastify";
import { useFormik, FormikProvider } from "formik";
import { AlertCircle, Loader, X } from "lucide-react";
import { SearchInput } from "@/components/ui/search-input";
import moment from "moment";
import { formatYear } from "@/utils/numeralUtils";
import { formatAppCurrency } from "@/constants/currency";

interface BonusModalProps {
   isOpen: boolean;
   onClose: () => void;
   selectedYear: number;
   selectedMonth: number;
   assigneeUserType?: number;
   t: (key: string) => string;
}

interface GuardBonusOvertime {
   id: string;
   bonus: number | string;
   bonusNote: string;
   penaltyDeductions: number | string;
}

interface BonusNoteIssue {
   id: string;
   name: string;
   email: string;
}

const computeNetPay = (guard: any, bonus: number | string, penalty: number | string) => {
   const wage = Number(guard?.salaryData?.presentDaysWage || 0);
   const overtime = Number(guard?.salaryData?.overtimeAmount || 0);
   const leave = Number(guard?.salaryData?.leaveDeductions || 0);
   const absent = Number(guard?.salaryData?.absentDeductions || 0);
   const tax = Number(guard?.salaryData?.taxAmount || 0);
   const net =
      wage + overtime + Number(bonus || 0) - leave - absent - Number(penalty || 0) - tax;
   return net > 0 ? net : 0;
};

const toAmount = (value: number | string | null | undefined) =>
   Number(value === "" || value == null ? 0 : value) || 0;



const BonusOvertimeModal: React.FC<BonusModalProps> = ({ isOpen, onClose, selectedYear, selectedMonth, assigneeUserType, t }) => {
   const [searchText, setSearchText] = useState("");
   const searchTextRef = useRef("");
   searchTextRef.current = searchText;
   const [currentPage, setCurrentPage] = useState(1);
   const [limit, setLimit] = useState(3);
   const [total, setTotal] = useState(0);
   const [selected, setSelected] = useState<string[]>([]);
   const selectedRef = useRef<string[]>([]);
   selectedRef.current = selected;
   const [selectAll, setSelectAll] = useState(false);
   const [btnLoading, setBtnLoading] = useState(false);
   const [bonusNoteIssues, setBonusNoteIssues] = useState<BonusNoteIssue[]>([]);
   const [highlightedGuardId, setHighlightedGuardId] = useState<string | null>(null);
   const pendingFocusIdRef = useRef<string | null>(null);
   const guardInfoCacheRef = useRef<Record<string, { name: string; email: string }>>({});
   // Keep edits across pagination/search (Formik reinitializes per page).
   const draftsRef = useRef<Record<string, GuardBonusOvertime>>({});
   const originalsRef = useRef<Record<string, GuardBonusOvertime>>({});

   // Fetch guard list
   const {
      data: guardData,
      isLoading,
      refetch,
   } = useQuery(
      useMemo(
         () => ["payroll-guard-list", currentPage, limit, selectedMonth, selectedYear, assigneeUserType],
         [currentPage, limit, selectedMonth, selectedYear, assigneeUserType]
      ),
      async () => {
         const params = {
            search: searchTextRef.current,
            page: currentPage,
            limit,
            month: selectedMonth,
            year: selectedYear,
            assigneeUserType,
         };
         const response = await payrollGuardList(params);
         setTotal(response.meta?.total || 0);
         return response.data || [];
      },
      {
         enabled: isOpen,
         refetchOnWindowFocus: false,
         keepPreviousData: true,
      }
   );

   useEffect(() => {
      if (!guardData?.length) return;
      guardData.forEach((guard: any) => {
         guardInfoCacheRef.current[guard._id] = {
            name: guard?.name || "",
            email: guard?.email || "",
         };
      });
   }, [guardData]);

   const isEnablePayslip = guardData?.filter((data: any) => data.payslipReleased == false);

   const { mutateAsync: updateBonusOvertimeApi } = useMutation(
      async (data: any) => {
         return await updateBonusOvertime(data);
      },
      {
         onSuccess: (data) => {
            const errorStatus = data?.status;
            if (errorStatus == 2) {
               handleApiError(data?.error, setFieldError);
            } else {
               const message = data?.message;
               toast.success(message);
               draftsRef.current = {};
               originalsRef.current = {};
               searchTextRef.current = "";
               setSearchText("");
               setCurrentPage(1);
               setSelected([]);
               setSelectAll(false);
               setBonusNoteIssues([]);
               setHighlightedGuardId(null);
               pendingFocusIdRef.current = null;
               setTimeout(() => {
                  refetch();
               }, 0);
            }
            setBtnLoading(false);
         },
         onError: (error) => {
            setBtnLoading(false);
            toast.error("Failed to update bonus and overtime");
         },
      }
   );

   // Initialize form with guard data (overlay any drafts from other pages)
   const initialValues = useMemo(() => {
      const guardValues: { [key: string]: GuardBonusOvertime } = {};

      if (guardData && guardData.length > 0) {
         guardData.forEach((guard: any) => {
            const id = guard._id as string;
            const fromApi: GuardBonusOvertime = {
               id,
               bonus: guard?.salaryData?.bonus || 0,
               bonusNote: guard?.salaryData?.bonusNote || "",
               penaltyDeductions: guard?.salaryData?.penaltyDeductions || 0,
            };

            if (!originalsRef.current[id]) {
               originalsRef.current[id] = { ...fromApi };
            }

            guardValues[id] = draftsRef.current[id]
               ? { ...fromApi, ...draftsRef.current[id], id }
               : fromApi;
         });
      }

      return guardValues;
   }, [guardData]);

   const formik = useFormik({
      enableReinitialize: true,
      initialValues,
      validateOnBlur: false,
      validateOnChange: false,
      onSubmit: async (values, helpers) => {
         setBtnLoading(true);
         try {
            const selectedIds = selectedRef.current;
            if (!selectedIds.length) {
               toast.error(t("payroll.select_at_least_one_employee") || "Please select at least one employee.");
               setBtnLoading(false);
               return;
            }

            // Prefer draft cache so edits from other pages are included.
            Object.entries(values).forEach(([guardId, row]) => {
               if (row) draftsRef.current[guardId] = row as GuardBonusOvertime;
            });

            const changedGuards = selectedIds
               .map((guardId) => {
                  const row = draftsRef.current[guardId] || values[guardId];
                  const original = originalsRef.current[guardId];
                  if (!row || !original) return null;

                  const bonus = toAmount(row?.bonus);
                  const penaltyDeductions = toAmount(row?.penaltyDeductions);
                  const bonusNote = bonus > 0 ? String(row?.bonusNote || "").trim() : "";

                  const originalBonus = toAmount(original?.bonus);
                  const originalPenalty = toAmount(original?.penaltyDeductions);
                  const originalNote =
                     originalBonus > 0 ? String(original?.bonusNote || "").trim() : "";

                  const hasChanged =
                     bonus !== originalBonus ||
                     penaltyDeductions !== originalPenalty ||
                     bonusNote !== originalNote;

                  if (!hasChanged) return null;

                  return {
                     id: row?.id || guardId,
                     bonus,
                     bonusNote,
                     penaltyDeductions,
                  };
               })
               .filter(Boolean) as {
               id: string;
               bonus: number;
               bonusNote: string;
               penaltyDeductions: number;
            }[];

            if (!changedGuards.length) {
               toast.info(
                  t("bank_details.nothing_changed") || "Nothing has changed."
               );
               setBtnLoading(false);
               return;
            }

            // Note is required only when bonus amount is greater than 0 (all selected rows).
            const missingNoteGuards = changedGuards.filter(
               (g) => g.bonus > 0 && g.bonusNote.length < 2
            );
            if (missingNoteGuards.length) {
               const noteErrors: Record<string, { bonusNote: string }> = {};
               const message = t("bank_details.bonus_note_required");
               const issues: BonusNoteIssue[] = missingNoteGuards.map((g) => {
                  noteErrors[g.id] = { bonusNote: message };
                  const cached = guardInfoCacheRef.current[g.id];
                  const fromPage = guardData?.find((row: any) => row._id === g.id);
                  return {
                     id: g.id,
                     name: fromPage?.name || cached?.name || g.id,
                     email: fromPage?.email || cached?.email || "",
                  };
               });
               helpers.setErrors(noteErrors);
               setBonusNoteIssues(issues);
               setBtnLoading(false);
               return;
            }

            helpers.setErrors({});
            setBonusNoteIssues([]);
            setHighlightedGuardId(null);
            await updateBonusOvertimeApi({
               month: selectedMonth,
               year: selectedYear,
               guards: changedGuards,
            });
         } catch (error) {
            setBtnLoading(false);
         }
      },
   });

   const { handleSubmit, setFieldError, setFieldValue, values, errors, resetForm, setErrors } = formik;

   // Persist current-page edits so they survive page / limit / search changes.
   useEffect(() => {
      Object.entries(values || {}).forEach(([guardId, row]) => {
         if (row) {
            draftsRef.current[guardId] = row as GuardBonusOvertime;
         }
      });
   }, [values]);

   const clearBonusNoteIssue = (guardId: string) => {
      setBonusNoteIssues((prev) => prev.filter((issue) => issue.id !== guardId));
      if (highlightedGuardId === guardId) {
         setHighlightedGuardId(null);
      }
      const nextErrors = { ...(errors as Record<string, unknown>) };
      if (nextErrors[guardId]) {
         delete nextErrors[guardId];
         setErrors(nextErrors as Record<string, { bonusNote?: string }>);
      }
   };

   const scrollToGuardRow = (guardId: string) => {
      const row = document.querySelector(`[data-guard-row="${guardId}"]`) as HTMLElement | null;
      if (!row) return false;
      row.scrollIntoView({ behavior: "smooth", block: "center" });
      setHighlightedGuardId(guardId);
      const message = t("bank_details.bonus_note_required");
      setErrors({
         ...(errors as Record<string, { bonusNote?: string }>),
         [guardId]: { bonusNote: message },
      });
      return true;
   };

   const goToBonusNoteIssue = (issue: BonusNoteIssue) => {
      if (scrollToGuardRow(issue.id)) return;

      const term = issue.email || issue.name;
      pendingFocusIdRef.current = issue.id;
      searchTextRef.current = term;
      setSearchText(term);
      setCurrentPage(1);
      setTimeout(() => {
         refetch();
      }, 0);
   };

   // After page/search load: restore inline errors + scroll to pending employee
   useEffect(() => {
      if (!isOpen || !guardData?.length) return;

      const message = t("bank_details.bonus_note_required");
      const visibleIssues = bonusNoteIssues.filter((issue) =>
         guardData.some((guard: any) => guard._id === issue.id)
      );
      if (visibleIssues.length) {
         const nextErrors: Record<string, { bonusNote: string }> = {
            ...(errors as Record<string, { bonusNote: string }>),
         };
         visibleIssues.forEach((issue) => {
            nextErrors[issue.id] = { bonusNote: message };
         });
         setErrors(nextErrors);
      }

      const pendingId = pendingFocusIdRef.current;
      if (pendingId && guardData.some((guard: any) => guard._id === pendingId)) {
         pendingFocusIdRef.current = null;
         requestAnimationFrame(() => {
            scrollToGuardRow(pendingId);
         });
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-run when list page changes
   }, [guardData, isOpen]);

   // Helper function to check if field should be disabled
   const isFieldDisabled = (guardId: string) => {
      const isSelected = selected.includes(guardId);
      const guard = guardData?.find((g: any) => g._id === guardId);
      const payslipReleased = guard?.payslipReleased || false;

      return !isSelected || payslipReleased;
   };

   // Total count for pagination
   const totalPages = useMemo(() => Math.ceil(total / limit), [total, limit]);

   const handlePageChange = (page: number) => {
      // Flush current page edits before swapping list data.
      Object.entries(formik.values || {}).forEach(([guardId, row]) => {
         if (row) draftsRef.current[guardId] = row as GuardBonusOvertime;
      });
      setCurrentPage(page);
   };

   const handleLimitChange = (nextLimit: Number) => {
      Object.entries(formik.values || {}).forEach(([guardId, row]) => {
         if (row) draftsRef.current[guardId] = row as GuardBonusOvertime;
      });
      setLimit(+nextLimit);
      setCurrentPage(1);
   };

   // Handle search
   const handleSearchTransaction = () => {
      Object.entries(formik.values || {}).forEach(([guardId, row]) => {
         if (row) draftsRef.current[guardId] = row as GuardBonusOvertime;
      });
      setCurrentPage(1);
      refetch();
   };

   // Handle select all (only non-payslip-released guards)
   const handleSelectAll = (checked: boolean) => {
      if (checked && guardData) {
         const selectableGuards = guardData.filter((guard: any) => !guard.payslipReleased).map((g: any) => g._id);
         setSelected(selectableGuards);
         setSelectAll(selectableGuards.length === guardData.filter((g: any) => !g.payslipReleased).length);
      } else {
         setSelected([]);
         setSelectAll(false);
      }
   };

   // Handle select one
   const handleSelectOne = (id: string, checked: boolean) => {
      const guard: any = values[id];

      // Don't allow selection if payslip is released
      if (guard?.payslipReleased) {
         return;
      }

      if (checked) {
         setSelected((prev) => [...prev, id]);
      } else {
         setSelected((prev) => prev.filter((sid) => sid !== id));

         // Clear errors for this specific guard by creating a new errors object without this guard's errors
         const newErrors = { ...errors };
         if (newErrors[id]) {
            delete newErrors[id];
         }
         // Force update the errors state
         setErrors(newErrors);

         // Reset the form values for this guard to their original state
         const original = originalsRef.current[id];
         const guard = guardData?.find((g: any) => g._id === id);
         const resetRow: GuardBonusOvertime = original || {
            id,
            bonus: guard?.salaryData?.bonus || "",
            bonusNote: guard?.salaryData?.bonusNote || "",
            penaltyDeductions: guard?.salaryData?.penaltyDeductions || 0,
         };
         setFieldValue(`${id}.bonus`, resetRow.bonus);
         setFieldValue(`${id}.bonusNote`, resetRow.bonusNote);
         setFieldValue(`${id}.penaltyDeductions`, resetRow.penaltyDeductions);
         draftsRef.current[id] = { ...resetRow, id };

         // Trigger validation for remaining selected items to ensure consistency
         setTimeout(() => {
            formik.validateForm();
         }, 0);
      }
   };

   // Update selectAll if all selectable rows are selected
   React.useEffect(() => {
      if (guardData && guardData.length > 0) {
         const selectableGuards = guardData.filter((guard: any) => !guard.payslipReleased);
         const selectedSelectableGuards = selected.filter((id) => {
            const guard = guardData.find((g: any) => g._id === id);
            return guard && !guard.payslipReleased;
         });

         setSelectAll(selectableGuards.length > 0 && selectedSelectableGuards.length === selectableGuards.length);
      } else {
         setSelectAll(false);
      }
   }, [selected, guardData]);

   const handleFieldChange = (guardId: string, field: "bonus" | "penaltyDeductions", value: string) => {
      if (value === "") {
         setFieldValue(`${guardId}.${field}`, value);
         return;
      }

      const [intPart, decimalPart] = value.split(".");

      const isIntegerValid = intPart.length <= 5 && /^\d+$/.test(intPart);
      const isDecimalValid = !decimalPart || /^\d{0,2}$/.test(decimalPart);
      const isWholeNumber = /^(\d+)(\.\d*)?$/.test(value);

      if (isWholeNumber && isIntegerValid && isDecimalValid) {
         setFieldValue(`${guardId}.${field}`, value);
      }
   };

   const handleClose = () => {
      onClose();
      resetForm();
      setSelected([]);
      setSelectAll(false);
      setBtnLoading(false);
      searchTextRef.current = "";
      setSearchText("");
      setCurrentPage(1);
      setBonusNoteIssues([]);
      setHighlightedGuardId(null);
      pendingFocusIdRef.current = null;
      draftsRef.current = {};
      originalsRef.current = {};
   };

   useHeadlessDialogEscapeClose(isOpen, handleClose);

   return (
      <Dialog
         open={isOpen}
         onOpenChange={v => { if (!v) { handleClose(); } }}>
            <DialogContent className="max-w-[100vw] w-full h-[100vh] !rounded-none border-0 p-0 overflow-hidden flex flex-col">
               <Card className="h-full w-full border-0 shadow-none rounded-none flex flex-col">
                  <CardHeader className="flex-row justify-between items-center space-y-0 flex-wrap gap-4">
                     <CardTitle>
                        {t("bank_details.bonus_and_overtime_modal")} -{" "}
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

                  <div className="p-4 xl:p-6">
                     <Card className="">
                        <div className="flex flex-col gap-2 p-4 xl:px-6">
                           <p className="text-xs text-gray-500">{t("bank_details.net_pay_hint")}</p>
                           <div className="flex gap-2 justify-between items-center">
                              <div className="flex items-center gap-2 py-2">
                                 <FormikProvider value={formik}>
                                    {selected?.length > 0 && (
                                       <Button
                                          size="sm"
                                          disabled={btnLoading}
                                          onClick={() => handleSubmit()}
                                          type="button"
                                       >
                                          {btnLoading ? <Loader className="w-4 h-4 animate-spin mr-2" /> : null}
                                          {t("auth.save") || "Save"}
                                       </Button>
                                    )}
                                 </FormikProvider>
                              </div>
                              <div className="flex items-center gap-2 py-2">
                                 <SearchInput
                                    placeholder={t("common.search")}
                                    value={searchText}
                                    onChange={setSearchText}
                                    onSearch={handleSearchTransaction}
                                    className="w-60"
                                    onClear={() => {
                                       searchTextRef.current = "";
                                       setSearchText("");
                                       setCurrentPage(1);
                                       setTimeout(() => {
                                          refetch();
                                       }, 0);
                                    }}
                                 />
                              </div>
                           </div>
                           {bonusNoteIssues.length > 0 && (
                              <div className="flex items-start gap-2 p-3 border border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400 rounded-md text-sm">
                                 <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                                 <div className="flex-1 min-w-0">
                                    <p className="font-medium">
                                       {(
                                          t("bank_details.bonus_note_issues_summary") ||
                                          "{{count}} employee(s) need a bonus note. Click a name to go there:"
                                       ).replace("{{count}}", String(bonusNoteIssues.length))}
                                    </p>
                                    <div className="mt-1.5 flex flex-wrap gap-x-2 gap-y-1">
                                       {bonusNoteIssues.map((issue, index) => (
                                          <React.Fragment key={issue.id}>
                                             {index > 0 ? (
                                                <span className="text-red-500/50 select-none">·</span>
                                             ) : null}
                                             <button
                                                type="button"
                                                onClick={() => goToBonusNoteIssue(issue)}
                                                className="underline underline-offset-2 hover:no-underline font-medium text-left"
                                             >
                                                {issue.name}
                                             </button>
                                          </React.Fragment>
                                       ))}
                                    </div>
                                 </div>
                                 <button
                                    type="button"
                                    onClick={() => {
                                       setBonusNoteIssues([]);
                                       setHighlightedGuardId(null);
                                    }}
                                    className="shrink-0 text-xs underline underline-offset-2 hover:no-underline"
                                 >
                                    {t("bank_details.bonus_note_issues_dismiss") || "Dismiss"}
                                 </button>
                              </div>
                           )}
                        </div>

                        <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0 overflow-auto">
                           <div className="w-full">
                              <div className="mb-4">
                                 {isLoading ? (
                                    <Loading2 />
                                 ) : (
                                    <FormikProvider value={formik}>
                                       <div className="max-h-[calc(100vh-250px)] xl:max-h-[calc(100vh-300px)] overflow-y-auto">
                                          <Table className="table-fixed w-full">
                                             <THead>
                                                <TR>
                                                   {guardData &&
                                                      guardData.length > 0 &&
                                                      isEnablePayslip.length > 0 && (
                                                         <TH className="w-10 px-4 align-middle">
                                                            <Checkbox
                                                               checked={selectAll}
                                                               onCheckedChange={handleSelectAll}
                                                            />
                                                         </TH>
                                                      )}
                                                   <TH className="w-[16%] px-4">{t("guard_module.guard_name") || "Employee Name"}</TH>
                                                   <TH className="w-[18%] px-4">{t("guard_module.guard_email") || "Email"}</TH>
                                                   <TH className="w-[12%] px-4">{t("payroll.bonus")}</TH>
                                                   <TH className="w-[22%] px-4">{t("bank_details.bonus_note")}</TH>
                                                   <TH className="w-[14%] px-4">{t("payroll.penalty_deductions")}</TH>
                                                   <TH className="w-[12%] px-4">{t("bank_details.net_pay")}</TH>
                                                </TR>
                                             </THead>
                                             <TBody>
                                                {guardData && guardData.length > 0 ? (
                                                   guardData.map((guard: any) => {
                                                      const isSelected = selected.includes(guard._id);
                                                      const guardValues = values[guard._id] || {};
                                                      const payslipReleased = guard.payslipReleased || false; // Get from API data
                                                      const isDisabled = isFieldDisabled(guard._id);
                                                      const bonusNoteError = (
                                                         errors as Record<string, { bonusNote?: string }>
                                                      )?.[guard._id]?.bonusNote;

                                                      return (
                                                         <TR
                                                            key={guard._id}
                                                            data-guard-row={guard._id}
                                                            className={[
                                                               payslipReleased
                                                                  ? "bg-gray-50 dark:bg-gray-800/50"
                                                                  : "",
                                                               highlightedGuardId === guard._id
                                                                  ? "ring-2 ring-red-400/70 bg-red-500/5"
                                                                  : "",
                                                            ]
                                                               .filter(Boolean)
                                                               .join(" ")}
                                                         >
                                                            {guardData &&
                                                               guardData.length > 0 &&
                                                               isEnablePayslip.length > 0 && (
                                                                  <TD className="align-top px-4">
                                                                     <div className="h-10 flex items-center">
                                                                        {guard.payslipReleased == false ? (
                                                                           <Checkbox
                                                                              checked={isSelected}
                                                                              onCheckedChange={(checked) =>
                                                                                 handleSelectOne(guard._id, !!checked)
                                                                              }
                                                                              disabled={payslipReleased}
                                                                              className={
                                                                                 payslipReleased ? "opacity-50" : ""
                                                                              }
                                                                           />
                                                                        ) : null}
                                                                     </div>
                                                                  </TD>
                                                               )}

                                                            <TD
                                                               className={`align-top px-4 max-w-0 ${
                                                                  payslipReleased ? "text-gray-500" : ""
                                                               }`}
                                                            >
                                                               <div className="h-10 flex items-center min-w-0">
                                                                  <TableTruncatedCell value={guard?.name} />
                                                               </div>
                                                            </TD>
                                                            <TD
                                                               className={`align-top px-4 max-w-0 ${
                                                                  payslipReleased ? "text-gray-500" : ""
                                                               }`}
                                                            >
                                                               <div className="h-10 flex items-center min-w-0">
                                                                  <TableTruncatedCell value={guard?.email} />
                                                               </div>
                                                            </TD>

                                                            <TD className="align-top px-4">
                                                               <Input
                                                                  type="text"
                                                                  value={guardValues.bonus || ""}
                                                                  onChange={(e) =>
                                                                     handleFieldChange(
                                                                        guard._id,
                                                                        "bonus",
                                                                        e.target.value
                                                                     )
                                                                  }
                                                                  placeholder={t("bank_details.enter_bonus")}
                                                                  disabled={isDisabled}
                                                                  className={`w-full ${isDisabled ? "opacity-50" : ""}`}
                                                               />
                                                            </TD>

                                                            <TD className="align-top px-4">
                                                               <div className="w-full">
                                                                  <Input
                                                                     type="text"
                                                                     value={guardValues.bonusNote || ""}
                                                                     maxLength={200}
                                                                     onChange={(e) => {
                                                                        const nextNote = e.target.value;
                                                                        setFieldValue(
                                                                           `${guard._id}.bonusNote`,
                                                                           nextNote
                                                                        );
                                                                        const bonusAmount = toAmount(
                                                                           values[guard._id]?.bonus
                                                                        );
                                                                        if (
                                                                           bonusAmount > 0 &&
                                                                           nextNote.trim().length >= 2
                                                                        ) {
                                                                           clearBonusNoteIssue(guard._id);
                                                                        }
                                                                     }}
                                                                     placeholder={t("bank_details.enter_bonus_note")}
                                                                     disabled={isDisabled}
                                                                     className={`w-full ${isDisabled ? "opacity-50" : ""}`}
                                                                  />
                                                                  <p
                                                                     className={`text-xs mt-1 min-h-4 ${
                                                                        bonusNoteError
                                                                           ? "text-red-600"
                                                                           : "text-transparent"
                                                                     }`}
                                                                  >
                                                                     {bonusNoteError || "\u00A0"}
                                                                  </p>
                                                               </div>
                                                            </TD>

                                                            <TD className="align-top px-4">
                                                               <div className="h-10 flex items-center text-sm text-muted-foreground tabular-nums">
                                                                  {formatAppCurrency(
                                                                     Number(
                                                                        guardValues.penaltyDeductions === "" ||
                                                                           guardValues.penaltyDeductions == null
                                                                           ? 0
                                                                           : guardValues.penaltyDeductions
                                                                     ).toFixed(2)
                                                                  )}
                                                               </div>
                                                            </TD>
                                                            <TD className="align-top px-4 whitespace-nowrap">
                                                               <div className="h-10 flex items-center tabular-nums">
                                                                  {formatAppCurrency(
                                                                     computeNetPay(
                                                                        guard,
                                                                        guardValues.bonus,
                                                                        guardValues.penaltyDeductions
                                                                     ).toFixed(2)
                                                                  )}
                                                               </div>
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
                                    </FormikProvider>
                                 )}
                              </div>

                              {guardData && guardData.length > 0 && (
                                 <div className="flex items-center justify-between py-3 border-t mt-2">
                                    <div className="flex items-center gap-2">
                                       <span className="text-sm text-gray-600">
                                          {t("common.rows_per_page") || "Rows per page"}
                                       </span>
                                       <Select
                                          onValueChange={(value) => handleLimitChange(Number(value))}
                                          value={String(limit)}
                                       >
                                          <SelectTrigger className="w-[100px]">
                                             <SelectValue placeholder={String(limit)} />
                                          </SelectTrigger>
                                          <SelectContent>
                                             <SelectItem value="3">3</SelectItem>
                                             <SelectItem value="10">10</SelectItem>
                                             <SelectItem value="20">20</SelectItem>
                                             <SelectItem value="30">30</SelectItem>
                                             <SelectItem value="40">40</SelectItem>
                                             <SelectItem value="50">50</SelectItem>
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
   );
};

export default BonusOvertimeModal;
