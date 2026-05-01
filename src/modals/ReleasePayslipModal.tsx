import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { Loader, X } from "lucide-react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { releaseSalaryValidationSchema } from "@/validation/validations";
import { Input } from "@/components/ui/input";
import { releaseSalary } from "@/actions/payrollAction";
import { useMutation, useQueryClient } from "react-query";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { toast } from "react-toastify";

interface ReleasePayslipModalProps {
   isOpen: boolean;
   onClose: () => void;
   initialData: any;
   selectedMonth: string;
   selectedYear: number;
   t: (key: string) => string;
}

const getMonthNumber = (monthName: string): number | null => {
   const monthIndex = [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
   ].indexOf(monthName);

   return monthIndex !== -1 ? monthIndex + 1 : null;
};

const ReleasePayslipModal: React.FC<ReleasePayslipModalProps> = ({
   isOpen,
   onClose,
   initialData,
   selectedMonth,
   selectedYear,
   t,
}) => {
   const releaseSalaryValidation = releaseSalaryValidationSchema(t);

   const presentDaysWage = initialData?.payrollSummary?.presentDaysWage || 0;
   const overTimeWage = initialData?.payrollSetting?.overTimeWage || 0;
   const unpaidLeaveCut = initialData?.payrollSummary?.unpaidLeaveCut || 0;
   const taxAmount = initialData?.payrollSummary?.taxAmount || 0;

   const formik = useFormik({
      enableReinitialize: true,
      initialValues: {
         overtimeMinutes: initialData?.summary?.overtimeMinutes || 0,
         bonus: initialData?.bonus || 0,
         // notes: initialData?.notes || '',
         accountNumber: initialData?.payrollSetting?.bankDetails?.accountNumber || "",
         accountHolderName: initialData?.payrollSetting?.bankDetails?.accountHolderName || "",
         bankName: initialData?.payrollSetting?.bankDetails?.bankName || "",
         swiftCode: initialData?.payrollSetting?.bankDetails?.swiftCode || "",
         // transactionId: '',
      },
      validateOnBlur: false,
      validate: createZodValidator(releaseSalaryValidation),
      onSubmit: async (values) => {
         setBtnLoading(true);
         try {
            // Fix: Create a copy of values and handle empty strings for dates
            const submitValues = {
               ...values,
               bonus: values.bonus || 0,
               overtimeMinutes: values.overtimeMinutes || 0,
            };
            await releaseSalaryApi(submitValues);
         } catch (error) {
            setBtnLoading(false);
         }
      },
   });

   const { values, handleSubmit, handleChange, getFieldProps, setFieldValue, setFieldError } = formik;

   const [btnLoading, setBtnLoading] = useState(false);
   const queryClient = useQueryClient();

   const { mutateAsync: releaseSalaryApi } = useMutation(
      async (data: any) => {
         const response = await releaseSalary({
            guardId: initialData?.guard?._id,
            month: getMonthNumber(selectedMonth),
            year: selectedYear,
            ...data,
         });
         return response;
      },
      {
         onSuccess: async (data: any) => {
            const errorStatus = data?.status;
            if (errorStatus == 2) {
               handleApiError(data?.error, setFieldError);
            } else {
               toast.success(data.message);
               onClose();
               queryClient.invalidateQueries(["monthlySummary"]);
            }
            setBtnLoading(false);
         },
         onError: (error) => {
            setBtnLoading(false);
         },
      }
   );

   const convertMinutesToHours = (minutes?: number) => {
      if (!minutes || minutes <= 0) return "0 min";
      const hrs = Math.floor(minutes / 60);
      const mins = minutes % 60;
      return `${hrs > 0 ? `${hrs} hr ` : ""}${mins} min`;
   };

   // Live Net Salary calculation
   const hourlyWage = initialData?.payrollSetting?.hourlyWage || 0;
   const overtimeAmount = ((values.overtimeMinutes || 0) * hourlyWage * overTimeWage) / 60 || 0;
   const netSalary = presentDaysWage + overtimeAmount + Number(values.bonus || 0) - unpaidLeaveCut - taxAmount;

   // Helper to show disabled fields
   const DisabledField = ({ label, value, highlight = false }: { label: string; value: any; highlight?: boolean }) => (
      <div className={highlight ? "font-bold text-lg text-green-700" : ""}>
         <label className="block text-xs text-gray-500">{label}</label>
         <Input
            value={value ?? ""}
            disabled
            className={`w-full border rounded p-2 bg-gray-100 text-gray-700 ${highlight ? "border-green-500 bg-green-50" : ""}`}
         />
      </div>
   );

   const limitToTwoDecimalPlaces = (event: React.ChangeEvent<HTMLInputElement>) => {
      const value = event.target.value;
      if (value.includes(".")) {
         const [integerPart, decimalPart] = value.split(".");
         if (decimalPart.length > 2) {
            event.target.value = `${integerPart}.${decimalPart.slice(0, 2)}`;
         }
      }
   };

   useEffect(() => {
      if (isOpen) {
         formik.resetForm();
      }
   }, [isOpen]);

   useHeadlessDialogEscapeClose(isOpen, onClose);

   return (
      <Dialog open={isOpen} onClose={() => {}} as="div" className="relative z-20 focus:outline-none">
         <DialogBackdrop className="fixed inset-0 bg-black/60" />
         <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
            <div className="flex min-h-full items-center justify-center p-4">
               <DialogPanel
                  transition
                  className="w-full max-w-4xl rounded-xl shadow-lg dark:shadow-secondary/30 bg-white dark:bg-[#050505] backdrop-blur-2xl duration-300 ease-out data-[closed]:transform-[scale(95%)] data-[closed]:opacity-0"
               >
                  <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                     <DialogTitle as="h3" className="text-lg font-semibold leading-none tracking-tight text-center">
                        {t("salary.release_salary")}
                     </DialogTitle>
                     <Button
                        onClick={onClose}
                        variant={"outline"}
                        className="absolute right-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg"
                     >
                        <X className="h-3 w-3" />
                     </Button>
                  </div>
                  <div className="dialog-body p-6 pt-0">
                     <FormikProvider value={formik}>
                        <form onSubmit={handleSubmit} className="space-y-4 px-1 py-3">
                           {/* Editable Section */}
                           <div className="mb-2">
                              <h3 className="font-semibold text-base mb-2 text-gray-700">
                                 {t("salary.update_release_salary")}
                              </h3>
                              <div className="grid grid-cols-2 gap-4">
                                 <div>
                                    <label>{t("salary.overtime_minutes")}</label>
                                    <Input
                                       id="overtimeMinutes"
                                       type="number"
                                       placeholder={t("salary.overtime_minutes")}
                                       // {...getFieldProps("overtimeMinutes")}
                                       min={0}
                                       value={values.overtimeMinutes || ""}
                                       onChange={(e) => {
                                          const value = e.target.value;
                                          setFieldValue("overtimeMinutes", value === "" ? 0 : Number(value));
                                       }}
                                       onKeyDown={(e) => {
                                          if (["e", "E", ".", "+", "-"].includes(e.key)) {
                                             e.preventDefault();
                                          }
                                       }}
                                       onInput={(e) => {
                                          const value = e.currentTarget.value;
                                          if (value.length > 5) {
                                             e.currentTarget.value = value.slice(0, 5);
                                          }
                                       }}
                                    />
                                    <ErrorMessage
                                       name="overtimeMinutes"
                                       component="p"
                                       className="text-red-600 text-sm mt-1"
                                    />
                                 </div>
                                 <div>
                                    <label>{t("salary.bonus")}</label>
                                    <Input
                                       id="bonus"
                                       type="number"
                                       placeholder={t("salary.bonus")}
                                       // {...getFieldProps("bonus")}
                                       value={values.bonus || ""}
                                       min={0}
                                       onChange={(e) => {
                                          const value = e.target.value;
                                          setFieldValue("bonus", value === "" ? 0 : Number(value));
                                       }}
                                       onKeyDown={(e) => {
                                          if (["e", "E", "+", "-"].includes(e.key)) {
                                             e.preventDefault();
                                          }
                                       }}
                                       onInput={limitToTwoDecimalPlaces}
                                    />
                                    <ErrorMessage name="bonus" component="p" className="text-red-600 text-sm mt-1" />
                                 </div>
                                 <div>
                                    <label>{t("salary.account_number")}</label>
                                    <Input
                                       id="accountNumber"
                                       type="text"
                                       placeholder={t("salary.account_number")}
                                       {...getFieldProps("accountNumber")}
                                    />
                                    <ErrorMessage
                                       name="accountNumber"
                                       component="p"
                                       className="text-red-600 text-sm mt-1"
                                    />
                                 </div>
                                 <div>
                                    <label>{t("salary.account_holder_name")}</label>
                                    <Input
                                       id="accountHolderName"
                                       type="text"
                                       placeholder={t("salary.account_holder_name")}
                                       {...getFieldProps("accountHolderName")}
                                    />
                                    <ErrorMessage
                                       name="accountHolderName"
                                       component="p"
                                       className="text-red-600 text-sm mt-1"
                                    />
                                 </div>
                                 <div>
                                    <label>{t("salary.bank_name")}</label>
                                    <Input
                                       id="bankName"
                                       type="text"
                                       placeholder={t("salary.bank_name")}
                                       {...getFieldProps("bankName")}
                                    />
                                    <ErrorMessage name="bankName" component="p" className="text-red-600 text-sm mt-1" />
                                 </div>
                                 <div>
                                    <label>{t("salary.swift_code")}</label>
                                    <Input
                                       id="swiftCode"
                                       type="text"
                                       placeholder={t("salary.swift_code")}
                                       {...getFieldProps("swiftCode")}
                                    />
                                    <ErrorMessage
                                       name="swiftCode"
                                       component="p"
                                       className="text-red-600 text-sm mt-1"
                                    />
                                 </div>
                              </div>
                           </div>
                           {/* Summary Section */}
                           <div className="mb-2">
                              <h3 className="font-semibold text-base mb-2 text-gray-700">{t("salary.summary")}</h3>
                              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                                 <DisabledField
                                    label={t("salary.total_gross_hours")}
                                    value={convertMinutesToHours(initialData?.summary?.totalGrossMinutes)}
                                 />
                                 <DisabledField
                                    label={t("salary.total_effective_hours")}
                                    value={convertMinutesToHours(initialData?.summary?.totalEffectiveMinutes)}
                                 />
                                 <DisabledField
                                    label={t("salary.overtime_hours")}
                                    value={convertMinutesToHours(values.overtimeMinutes)}
                                 />
                                 <DisabledField
                                    label={t("salary.total_working_days")}
                                    value={initialData?.summary?.totalWorkingDays}
                                 />
                                 <DisabledField
                                    label={t("salary.total_present_days")}
                                    value={initialData?.summary?.totalPresentDays}
                                 />
                                 <DisabledField
                                    label={t("salary.total_leaves")}
                                    value={initialData?.summary?.totalLeaves}
                                 />
                                 <DisabledField
                                    label={t("salary.total_holidays")}
                                    value={initialData?.summary?.totalHolidays}
                                 />
                              </div>
                           </div>
                           {/* Earnings Section */}
                           <div className="mb-2">
                              <h3 className="font-semibold text-base mb-2 text-gray-700">{t("salary.earnings")}</h3>
                              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                                 <DisabledField label={t("salary.present_days_wage")} value={presentDaysWage} />
                                 <DisabledField label={t("salary.overtime_wage")} value={overTimeWage} />
                                 <DisabledField
                                    label={t("salary.hourly_wage")}
                                    value={initialData?.payrollSetting?.hourlyWage}
                                 />
                                 <DisabledField label={t("salary.overtime_amount")} value={overtimeAmount.toFixed(2)} />
                                 <DisabledField label={t("salary.unpaid_leave_cut")} value={unpaidLeaveCut} />
                                 {/* <DisabledField label="Tax Amount" value={taxAmount} /> */}
                                 <DisabledField label={t("salary.bonus")} value={values.bonus ? values.bonus : 0} />
                                 <DisabledField
                                    label={t("salary.basic_wage")}
                                    value={initialData?.payrollSetting?.basicWage}
                                 />
                                 <DisabledField
                                    label={t("salary.gross_wage")}
                                    value={initialData?.payrollSetting?.grossWage}
                                 />
                                 <DisabledField
                                    label={t("salary.net_wage")}
                                    value={initialData?.payrollSetting?.netWage}
                                 />
                                 <DisabledField label={t("salary.net_salary")} value={netSalary.toFixed(2)} highlight />
                              </div>
                           </div>
                           <div className="flex justify-end gap-2 mt-4">
                              <Button type="button" onClick={onClose} variant="secondary">
                                 Cancel
                              </Button>
                              <Button disabled={btnLoading} type="submit">
                                 {btnLoading ? <Loader /> : t("salary.release_salary")}
                              </Button>
                           </div>
                        </form>
                     </FormikProvider>
                  </div>
               </DialogPanel>
            </div>
         </div>
      </Dialog>
   );
};

export default ReleasePayslipModal;
