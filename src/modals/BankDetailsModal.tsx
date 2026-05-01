"use client";

import React, { useState, useMemo } from "react";
import { Dialog, DialogBackdrop, DialogPanel } from "@headlessui/react";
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
import { payrollGuardList, updateMultipleBankDetails } from "@/actions/payrollAction";
import { handleApiError } from "@/lib/validation";
import { toast } from "react-toastify";
import { useFormik, FormikProvider } from "formik";
import { Loader, X } from "lucide-react";
import { backDetailsUpdateValidationSchema } from "@/validation/validations";
import { SearchInput } from "@/components/ui/search-input";
import moment from "moment";
import { formatYear } from "@/utils/numeralUtils";

interface BankDetailsModalProps {
   isOpen: boolean;
   onClose: () => void;
   selectedYear: number;
   selectedMonth: number;
   t: (key: string) => string;
}

interface GuardBankDetails {
   guardId: string;
   accountNumber: string;
   accountHolderName: string;
   bankName: string;
   swiftCode?: string;
}

const BankDetailModal: React.FC<BankDetailsModalProps> = ({ isOpen, onClose, selectedYear, selectedMonth, t }) => {
   const [searchText, setSearchText] = useState("");
   const [currentPage, setCurrentPage] = useState(1);
   const [limit, setLimit] = useState(10);
   const [total, setTotal] = useState(0);
   const [selected, setSelected] = useState<string[]>([]);
   const [selectAll, setSelectAll] = useState(false);
   const [btnLoading, setBtnLoading] = useState(false);
   const schema = backDetailsUpdateValidationSchema(t);

   // Fetch guard list
   // const {
   //     data: guardData,
   //     isFetching,
   //     refetch,
   // } = useQuery(
   //     useMemo(() => ["bank-payroll-list", currentPage, limit], [currentPage, limit]),
   //     async () => {
   //         const params = {
   //             search: searchText,
   //             page: currentPage,
   //             limit,
   //         }
   //         const response = await getPayrollList(params)
   //         setTotal(response.meta?.total || 0)
   //         return response.data || []
   //     },
   //     {
   //         enabled: isOpen,
   //         refetchOnWindowFocus: false,
   //         keepPreviousData: true,
   //     },
   // )

   // Fetch guard list
   const {
      data: guardData,
      isFetching,
      refetch,
   } = useQuery(
      useMemo(
         () => ["payroll-guard-list", currentPage, limit, selectedMonth, selectedYear],
         [currentPage, limit, selectedMonth, selectedYear]
      ),
      async () => {
         const params = {
            search: searchText,
            page: currentPage,
            limit,
            month: selectedMonth,
            year: selectedYear,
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

   const isEnablePayslip = guardData?.filter((data: any) => data.payslipReleased == false);

   const { mutateAsync: updateMultipleBankDetailsApi } = useMutation(
      async (data: any) => {
         return await updateMultipleBankDetails(data);
      },
      {
         onSuccess: (data) => {
            const errorStatus = data?.status;
            if (errorStatus == 2) {
               handleApiError(data?.error, setFieldError);
            } else {
               const message = data?.message;
               toast.success(message);
               refetch();
               setSelected([]);
               setSelectAll(false);
            }
            setBtnLoading(false);
         },
         onError: (error) => {
            setBtnLoading(false);
         },
      }
   );

   // Initialize form with guard data
   const initialValues = useMemo(() => {
      const guardValues: { [key: string]: GuardBankDetails } = {};

      if (guardData && guardData.length > 0) {
         guardData.forEach((guard: any) => {
            guardValues[guard._id] = {
               guardId: guard?._id,
               accountNumber: guard?.bankDetails?.accountNumber || "",
               accountHolderName: guard?.bankDetails?.accountHolderName || "",
               bankName: guard?.bankDetails?.bankName || "",
               swiftCode: guard?.bankDetails?.swiftCode || "",
            };
         });
      }

      return guardValues;
   }, [guardData]);

   // Custom validation function that transforms data for Zod validation
   const validateForm = (values: typeof initialValues) => {
      // Only validate selected guards
      const selectedGuardData = selected.map((guardId) => values[guardId]).filter(Boolean);

      // If no guards are selected, return no errors
      if (selectedGuardData.length === 0) {
         return {};
      }

      const transformedData = {
         guards: selectedGuardData,
      };

      try {
         schema.parse(transformedData);
         return {};
      } catch (error: any) {
         const errors: any = {};

         if (error.errors) {
            error.errors.forEach((err: any) => {
               const path = err.path;
               if (path.length >= 3 && path[0] === "guards") {
                  const guardIndex = path[1];
                  const fieldName = path[2];
                  const guardId = selected[guardIndex];

                  if (guardId) {
                     if (!errors[guardId]) {
                        errors[guardId] = {};
                     }
                     errors[guardId][fieldName] = err.message;
                  }
               }
            });
         }

         return errors;
      }
   };

   const formik = useFormik({
      enableReinitialize: true,
      initialValues,
      validateOnBlur: false,
      validate: validateForm,
      onSubmit: async (values) => {
         setBtnLoading(true);
         try {
            // Filter only selected guards and prepare payload
            const selectedGuardData = selected.map((guardId) => values[guardId]).filter(Boolean);

            const payload = {
               guards: selectedGuardData,
               month: selectedMonth,
               year: selectedYear,
            };

            await updateMultipleBankDetailsApi(payload);
         } catch (error) {
            setBtnLoading(false);
         }
      },
   });

   const { handleSubmit, setFieldError, setFieldValue, values, errors, resetForm, setErrors } = formik;

   const getFieldError = (guardId: string, fieldName: string) => {
      return errors[guardId]?.[fieldName as keyof GuardBankDetails];
   };

   // Total count for pagination
   const totalPages = useMemo(() => Math.ceil(total / limit), [total, limit]);

   const handlePageChange = (page: number) => {
      setCurrentPage(page);
   };

   const handleLimitChange = (limit: number) => {
      setLimit(+limit);
   };

   // Handle search
   const handleSearch = () => {
      setCurrentPage(1);
      refetch();
   };

   // Handle select all
   const handleSelectAll = (checked: boolean) => {
      setSelectAll(checked);
      if (checked && guardData) {
         // Only select guards where payslipReleased is false
         const eligibleGuards = guardData.filter((g: any) => !g.payslipReleased);
         setSelected(eligibleGuards.map((g: any) => g._id));
         setSelectAll(eligibleGuards.length === guardData.filter((g: any) => !g.payslipReleased).length);
      } else {
         setSelected([]);
         setSelectAll(false);
         // Clear all errors when unselecting all
         setErrors({});

         // Reset all values to original
         guardData?.forEach((guard: any) => {
            setFieldValue(`${guard._id}.accountHolderName`, guard.bankDetails?.accountHolderName || "");
            setFieldValue(`${guard._id}.accountNumber`, guard.bankDetails?.accountNumber || "");
            setFieldValue(`${guard._id}.bankName`, guard.bankDetails?.bankName || "");
            setFieldValue(`${guard._id}.swiftCode`, guard.bankDetails?.swiftCode || "");
         });
      }
   };

   // Handle select one - Fixed version
   const handleSelectOne = (id: string, checked: boolean) => {
      if (checked) {
         setSelected((prev) => [...prev, id]);
      } else {
         // When unchecking:
         setSelected((prev) => prev.filter((sid) => sid !== id));

         // Clear errors for this specific guard by creating a new errors object without this guard's errors
         const newErrors = { ...errors };
         if (newErrors[id]) {
            delete newErrors[id];
         }
         // Force update the errors state
         setErrors(newErrors);

         // Reset the form values for this guard to their original state
         const guard = guardData?.find((g: any) => g._id === id);
         if (guard) {
            setFieldValue(`${id}.accountHolderName`, guard.bankDetails?.accountHolderName || "");
            setFieldValue(`${id}.accountNumber`, guard.bankDetails?.accountNumber || "");
            setFieldValue(`${id}.bankName`, guard.bankDetails?.bankName || "");
            setFieldValue(`${id}.swiftCode`, guard.bankDetails?.swiftCode || "");
         }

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

   // Handle field changes
   const handleFieldChange = (guardId: string, field: keyof GuardBankDetails, value: string) => {
      setFieldValue(`${guardId}.${field}`, value);

      // Clear the specific field error when user starts typing
      if (errors[guardId]?.[field]) {
         const newErrors = { ...errors };
         if (newErrors[guardId]) {
            delete newErrors[guardId][field];
            // If no more errors for this guard, remove the guard from errors
            if (Object.keys(newErrors[guardId]).length === 0) {
               delete newErrors[guardId];
            }
         }
         setErrors(newErrors);
      }
   };

   const isFieldDisabled = (guardId: string) => {
      const isSelected = selected.includes(guardId);
      const guard = guardData?.find((g: any) => g._id === guardId);
      const payslipReleased = guard?.payslipReleased || false;

      return !isSelected || payslipReleased;
   };

   const handleClose = () => {
      onClose();
      resetForm();
      setSelected([]);
      setSelectAll(false);
      setBtnLoading(false);
      setSearchText("");
   };

   useHeadlessDialogEscapeClose(isOpen, handleClose);

   return (
      <Dialog open={isOpen} onClose={() => { }} as="div" className="relative z-20 focus:outline-none">
         <DialogBackdrop className="fixed inset-0 bg-black/60" />
         <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
            <div className="flex items-center justify-center">
               <DialogPanel className="w-screen h-screen shadow-lg bg-white dark:bg-[#050505] backdrop-blur-2xl">
                  <Card className="mb-6 border-0">
                     <CardHeader className="flex-row justify-between items-center space-y-0 flex-wrap gap-4">
                        <CardTitle>
                           {t("bank_details.bank_details")} -{" "}
                           {moment()
                              .month(selectedMonth - 1)
                              .format("MMMM")}
                           , {formatYear(selectedYear)}
                        </CardTitle>
                        <Button
                           onClick={handleClose}
                           variant="outline"
                           className="absolute end-4 top-4 w-8 h-8 p-0 rounded-lg bg-transparent"
                        >
                           <X className="h-4 w-4" />
                        </Button>
                     </CardHeader>
                     <div className="p-4 xl:p-6">
                        <Card className="max-h-[calc(100vh-89px)] xl:max-h-[calc(100vh-121px)] overflow-y-hidden">
                           <div className="flex gap-2 p-4 xl:px-6 justify-between items-center">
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
                                          {t("auth.save")}
                                       </Button>
                                    )}
                                 </FormikProvider>
                              </div>
                              <div className="flex items-center gap-2 py-2">
                                 <SearchInput
                                    placeholder={t("common.search")}
                                    value={searchText}
                                    onChange={setSearchText}
                                    onSearch={handleSearch}
                                    className="w-60"
                                    onClear={() => {
                                       setSearchText("");
                                       setCurrentPage(1);
                                       setTimeout(() => {
                                          refetch();
                                       }, 0);
                                    }}
                                 />
                              </div>
                           </div>
                           <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
                              <div className="w-full">
                                 <div className="mb-4">
                                    {isFetching ? (
                                       <Loading2 />
                                    ) : (
                                       <FormikProvider value={formik}>
                                          <div className="max-h-[calc(100vh-250px)] xl:max-h-[calc(100vh-300px)] overflow-y-auto">
                                             <Table>
                                                <THead>
                                                   <TR>
                                                      {guardData &&
                                                         guardData.length > 0 &&
                                                         isEnablePayslip.length > 0 && (
                                                            <TH>
                                                               <Checkbox
                                                                  checked={selectAll}
                                                                  onCheckedChange={handleSelectAll}
                                                                  className="ml-1.5"
                                                               />
                                                            </TH>
                                                         )}
                                                      <TH>{t("guard_module.guard_name")}</TH>
                                                      <TH>{t("guard_module.guard_email")}</TH>
                                                      <TH>{t("bank_details.account_holder_name")}</TH>
                                                      <TH>{t("bank_details.account_number")}</TH>
                                                      <TH>{t("bank_details.bank_name")}</TH>
                                                      <TH>{t("bank_details.swift_code")}</TH>
                                                   </TR>
                                                </THead>
                                                <TBody>
                                                   {guardData && guardData.length > 0 ? (
                                                      guardData.map((guard: any, index: number) => {
                                                         const isSelected = selected.includes(guard._id);
                                                         const guardValues = values[guard._id] || {};
                                                         const payslipReleased = guard.payslipReleased || false; // Get from API data
                                                         const isDisabled = isFieldDisabled(guard._id);

                                                         return (
                                                            <TR key={guard._id}>
                                                               {guardData &&
                                                                  guardData.length > 0 &&
                                                                  isEnablePayslip.length > 0 && (
                                                                     <TD>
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
                                                                     </TD>
                                                                  )}
                                                               <TD className={payslipReleased ? "text-gray-500" : ""}>
                                                                  {guard?.name ?? "-"}
                                                               </TD>
                                                               <TD className={payslipReleased ? "text-gray-500" : ""}>
                                                                  {guard?.email ?? "-"}
                                                               </TD>
                                                               <TD>
                                                                  <div>
                                                                     <Input
                                                                        value={guardValues.accountHolderName || ""}
                                                                        onChange={(e) =>
                                                                           handleFieldChange(
                                                                              guard._id,
                                                                              "accountHolderName",
                                                                              e.target.value
                                                                           )
                                                                        }
                                                                        placeholder={t(
                                                                           "bank_details.enter_account_holder_name"
                                                                        )}
                                                                        disabled={isDisabled}
                                                                        className={`${isDisabled ? "opacity-50" : ""}`}
                                                                        // disabled={!isSelected}
                                                                        // className={`${!isSelected ? "opacity-50" : ""} ${getFieldError(guard._id, "accountHolderName") ? "border-red-500" : ""}`}
                                                                        onKeyDown={(e) => {
                                                                           const allowedRegex = /^[a-zA-Z ]$/;
                                                                           if (
                                                                              e.key.length === 1 &&
                                                                              !allowedRegex.test(e.key)
                                                                           ) {
                                                                              e.preventDefault();
                                                                           }
                                                                        }}
                                                                     />
                                                                     {isSelected &&
                                                                        getFieldError(
                                                                           guard._id,
                                                                           "accountHolderName"
                                                                        ) && (
                                                                           <span className="pt-1 text-red-600 text-sm block">
                                                                              {getFieldError(
                                                                                 guard._id,
                                                                                 "accountHolderName"
                                                                              )}
                                                                           </span>
                                                                        )}
                                                                  </div>
                                                               </TD>
                                                               <TD>
                                                                  <div>
                                                                     <Input
                                                                        value={guardValues.accountNumber || ""}
                                                                        onChange={(e) =>
                                                                           handleFieldChange(
                                                                              guard._id,
                                                                              "accountNumber",
                                                                              e.target.value
                                                                           )
                                                                        }
                                                                        placeholder={t(
                                                                           "bank_details.enter_account_number"
                                                                        )}
                                                                        disabled={isDisabled}
                                                                        className={`${isDisabled ? "opacity-50" : ""}`}
                                                                        // disabled={!isSelected}
                                                                        // className={`${!isSelected ? "opacity-50" : ""} ${getFieldError(guard._id, "accountNumber") ? "border-red-500" : ""}`}
                                                                        onKeyDown={(e) => {
                                                                           const allowedRegex = /^[a-zA-Z0-9 ]$/;
                                                                           if (
                                                                              e.key.length === 1 &&
                                                                              !allowedRegex.test(e.key)
                                                                           ) {
                                                                              e.preventDefault();
                                                                           }
                                                                        }}
                                                                     />
                                                                     {isSelected &&
                                                                        getFieldError(guard._id, "accountNumber") && (
                                                                           <span className="pt-1 text-red-600 text-sm block">
                                                                              {getFieldError(
                                                                                 guard._id,
                                                                                 "accountNumber"
                                                                              )}
                                                                           </span>
                                                                        )}
                                                                  </div>
                                                               </TD>
                                                               <TD>
                                                                  <div>
                                                                     <Input
                                                                        value={guardValues.bankName || ""}
                                                                        onChange={(e) =>
                                                                           handleFieldChange(
                                                                              guard._id,
                                                                              "bankName",
                                                                              e.target.value
                                                                           )
                                                                        }
                                                                        placeholder={t("bank_details.enter_bank_name")}
                                                                        disabled={isDisabled}
                                                                        className={`${isDisabled ? "opacity-50" : ""}`}
                                                                        // disabled={!isSelected}
                                                                        // className={`${!isSelected ? "opacity-50" : ""} ${getFieldError(guard._id, "bankName") ? "border-red-500" : ""}`}
                                                                        onKeyDown={(e) => {
                                                                           const allowedRegex = /^[a-zA-Z0-9 ]$/;
                                                                           if (
                                                                              e.key.length === 1 &&
                                                                              !allowedRegex.test(e.key)
                                                                           ) {
                                                                              e.preventDefault();
                                                                           }
                                                                        }}
                                                                     />
                                                                     {isSelected &&
                                                                        getFieldError(guard._id, "bankName") && (
                                                                           <span className="pt-1 text-red-600 text-sm block">
                                                                              {getFieldError(guard._id, "bankName")}
                                                                           </span>
                                                                        )}
                                                                  </div>
                                                               </TD>
                                                               <TD>
                                                                  <div>
                                                                     <Input
                                                                        value={guardValues.swiftCode || ""}
                                                                        onChange={(e) =>
                                                                           handleFieldChange(
                                                                              guard._id,
                                                                              "swiftCode",
                                                                              e.target.value
                                                                           )
                                                                        }
                                                                        placeholder={t("bank_details.enter_swift_code")}
                                                                        disabled={isDisabled}
                                                                        className={`${isDisabled ? "opacity-50" : ""}`}
                                                                        // disabled={!isSelected}
                                                                        // className={`${!isSelected ? "opacity-50" : ""} ${getFieldError(guard._id, "swiftCode") ? "border-red-500" : ""}`}
                                                                        onKeyDown={(e) => {
                                                                           const allowedRegex = /^[a-zA-Z0-9 ]$/;
                                                                           if (
                                                                              e.key.length === 1 &&
                                                                              !allowedRegex.test(e.key)
                                                                           ) {
                                                                              e.preventDefault();
                                                                           }
                                                                        }}
                                                                     />
                                                                     {isSelected &&
                                                                        getFieldError(guard._id, "swiftCode") && (
                                                                           <span className="pt-1 text-red-600 text-sm block">
                                                                              {getFieldError(guard._id, "swiftCode")}
                                                                           </span>
                                                                        )}
                                                                  </div>
                                                               </TD>
                                                            </TR>
                                                         );
                                                      })
                                                   ) : (
                                                      <TR>
                                                         <TD colSpan={6} className="h-24 text-center">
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
                                    <div className="flex items-center justify-between px-4 py-2 border-t">
                                       <div className="flex items-center gap-2">
                                          <span className="text-sm text-gray-600">
                                             {t("common.rows_per_page") || "Rows per page"}
                                          </span>
                                          <Select
                                             onValueChange={(value) => handleLimitChange(Number(value))}
                                             defaultValue={String(limit)}
                                          >
                                             <SelectTrigger className="w-[100px]">
                                                <SelectValue placeholder={String(limit)} />
                                             </SelectTrigger>
                                             <SelectContent>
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
               </DialogPanel>
            </div>
         </div>
      </Dialog>
   );
};

export default BankDetailModal;
