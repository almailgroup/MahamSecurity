"use client";

import React, { useState, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem, SelectGroup } from "@/components/ui/select";
import PaginationCard from "@/components/common/PaginationCard";
import { Checkbox } from "@/components/ui/checkbox";
import { useMutation, useQuery } from "react-query";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import Loading2 from "@/components/common/loader2";
import { handleApiError } from "@/lib/validation";
import { toast } from "react-toastify";
import { useFormik, FormikProvider } from "formik";
import { Check, Loader, X } from "lucide-react";
import {
   approveRejectLeave,
   bulkApprovedRejectLeave,
   LeaveEntry,
   leaveList,
   LeavePayload,
} from "@/actions/leaveAction";
import { Badge } from "@/components/ui/badge";
import moment from "moment";
import { TooltipProvider, Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import Swal from "sweetalert2";
import { fireSwal } from "@/lib/swal";
import LeaveRejectedModal from "./LeaveRejectModal";
import { buckLeaveUpdateValidationSchema } from "@/validation/validations";
import { SearchInput } from "@/components/ui/search-input";
import { formatYear } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { getLeaveDurationSummary } from "@/helpers/leaveDurationHelper";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";

interface BonusModalProps {
   isOpen: boolean;
   onClose: () => void;
   selectedYear: number;
   selectedMonth: number;
   assigneeUserType?: number;
   t: (key: string) => string;
}

const LeaveApproveRejectModal: React.FC<BonusModalProps> = ({ isOpen, onClose, selectedYear, selectedMonth, assigneeUserType, t }) => {
   const [searchText, setSearchText] = useState("");
   const [currentPage, setCurrentPage] = useState(1);
   const [limit, setLimit] = useState(10);
   const [total, setTotal] = useState(0);
   const [selected, setSelected] = useState<string[]>([]);
   const [selectAll, setSelectAll] = useState(false);
   const [btnLoading, setBtnLoading] = useState(false);
   const useStore = useAuthStore();
   const { adminData } = useStore();
   const companyTimezone = adminData?.attendanceTimezone;
   const [openModal, setOpenModal] = useState(false);
   const [editData, setEditData] = useState<LeavePayload | null>(null);
   const [actionType, setActionType] = useState<"approve" | "reject" | null>(null);
   const schema = buckLeaveUpdateValidationSchema(t);
   const [filterOption, setFilterOption] = useState("");
   const [rejectReasons, setRejectReasons] = useState<{ [key: string]: string }>({});

   // Fetch guard list
   const {
      data: guardData,
      isLoading,
      refetch,
   } = useQuery(
      useMemo(
         () => ["bulk-leave-list", currentPage, limit, selectedMonth, selectedYear, filterOption, assigneeUserType],
         [currentPage, limit, selectedMonth, selectedYear, filterOption, assigneeUserType]
      ),
      async () => {
         const startDate = moment(`${selectedYear}-${selectedMonth}`, "YYYY-M").startOf("month").format("YYYY-MM-DD");
         const endDate = moment(`${selectedYear}-${selectedMonth}`, "YYYY-M").endOf("month").format("YYYY-MM-DD");
         const params = {
            search: searchText,
            page: currentPage,
            limit,
            status: filterOption,
            startDate,
            endDate,
            isPermission: true,
            isAll: false,
            assigneeUserType,
         };
         const response = await leaveList(params);
         setTotal(response.meta?.total || 0);
         return response.data || [];
      },
      {
         enabled: isOpen,
         refetchOnWindowFocus: false,
         keepPreviousData: true,
      }
   );
   const pendingLeave = guardData?.filter((data: any) => data.status == 1);

   const { mutateAsync: bulkApprovedRejectLeaveApi } = useMutation(
      async (data: any) => {
         return await bulkApprovedRejectLeave(data);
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
            setActionType(null);
         },
         onError: (error) => {
            setBtnLoading(false);
            setActionType(null);
         },
      }
   );

   // Initialize form with guard data
   const initialValues = useMemo(() => {
      const guardValues: { [key: string]: LeaveEntry } = {};

      if (guardData && guardData.length > 0) {
         guardData.forEach((guard: any) => {
            guardValues[guard._id] = {
               leaveId: guard?._id,
               status: guard?.status || 0,
               rejectionReason: guard?.rejectionReason || "",
            };
         });
      }

      return guardValues;
   }, [guardData]);

   const validateForm = (values: typeof initialValues) => {
      // Transform the form values to match the schema structure
      const selectedGuardData = selected.map((guardId) => values[guardId]).filter(Boolean);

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
               if (path.length >= 3 && path[0] === "leaves") {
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

         // Additional validation for rejection reasons when rejecting
         if (actionType === "reject") {
            selected.forEach((guardId) => {
               const guardValues = values[guardId];
               if (!guardValues?.rejectionReason || guardValues.rejectionReason.trim() === "") {
                  if (!errors[guardId]) {
                     errors[guardId] = {};
                  }
                  errors[guardId].rejectionReason =
                     t("leave.rejection_reason_required") || "Rejection reason is required";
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
               leaves: selectedGuardData,
            };
            await bulkApprovedRejectLeaveApi(payload);
         } catch (error) {
            setBtnLoading(false);
            setActionType(null);
         }
      },
   });

   const { handleSubmit, setFieldError, setFieldValue, values, errors, resetForm } = formik;

   // Handle Approve - Status 2
   const handleApprove = async () => {
      if (selected.length === 0) return;

      const confirmed = await fireSwal({
         title: t("leave.approveConfirmTitle"),
         text: t("leave.approveConfirmText"),
         icon: "warning",
         showCancelButton: true,
         confirmButtonColor: "#3085d6",
         cancelButtonColor: "#d33",
         confirmButtonText: t("common.yes"),
         cancelButtonText: t("common.cancel"),
         showLoaderOnConfirm: true,
         preConfirm: async () => {
            setActionType("approve");
            setBtnLoading(true);

            try {
               const selectedGuardData = selected.map((guardId) => ({
                  leaveId: guardId,
                  status: 2,
               }));

               const response = await bulkApprovedRejectLeave({
                  leaves: selectedGuardData,
               });

               if (response?.status == 2) {
                  await fireSwal({
                     icon: "error",
                     title: t("common.error"),
                     text: response.error?.error || t("leave.failedToApprove"),
                  });
                  setBtnLoading(false);
                  setActionType(null);
                  return false;
               }

               toast.success(response?.message || t("leave.approveSuccess"));
               refetch();
               setSelected([]);
               setSelectAll(false);
               setBtnLoading(false);
               setActionType(null);
               return true;
            } catch (error: any) {
               await fireSwal({
                  icon: "error",
                  title: t("common.error"),
                  text: error.message || t("leave.failedToApprove"),
               });
               setBtnLoading(false);
               setActionType(null);
               return false;
            }
         },
         allowOutsideClick: () => !Swal.isLoading(),
      });

      if (!confirmed.isConfirmed) {
         setBtnLoading(false);
         setActionType(null);
      }
   };

   // Handle Reject - Status 3 with rejection reason validation
   const handleReject = async () => {
      if (selected.length === 0) return;

      // Validate that all selected items have rejection reasons
      const missingReasons = selected.filter((guardId) => {
         const guardValues = values[guardId];
         return !guardValues?.rejectionReason || guardValues.rejectionReason.trim() === "";
      });

      if (missingReasons.length > 0) {
         toast.error(t("leave.rejectionreason_required"));
         return;
      }

      const confirmed = await fireSwal({
         title: t("leave.rejectConfirmTitle"),
         text: t("leave.rejectConfirmText"),
         icon: "warning",
         showCancelButton: true,
         confirmButtonColor: "#d33",
         cancelButtonColor: "#6c757d",
         confirmButtonText: t("common.yes"),
         cancelButtonText: t("common.cancel"),
         showLoaderOnConfirm: true,
         preConfirm: async () => {
            setActionType("reject");
            setBtnLoading(true);

            try {
               const selectedGuardData = selected.map((guardId) => {
                  const guardValues = values[guardId];
                  return {
                     leaveId: guardId,
                     status: 3,
                     rejectionReason: guardValues?.rejectionReason || "",
                  };
               });

               const response = await bulkApprovedRejectLeave({
                  leaves: selectedGuardData,
               });

               if (response?.status == 2) {
                  await fireSwal({
                     icon: "error",
                     title: t("common.error"),
                     text: response.error?.error || t("leave.failedToReject"),
                  });
                  setBtnLoading(false);
                  setActionType(null);
                  return false;
               }

               toast.success(response?.message || t("leave.rejectSuccess"));
               refetch();
               setSelected([]);
               setSelectAll(false);
               setBtnLoading(false);
               setActionType(null);
               return true;
            } catch (error: any) {
               await fireSwal({
                  icon: "error",
                  title: t("common.error"),
                  text: error.message || t("leave.failedToReject"),
               });
               setBtnLoading(false);
               setActionType(null);
               return false;
            }
         },
         allowOutsideClick: () => !Swal.isLoading(),
      });

      if (!confirmed.isConfirmed) {
         setBtnLoading(false);
         setActionType(null);
      }
   };

   // Also update the handleSelectAll function to only select guards with status 1:
   const handleSelectAll = (checked: boolean) => {
      setSelectAll(checked);
      if (checked && guardData) {
         // Only select guards with status 1
         const status1Guards = guardData.filter((g: any) => g.status === 1).map((g: any) => g._id);
         setSelected(status1Guards);
      } else {
         setSelected([]);
      }
   };

   // Handle select one
   const handleSelectOne = (id: string, checked: boolean) => {
      if (checked) {
         setSelected((prev) => [...prev, id]);
      } else {
         setSelected((prev) => prev.filter((sid) => sid !== id));
      }
   };

   // Update the selectAll effect to only consider status 1 guards:
   React.useEffect(() => {
      if (guardData && guardData.length > 0) {
         const status1Guards = guardData.filter((g: any) => g.status === 1);
         if (status1Guards.length > 0) {
            setSelectAll(
               selected.length === status1Guards.length && status1Guards.every((g: any) => selected.includes(g._id))
            );
         } else {
            setSelectAll(false);
         }
      } else {
         setSelectAll(false);
      }
   }, [selected, guardData]);

   // approve leave
   const handleLeaveApprovedData = async (data: LeavePayload) => {
      let approvalAttempted = false;
      const confirmed = await fireSwal({
         title: t("leave.approveConfirmTitle"),
         text: t("leave.approveConfirmText"),
         icon: "warning",
         showCancelButton: true,
         confirmButtonColor: "#3085d6",
         cancelButtonColor: "#d33",
         confirmButtonText: t("common.yes"),
         cancelButtonText: t("common.cancel"),
         showLoaderOnConfirm: true,
         preConfirm: async () => {
            approvalAttempted = true;
            try {
               const response = await approveRejectLeave({ leaveId: data?._id, status: 2 });
               if (response.status == 2) {
                  await fireSwal({
                     icon: "error",
                     title: t("common.error"),
                     text:
                        response.error?.error ||
                        response.error?.message ||
                        t("leave.failedToApprove"),
                  });
                  return false;
               }

               toast.success(response.message || t("leave.approveSuccess"));
               return true;
            } catch (error: any) {
               await fireSwal({
                  icon: "error",
                  title: t("common.error"),
                  text: error.message || t("leave.failedToApprove"),
               });
               return false;
            }
         },
         allowOutsideClick: () => !Swal.isLoading(),
      });

      if (confirmed.isConfirmed || approvalAttempted) {
         refetch();
      }
   };

   const handleFieldChange = (guardId: string, field: keyof LeaveEntry, value: string) => {
      setFieldValue(`${guardId}.${field}`, value);
   };

   const getFieldError = (guardId: string, fieldName: string) => {
      return errors[guardId]?.[fieldName as keyof LeaveEntry];
   };

   const handleRejectData = (data: LeavePayload) => {
      setEditData(data);
      setOpenModal(true);
   };
   const handleModalClose = () => {
      setOpenModal(false);
      setEditData(null);
   };

   // Total count for pagination
   const totalPages = useMemo(() => Math.ceil(total / limit), [total, limit]);

   const handlePageChange = (page: number) => {
      setCurrentPage(page);
   };

   const handleLimitChange = (limit: Number) => {
      setLimit(+limit);
   };
   // Handle search
   const handleSearchTransaction = () => {
      setCurrentPage(1);
      refetch();
   };

   const handleClose = () => {
      onClose();
      resetForm();
      setSelected([]);
      setSelectAll(false);
      setBtnLoading(false);
      setActionType(null);
      setSearchText("");
      setCurrentPage(1);
   };

   useHeadlessDialogEscapeClose(isOpen, handleClose);

   return (
      <Dialog
         open={isOpen}
         onOpenChange={v => { if (!v) { handleClose(); } }}>
            <DialogContent
               className="max-w-[100vw] w-full h-[100vh] !rounded-none border-0 p-0 overflow-hidden flex flex-col"
               onPointerDownOutside={(e) => e.preventDefault()}
               onInteractOutside={(e) => e.preventDefault()}
            >
               <Card className="h-full w-full border-0 shadow-none rounded-none flex flex-col">
                  <CardHeader className="flex-row justify-between items-center space-y-0 flex-wrap gap-4">
                     <CardTitle>
                        {t("leave_type.leave_details_modal")} -{" "}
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
                        <div className="flex gap-2 p-4 xl:px-6 justify-between items-center">
                           <div className="flex items-center gap-2 py-2">
                              <FormikProvider value={formik}>
                                 {selected?.length > 0 && (
                                    <>
                                       <Button
                                          size="sm"
                                          // disabled={selected.length === 0 || btnLoading}
                                          disabled={btnLoading}
                                          onClick={handleApprove}
                                          type="button"
                                          variant="lightSuccess"
                                       >
                                          {btnLoading && actionType === "approve" ? (
                                             <Loader className="w-4 h-4 animate-spin mr-2" />
                                          ) : null}
                                          {t("general_module.approved")}
                                       </Button>
                                       <Button
                                          size="sm"
                                          // disabled={selected.length === 0 || btnLoading}
                                          disabled={btnLoading}
                                          onClick={handleReject}
                                          type="button"
                                          variant="lightDanger"
                                       >
                                          {btnLoading && actionType === "reject" ? (
                                             <Loader className="w-4 h-4 animate-spin mr-2" />
                                          ) : null}
                                          {t("general_module.rejected")}
                                       </Button>
                                    </>
                                 )}
                              </FormikProvider>
                           </div>
                           <div className="flex items-center gap-2 py-2">
                              <Select
                                 value={filterOption}
                                 onValueChange={(value) => {
                                    setFilterOption(value.trim());
                                    setCurrentPage(1);
                                 }}
                              >
                                 <SelectTrigger className="input-class text-muted w-[160px]">
                                    <SelectValue placeholder={t("common.select_status")} />
                                 </SelectTrigger>
                                 <SelectContent>
                                    <SelectGroup>
                                       <SelectItem value=" ">{t("common.all")}</SelectItem>
                                       <SelectItem value="1">{t("leave.pending")}</SelectItem>
                                       <SelectItem value="2">{t("leave.approved")}</SelectItem>
                                       <SelectItem value="3">{t("leave.rejected")}</SelectItem>
                                       <SelectItem value="4">{t("leave.cancelled")}</SelectItem>
                                    </SelectGroup>
                                 </SelectContent>
                              </Select>

                              <SearchInput
                                 placeholder={t("common.search")}
                                 value={searchText}
                                 onChange={setSearchText}
                                 onSearch={handleSearchTransaction}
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
                                 {isLoading ? (
                                    <Loading2 />
                                 ) : (
                                    <FormikProvider value={formik}>
                                       <div className="max-h-[calc(100vh-250px)] xl:max-h-[calc(100vh-300px)] overflow-y-auto">
                                          <Table className="w-full table-fixed [&_tbody_tr]:!whitespace-normal">
                                             <THead>
                                                <TR>
                                                   {guardData && guardData.length > 0 && pendingLeave.length > 0 && (
                                                      <TH>
                                                         <Checkbox
                                                            checked={selectAll}
                                                            onCheckedChange={handleSelectAll}
                                                            className="ml-1.5"
                                                         />
                                                      </TH>
                                                   )}
                                                   <TH>{t("guard_module.guard_name") || "Employee Name"}</TH>
                                                   <TH>{t("guard_module.guard_email") || "Email"}</TH>
                                                   <TH>{t("leave.leave_type")}</TH>
                                                   <TH>{t("leave.total_days")}</TH>
                                                   <TH>{t("leave.duration")}</TH>
                                                   <TH>{t("leave.start_date")}</TH>
                                                   <TH>{t("leave.end_date")}</TH>
                                                   <TH>{t("general_module.status")}</TH>
                                                   <TH>{t("leave.rejection_reason")}</TH>
                                                   <TH>{t("general_module.action")}</TH>
                                                </TR>
                                             </THead>
                                             <TBody className="">
                                                {guardData && guardData.length > 0 ? (
                                                   guardData.map((guard: any) => {
                                                      const isSelected = selected.includes(guard._id);
                                                      const guardValues = values[guard._id] || {};

                                                      return (
                                                         <TR key={guard._id}>
                                                            {guardData &&
                                                               guardData.length > 0 &&
                                                               pendingLeave.length > 0 && (
                                                                  <TD>
                                                                     {guard.status === 1 ? (
                                                                        <Checkbox
                                                                           checked={isSelected}
                                                                           onCheckedChange={(checked) =>
                                                                              handleSelectOne(guard._id, !!checked)
                                                                           }
                                                                        />
                                                                     ) : null}
                                                                  </TD>
                                                               )}
                                                            <TD className="max-w-0 align-top">
                                                               <TableTruncatedCell value={guard?.userId?.name} />
                                                            </TD>
                                                            <TD className="max-w-0 align-top">
                                                               <TableTruncatedCell
                                                                  value={guard?.userId?.email}
                                                                  className="normal-case"
                                                               />
                                                            </TD>

                                                            <TD>
                                                               {/* Leave Type */}
                                                               {guard.leaveType
                                                                  ? t(`leave.types.${String(guard.leaveType)}`) ||
                                                                  "-"
                                                                  : "-"}
                                                            </TD>

                                                            <TD>
                                                               {guard.totalDays ?? "-"}
                                                            </TD>

                                                            <TD>
                                                               {getLeaveDurationSummary(guard.leaveDate, t)}
                                                            </TD>

                                                            <TD>
                                                               {formatDateInTimezone(guard.leaveDate?.[0]?.date, companyTimezone)}
                                                            </TD>

                                                            <TD>
                                                               {formatDateInTimezone(
                                                                  guard.leaveDate?.[guard.leaveDate.length - 1]?.date,
                                                                  companyTimezone
                                                               )}
                                                            </TD>

                                                            <TD>
                                                               <Badge
                                                                  variant={
                                                                     guard?.status === 1
                                                                        ? "lightWarning"
                                                                        : guard?.status === 2
                                                                           ? "lightSuccess"
                                                                           : guard?.status === 3
                                                                              ? "lightDanger"
                                                                              : guard?.status === 4
                                                                                 ? "lightDanger"
                                                                                 : "lightPrimary"
                                                                  }
                                                               >
                                                                  {guard?.status === 1
                                                                     ? t("leave.pending")
                                                                     : guard?.status === 2
                                                                        ? t("leave.approved")
                                                                        : guard?.status === 3
                                                                           ? t("leave.rejected")
                                                                           : guard?.status === 4
                                                                              ? t("leave.cancelled")
                                                                              : "-"}
                                                               </Badge>
                                                            </TD>

                                                            <TD>
                                                               <div>
                                                                  <Input
                                                                     value={guardValues.rejectionReason || ""}
                                                                     onChange={(e) =>
                                                                        handleFieldChange(
                                                                           guard._id,
                                                                           "rejectionReason",
                                                                           e.target.value
                                                                        )
                                                                     }
                                                                     placeholder={t("leave.enter_reason")}
                                                                     disabled={!isSelected}
                                                                     className={`${!isSelected ? "opacity-50" : ""} ${getFieldError(guard._id, "rejectionReason") ? "border-red-500" : ""}`}
                                                                  />
                                                                  {getFieldError(guard._id, "rejectionReason") && (
                                                                     <span className="pt-1 text-red-600 text-sm block">
                                                                        {getFieldError(guard._id, "rejectionReason")}
                                                                     </span>
                                                                  )}
                                                               </div>
                                                            </TD>

                                                            <TD className="whitespace-nowrap align-top">
                                                               {/* Action Buttons */}
                                                               <TooltipProvider>
                                                                     {String(guard.status) === "1" &&
                                                                        adminData?.userType !== UserType.SITE_MANAGEMENT ? (
                                                                        <div className="flex items-center gap-2">
                                                                           <Tooltip>
                                                                              <TooltipTrigger asChild>
                                                                                 <Button
                                                                                    size="icon-sm"
                                                                                    variant="lightSuccess"
                                                                                    onClick={() =>
                                                                                       handleLeaveApprovedData(guard)
                                                                                    }
                                                                                    disabled={isSelected}
                                                                                 >
                                                                                    <Check size={20} />
                                                                                 </Button>
                                                                              </TooltipTrigger>
                                                                              <TooltipContent>
                                                                                 <p>
                                                                                    {t("general_module.approved")}
                                                                                 </p>
                                                                              </TooltipContent>
                                                                           </Tooltip>

                                                                           <Tooltip>
                                                                              <TooltipTrigger asChild>
                                                                                 <Button
                                                                                    size="icon-sm"
                                                                                    variant="lightDanger"
                                                                                    onClick={() =>
                                                                                       handleRejectData(guard)
                                                                                    }
                                                                                    disabled={isSelected}
                                                                                 >
                                                                                    <X size={20} />
                                                                                 </Button>
                                                                              </TooltipTrigger>
                                                                              <TooltipContent>
                                                                                 <p>
                                                                                    {t("general_module.rejected")}
                                                                                 </p>
                                                                              </TooltipContent>
                                                                           </Tooltip>
                                                                        </div>
                                                                     ) : (
                                                                        <span className="text-gray-400 text-sm">
                                                                           -
                                                                        </span>
                                                                     )}
                                                                  </TooltipProvider>
                                                            </TD>
                                                         </TR>
                                                      );
                                                   })
                                                ) : (
                                                   <TR>
                                                      <TD colSpan={12} className="h-24 text-center">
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
            </DialogContent>
         <LeaveRejectedModal open={openModal} close={handleModalClose} editData={editData} t={t} />
      </Dialog>
   );
};

export default LeaveApproveRejectModal;
