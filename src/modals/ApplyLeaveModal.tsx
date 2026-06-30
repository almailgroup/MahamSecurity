"use client";

import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { X, Timer, Loader } from "lucide-react";
import DateItem, { type LeaveDate } from "../pages/DateItem";
import { Button } from "@/components/ui/button";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { applyLeave, type ApplyLeavePayload, type LeavePayload } from "@/actions/leaveAction";
import { getGuardLeaveBalances, type GuardLeaveBalance } from "@/actions/guardLeavePolicyAction";
import { getGuardList } from "@/actions/authAction";
import { UserType } from "@/actions/clientCommon";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { toast } from "react-toastify";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
// Legacy annual leave settings (Paid/Unpaid/Comp/Floater) — use guard leave policy snapshot instead.
// import { getLeaveSetting } from "@/actions/profileAction";
import { Textarea } from "@/components/ui/textarea";
import { format, eachDayOfInterval, isValid } from "date-fns";
import { applyLeaveValidationSchema } from "@/validation/validations";
import Image from "next/image";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import IconPdf from "@/components/icons/IconPdf";
import { usePathname, useRouter } from "next/navigation";
import moment from "moment";
import { AdvanceDatePicker } from "@/components/ui/AdvanceDatePicker";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone, formatPickerDateAsYmd, getTimezoneCurrentDate, getTimezoneTodayLocalDate, toCompanyTimezoneLocalDate } from "@/helpers/timezoneHelper";
import FileUploader from "@/components/ui/FileUploader";
import {
   isLeaveTypeEligibleByJoinDate,
   resolveAdvanceNoticeRule,
   validateLeavePolicyRulesClient,
} from "@/utils/leavePolicyRulesUtils";
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

type LeaveFormAttachment = {
   file?: File;
   _id?: string;
   path?: string;
   name?: string;
   size?: number;
   type?: string;
   thumbnail?: string | null;
};

type ApplyLeaveFormValues = {
   _id: string;
   guardId: string;
   companyLeaveTypeId: string;
   reason: string;
   leaveDate: LeaveDate[];
   attachments: LeaveFormAttachment[];
   removeAttachments: string[];
   fromDate: string;
   toDate: string;
};

const countLeaveAttachments = (attachments: LeaveFormAttachment[]) =>
   attachments.filter((item) => item.file instanceof File || Boolean(item._id)).length;

type ApplyLeaveModalProps = {
   open: boolean;
   close: () => void;
   editData: LeavePayload | null;
   t: TranslationFunction;
};

const ApplyLeaveModal: React.FC<ApplyLeaveModalProps> = ({ open, close, editData, t }) => {
   const queryClient = useQueryClient();
   const [loading, setLoading] = useState(false);
   const [status, setStatus] = useState<"Fullday" | "Custom">("Fullday");
   const [daysDifference, setDaysDifference] = useState<number>(0);
   const [leaveData, setLeaveData] = useState<LeaveDate[]>([]);
   const [btnLoading, setBtnLoading] = useState(false);
   const [selectedGuardId, setSelectedGuardId] = useState<string>("");
   const [fromDate, setFromDate] = useState<Date | undefined>(undefined);
   const [toDate, setToDate] = useState<Date | undefined>(undefined);
   const [dateRange, setDateRange] = useState<string[]>([]);
   const [isInitialized, setIsInitialized] = useState(false);
   const leavePolicyContextRef = useRef({
      guardJoinDate: undefined as Date | undefined,
      snapshotBalances: [] as GuardLeaveBalance[],
      leaveData: [] as LeaveDate[],
      fromDate: undefined as Date | undefined,
      daysDifference: 0,
      isGuardApplicant: false,
   });
   const pathname = usePathname();
   const router = useRouter();
   const useStore = useAuthStore();
   const { adminData } = useStore();
   const isGuardApplicant = Number(adminData?.userType) === UserType.GUARD;
   const companyTimezone = adminData?.attendanceTimezone ?? "";
   const isCompanyLeaveActor = [UserType.COMPANY, UserType.SUPERVISOR].includes(Number(adminData?.userType));
   const todayInCompanyTz = getTimezoneTodayLocalDate(companyTimezone);

   const isImage = (filename: string) =>
      [".jpeg", ".jpg", ".png", ".gif", ".webp"].some((ext) => filename?.toLowerCase().endsWith(ext));

   const { data: guardData, isFetching: guardFetching } = useQuery(
      useMemo(() => ["guard-list"], []),
      async () => {
         const isPermission = true;
         const response = await getGuardList({ isActive: "1", isPermission: isPermission });
         return response?.data;
      },
      {
         enabled: true,
         refetchOnWindowFocus: false,
      }
   );

   useEffect(() => {
      if (editData?.userId?._id) {
         setSelectedGuardId(editData?.userId?._id);
      }
   }, [editData]);

   useEffect(() => {
      if (guardData?._id && !editData) {
         setSelectedGuardId(guardData?._id);
      }
   }, [guardData, editData]);

   const { data: leaveBalancesResponse, isFetching: balancesFetching } = useQuery(
      useMemo(() => ["guard-leave-balances", selectedGuardId], [selectedGuardId]),
      async () => {
         if (!selectedGuardId) return null;
         const response = await getGuardLeaveBalances(selectedGuardId);
         if (response?.status === 2) {
            return null;
         }
         return response?.data as { leaveBalances: GuardLeaveBalance[] } | null;
      },
      {
         enabled: !!selectedGuardId,
         refetchOnWindowFocus: false,
      }
   );

   const snapshotBalances = leaveBalancesResponse?.leaveBalances ?? [];

   /*
   const { data: leaveSettingData, isFetching } = useQuery(
      useMemo(() => ["getLeaveSettingData", selectedGuardId], [selectedGuardId]),
      async () => {
         if (selectedGuardId) {
            const isPermission = true;
            const response = await getLeaveSetting({ guardId: selectedGuardId, isPermission: isPermission });
            if (response?.status == 2) {
               handleApiError(response);
            }
            return response?.data;
         }
         return null;
      },
      {
         enabled: !!selectedGuardId,
         refetchOnWindowFocus: false,
      }
   );
   */

   // Initialize form with edit data
   useEffect(() => {
      if (editData && open && !isInitialized) {
         // Set form values from editData
         setFieldValue("guardId", editData.userId?._id || "");
         setFieldValue(
            "companyLeaveTypeId",
            editData.companyLeaveTypeId ? String(editData.companyLeaveTypeId) : ""
         );
         setFieldValue("reason", editData.reason || "");

         if (editData.leaveDate && editData.leaveDate.length > 0) {
            // Set leave data first
            setLeaveData(editData.leaveDate);

            // Set date range from leaveDate
            const dates = editData.leaveDate.map((item) => item.date).sort();
            const dateStrings = dates;
            setDateRange(dateStrings);
            setFromDate(new Date(dates[0]));
            setToDate(new Date(dates[dates.length - 1]));

            // Determine if it's fullday or custom
            const hasCustomDuration = editData.leaveDate.some((item) => item.durationType !== 3);
            setStatus(hasCustomDuration ? "Custom" : "Fullday");

            // Calculate days difference from editData - FIXED CALCULATION
            const totalDays = editData.leaveDate.reduce((total, item) => {
               if (item.durationType === 3) return total + 1; // Full day
               if (item.durationType === 1) return total + 0.5; // First half
               if (item.durationType === 2) return total + 0.5; // Second half
               return total; // Default case
            }, 0);

            setDaysDifference(totalDays);
         }
         setIsInitialized(true);
      } else if (!editData && open) {
         // Reset for new leave application
         setIsInitialized(false);
      }
   }, [editData, open, isInitialized]);

   // Generate date range when from and to dates change
   useEffect(() => {
      if (fromDate && toDate && isValid(fromDate) && isValid(toDate)) {
         if (fromDate <= toDate) {
            const dates = eachDayOfInterval({ start: fromDate, end: toDate });
            const dateStrings = dates
               .map((date) => formatPickerDateAsYmd(date))
               .filter((date): date is string => Boolean(date));
            setDateRange(dateStrings);

            // Update form fields
            setFieldValue("fromDate", formatPickerDateAsYmd(fromDate) ?? "");
            setFieldValue("toDate", formatPickerDateAsYmd(toDate) ?? "");

            // If Full day mode, automatically set all dates to durationType 3
            if (status === "Fullday") {
               const fullDayLeaveData = dateStrings.map((date) => ({
                  date,
                  durationType: 3,
               }));
               setLeaveData(fullDayLeaveData);
               setDaysDifference(dateStrings.length);
            } else {
               // For Custom mode, preserve existing durations or set to full day for new dates
               const newLeaveData = dateStrings.map((date) => {
                  const existingData = leaveData.find((item) => item.date === date);
                  return existingData || { date, durationType: 3 };
               });
               setLeaveData(newLeaveData);

               // Recalculate days difference for custom mode
               const totalDays = newLeaveData.reduce((total, item) => {
                  if (item.durationType === 3) return total + 1;
                  if (item.durationType === 1 || item.durationType === 2) return total + 0.5;
                  return total;
               }, 0);
               setDaysDifference(totalDays);
            }
         } else {
            // Clear toDate if fromDate > toDate
            setToDate(undefined);
            setFieldValue("toDate", "");
            setDateRange([]);
            setLeaveData([]);
            setDaysDifference(0);
         }
      } else if (fromDate && !toDate) {
         // Only fromDate is set
         setDateRange([]);
         setLeaveData([]);
         setDaysDifference(0);
      } else if (!fromDate && !toDate) {
         // Both dates cleared
         setDateRange([]);
         setLeaveData([]);
         setDaysDifference(0);
      }
   }, [fromDate, toDate, status]);

   // Handle status change between Fullday and Custom
   useEffect(() => {
      if (dateRange.length > 0) {
         if (status === "Fullday") {
            const fullDayLeaveData = dateRange.map((date) => ({
               date,
               durationType: 3,
            }));
            setLeaveData(fullDayLeaveData);
            setDaysDifference(dateRange.length);
         } else {
            // For Custom mode, preserve existing data or set default
            const customLeaveData = dateRange.map((date) => {
               const existingData = leaveData.find((item) => item.date === date);
               return existingData || { date, durationType: 3 };
            });
            setLeaveData(customLeaveData);

            // Recalculate days difference for custom mode
            const totalDays = customLeaveData.reduce((total, item) => {
               if (item.durationType === 3) return total + 1;
               if (item.durationType === 1 || item.durationType === 2) return total + 0.5;
               return total;
            }, 0);
            setDaysDifference(totalDays);
         }
      }
   }, [status, dateRange]);

   const { mutateAsync: applyLeaveApi } = useMutation(
      async (data: ApplyLeavePayload) => {
         return await applyLeave(data);
      },
      {
         onSuccess: (data) => {
            const errorStatus = data?.status;
            if (errorStatus == 2) {
               handleApiError(data?.error, setFieldError);
            } else {
               const message = data?.message;
               toast.success(message);
               handleClose();

               // Check if current route is leave/details
               if (pathname?.includes("/leave/details")) {
                  router.push("/leave");
               } else {
                  queryClient.invalidateQueries(["leave-list"]);
               }
            }
            setBtnLoading(false);
         },
         onError: (error) => {
            setBtnLoading(false);
         },
      }
   );

   const schema = applyLeaveValidationSchema(t);
   const formik = useFormik<ApplyLeaveFormValues>({
      enableReinitialize: false,
      initialValues: {
         _id: editData?._id ?? "",
         guardId: editData?.userId?._id || selectedGuardId || "",
         companyLeaveTypeId: editData?.companyLeaveTypeId ? String(editData.companyLeaveTypeId) : "",
         reason: editData?.reason || "",
         leaveDate: leaveData,
         attachments: (editData?.documents as LeaveFormAttachment[] | undefined) ?? [],
         removeAttachments: [],
         fromDate: editData?.leaveDate?.[0]?.date || "",
         toDate: editData?.leaveDate?.[editData.leaveDate.length - 1]?.date || "",
      },
      validateOnBlur: false,
      validate: createZodValidator(schema),
      onSubmit: async (values) => {
         setBtnLoading(true);
         try {
            const policyContext = leavePolicyContextRef.current;
            const earliestLeaveDate =
               policyContext.leaveData.length > 0
                  ? policyContext.leaveData
                       .map((item) => new Date(item.date))
                       .sort((a, b) => a.getTime() - b.getTime())[0]
                  : policyContext.fromDate;

            const selectedBalance = policyContext.snapshotBalances.find(
               (balance) => String(balance.companyLeaveTypeId) === String(values.companyLeaveTypeId)
            );
            const attachmentCount = countLeaveAttachments(values.attachments);

            const policyErrors = policyContext.isGuardApplicant
               ? validateLeavePolicyRulesClient(selectedBalance, {
                    totalDays: policyContext.daysDifference,
                    earliestLeaveDate,
                    joinDate: policyContext.guardJoinDate,
                    attachmentCount,
                    t,
                 })
               : {};

            if (policyErrors.eligibility) {
               toast.error(policyErrors.eligibility);
               setBtnLoading(false);
               return;
            }
            if (policyErrors.advanceNotice) {
               toast.error(policyErrors.advanceNotice);
               setBtnLoading(false);
               return;
            }
            if (policyErrors.medicalDocument) {
               setFieldError("attachments", policyErrors.medicalDocument);
               toast.error(policyErrors.medicalDocument);
               setBtnLoading(false);
               return;
            }

            let uploadedFileObjects: any = [];

            // Filter new files - strictly ensure file is a File instance
            const newFiles = values.attachments.filter((item: any) => item.file && item.file instanceof File);

            const filesToUpload = newFiles.map((item: any) => item.file);

            if (filesToUpload.length > 0) {
               try {
                  const uploadedFiles = await uploadS3File(filesToUpload, "document");

                  const uploadedFileData = uploadedFiles.map((uploaded: any, index: number) => ({
                     name: filesToUpload[index].name,
                     size: filesToUpload[index].size,
                     type: filesToUpload[index].type,
                     path: uploaded.path,
                     thumbnail: null,
                  }));

                  uploadedFileObjects = [...uploadedFileObjects, ...uploadedFileData];
               } catch (uploadError: any) {
                  toast.error(uploadError.message || t("common.failed_to_upload"));
                  setBtnLoading(false);
                  return;
               }
            }

            const payload: ApplyLeavePayload = {
               ...(editData?._id ? { _id: editData._id } : {}),
               guardId: values.guardId || selectedGuardId,
               companyLeaveTypeId: values.companyLeaveTypeId,
               reason: values.reason,
               leaveDate: leaveData as import("@/actions/leaveAction").LeaveDate[],
               attachments: [...uploadedFileObjects],
               removeAttachments: values.removeAttachments,
            };

            await applyLeaveApi(payload);
         } catch (error) {
            setBtnLoading(false);
         }
      },
   });

   useEffect(() => {
      if (editData?.documents && editData?.documents.length > 0) {
         const formattedImages = editData?.documents.map((doc: any) => {
            const imagePath = `${BASE_URL}/${doc.fileUrl}`;
            return {
               path: imagePath,
               name: doc.name,
               _id: doc._id,
            };
         });

         formik.setFieldValue("attachments", formattedImages);
      }
   }, [editData]);

   const handleFileChange = async (files: File[]) => {
      if (files.length === 0) return;
      const selectedFiles = formik.values.attachments || [];
      const allowedTypes = ["application/pdf", "image/jpeg", "image/jpg", "image/png", "image/webp"];
      // File validation logic
      if (files.length + selectedFiles.length > 5) {
         toast.error(t("leave.max_file_limit"));
         return;
      }

      const hasInvalidType = files.some((file) => !allowedTypes.includes(file.type));
      if (hasInvalidType) {
         toast.error(t("leave.invalid_file_type"));
         return;
      }

      // File size check (5 MB = 5 * 1024 * 1024 bytes)
      const maxFileSize = 5 * 1024 * 1024;
      const hasOversizedFile = files.some((file) => file.size > maxFileSize);
      if (hasOversizedFile) {
         toast.error(t("common.file_too_large")); // e.g. "Each file must be less than 5 MB."
         return;
      }

      const uploadedDocs = files.map((file: File) => ({
         file, // include actual File object here for uploading
         name: file.name,
         size: file.size,
         type: file.type,
         path: URL.createObjectURL(file), // only for preview
         thumbnail: null,
      }));

      formik.setFieldValue("attachments", [...(formik.values.attachments || []), ...uploadedDocs]);
   };

   const handleRemoveImage = (removeIndex: number) => {
      const removedItem: any = formik.values.attachments[removeIndex];

      if (removedItem && removedItem._id) {
         // Append the _id of removed image to removeDocument array
         const updatedRemoveDocs = [...(formik.values.removeAttachments || []), removedItem._id];
         formik.setFieldValue("removeAttachments", updatedRemoveDocs);
      }

      // Remove from attachments array
      const updatedDocs = formik.values.attachments.filter((_: any, i: number) => i !== removeIndex);

      formik.setFieldValue("attachments", updatedDocs);
   };

   const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values, setFieldTouched } = formik;

   const selectedGuardData = useMemo(() => {
      if (Array.isArray(guardData)) {
         return guardData.find((guard: any) => guard._id === selectedGuardId);
      } else if (guardData && guardData._id === selectedGuardId) {
         return guardData;
      }
      return null;
   }, [guardData, selectedGuardId]);

   const guardJoinDate = useMemo(() => {
      const joinDate = selectedGuardData?.guard?.joinDate;
      if (!joinDate) return undefined;
      return toCompanyTimezoneLocalDate(joinDate, companyTimezone) ?? undefined;
   }, [selectedGuardData, companyTimezone]);

   const policyLeaveOptions = useMemo(() => {
      return snapshotBalances.filter((balance) => {
         const remaining =
            balance.remainingDays ?? Math.max(0, balance.allocatedDays - (balance.takenDays ?? 0));
         if (remaining === 0) return false;
         if (daysDifference > 0 && daysDifference > remaining) return false;
         if (
            isGuardApplicant &&
            guardJoinDate &&
            balance.eligibleAfterDays &&
            balance.eligibleAfterDays > 0 &&
            fromDate &&
            !isLeaveTypeEligibleByJoinDate(guardJoinDate, balance.eligibleAfterDays, fromDate)
         ) {
            return false;
         }
         return true;
      });
   }, [snapshotBalances, daysDifference, guardJoinDate, fromDate, isGuardApplicant]);

   const selectedLeaveBalance = useMemo(
      () =>
         snapshotBalances.find(
            (balance) => String(balance.companyLeaveTypeId) === String(values.companyLeaveTypeId)
         ),
      [snapshotBalances, values.companyLeaveTypeId]
   );

   const selectedAdvanceNoticeRule = useMemo(() => {
      if (!selectedLeaveBalance?.advanceNoticeRequired || daysDifference <= 0) {
         return null;
      }
      return resolveAdvanceNoticeRule(selectedLeaveBalance.advanceNoticeDays, daysDifference);
   }, [selectedLeaveBalance, daysDifference]);

   leavePolicyContextRef.current = {
      guardJoinDate,
      snapshotBalances,
      leaveData,
      fromDate,
      daysDifference,
      isGuardApplicant,
   };

   useEffect(() => {
      if (!editData?.leaveCode || values.companyLeaveTypeId || !snapshotBalances.length) return;
      const match = snapshotBalances.find((b) => b.leaveCode === editData.leaveCode);
      if (match?.companyLeaveTypeId) {
         setFieldValue("companyLeaveTypeId", String(match.companyLeaveTypeId));
      }
   }, [editData, snapshotBalances, values.companyLeaveTypeId, setFieldValue]);

   useEffect(() => {
      const currentLeaveTypeId = values.companyLeaveTypeId;
      if (!currentLeaveTypeId || daysDifference <= 0) return;
      const balance = snapshotBalances.find(
         (b) => String(b.companyLeaveTypeId) === String(currentLeaveTypeId)
      );
      if (!balance) return;
      const remaining = balance.remainingDays ?? Math.max(0, balance.allocatedDays - (balance.takenDays ?? 0));
      if (remaining === 0 || daysDifference > remaining) {
         setFieldValue("companyLeaveTypeId", "");
      }
   }, [daysDifference, snapshotBalances, values.companyLeaveTypeId, setFieldValue]);

   const handleClose = () => {
      close();
      resetForm();
      setBtnLoading(false);
      setFromDate(undefined);
      setToDate(undefined);
      setDateRange([]);
      setLeaveData([]);
      setDaysDifference(0);
      setStatus("Fullday");
      setIsInitialized(false);
   };

   const leaveDateWindowMin = useMemo(() => {
      const today = getTimezoneTodayLocalDate(companyTimezone);
      const windowStart = new Date(today);
      if (isCompanyLeaveActor) {
         windowStart.setMonth(windowStart.getMonth() - 1);
      } else {
         windowStart.setDate(windowStart.getDate() - 5);
      }
      return windowStart;
   }, [open, companyTimezone, isCompanyLeaveActor]);

   const leaveDateWindowMax = useMemo(() => {
      const today = getTimezoneTodayLocalDate(companyTimezone);
      const windowEnd = new Date(today);
      windowEnd.setMonth(windowEnd.getMonth() + 3);
      return windowEnd;
   }, [open, companyTimezone]);

   // Respect guard join date while enforcing company date window.
   const leaveFromMinDate = useMemo(() => {
      if (!guardJoinDate) return leaveDateWindowMin;
      return guardJoinDate > leaveDateWindowMin ? guardJoinDate : leaveDateWindowMin;
   }, [guardJoinDate, leaveDateWindowMin]);

   // Handle fromDate change with validation
   const handleFromDateChange = (value: Date | undefined) => {
      const normalized = value ? toCompanyTimezoneLocalDate(value, companyTimezone) ?? undefined : undefined;
      if (normalized) {
         if (normalized < leaveFromMinDate) {
            return;
         }
         if (normalized > leaveDateWindowMax) {
            return;
         }
      }

      setFromDate(normalized);

      if (normalized && toDate && normalized > toDate) {
         setToDate(undefined);
         setFieldValue("toDate", "");
      }

      setFieldValue("fromDate", normalized ? formatPickerDateAsYmd(normalized) ?? "" : "");
      setFieldTouched("fromDate", true);
   };

   const handleToDateChange = (value: Date | undefined) => {
      const normalized = value ? toCompanyTimezoneLocalDate(value, companyTimezone) ?? undefined : undefined;
      if (normalized) {
         const minToDate = fromDate && fromDate > leaveFromMinDate ? fromDate : leaveFromMinDate;
         if (normalized < minToDate) {
            return;
         }
         if (normalized > leaveDateWindowMax) {
            return;
         }
      }

      setToDate(normalized);
      setFieldValue("toDate", normalized ? formatPickerDateAsYmd(normalized) ?? "" : "");
      setFieldTouched("toDate", true);
   };

   useHeadlessDialogEscapeClose(open, handleClose);

   return (
      <Dialog
         open={open}
         onOpenChange={v => {
            if (!v) {
               close();
            }
         }}>
         <DialogContent>
            <DialogHeader>
               <DialogTitle>
                  {editData ? t("leave.edit_leave") : t("leave.apply_leave")}
               </DialogTitle>
            </DialogHeader>
            <div>
               <FormikProvider value={formik}>
                  <form onSubmit={handleSubmit}>
                     <div className="p-4 max-h-[500px] overflow-y-auto overflow-x-visible">
                        <div className="mb-3">
                           <label htmlFor="guardId" className="block text-sm font-medium mb-2">
                              {t("scheduling.guard")}
                              <span className="text-red-600">*</span>
                           </label>
                            <Select
                               value={getFieldProps("guardId").value || ""}
                               onValueChange={(value) => {
                                  setFieldValue("guardId", value);
                                  setSelectedGuardId(value);
                               }}
                               disabled={!!editData || guardFetching}
                            >
                               <SelectTrigger className="input-class h-10 text-sm">
                                  <SelectValue placeholder={t("scheduling.select_guard")} />
                               </SelectTrigger>
                               <SelectContent showSearch={true} searchPlaceholder={t("guard_module.search_employee") || "Search employee..."}>
                                  <SelectGroup>
                                     {(Array.isArray(guardData) ? guardData : []).map((guard: any) => (
                                        <SelectItem key={guard._id} value={guard._id}>
                                           {guard.name}
                                        </SelectItem>
                                     ))}
                                  </SelectGroup>
                               </SelectContent>
                            </Select>
                           <ErrorMessage name="guardId" component="p" className="text-red-600 text-sm mt-1" />
                        </div>

                        <div className="w-full flex items-start justify-between gap-2.5 sm:gap-4 border border-input rounded-lg p-2 mb-2.5 relative z-50">
                           <div className="flex items-start flex-col relative flex-1">
                              <label className="text-sm text-gray-500 mb-2">
                                 {t("leave.from")}
                                 <span className="text-red-600">*</span>
                              </label>
                              <AdvanceDatePicker
                                 // date={fromDate ? moment(fromDate).format("DD-MM-YYYY") : ""}
                                 date={fromDate || undefined}
                                 onDateChange={handleFromDateChange}
                                 placeholder={t("leave.select_date")}
                                 minDate={leaveFromMinDate}
                                 maxDate={leaveDateWindowMax}
                                 today={todayInCompanyTz}
                              />
                              <ErrorMessage name="fromDate" component="p" className="text-red-600 text-xs mt-1" />
                           </div>
                           <div className="mt-7 flex-shrink-0">
                              <p className="bg-[#EAECF0] dark:bg-primary/60 text-xs py-1 px-1.5 rounded-md inline-block">
                                 {daysDifference} {t("leave.days")}
                              </p>
                           </div>
                           <div className="flex items-end flex-col relative flex-1">
                              <label className="text-sm text-gray-500 mb-2">
                                 {t("leave.to")}
                                 <span className="text-red-600">*</span>
                              </label>
                              <AdvanceDatePicker
                                 // date={toDate ? moment(toDate).format("DD-MM-YYYY") : ""}
                                 date={toDate || undefined}
                                 onDateChange={handleToDateChange}
                                 placeholder={t("leave.select_date")}
                                 minDate={
                                    fromDate && fromDate > leaveFromMinDate ? fromDate : leaveFromMinDate
                                 }
                                 maxDate={leaveDateWindowMax}
                                 today={todayInCompanyTz}
                              />
                              <ErrorMessage name="toDate" component="p" className="text-red-600 text-xs mt-1 text-right" />
                           </div>
                        </div>

                        <div className="mb-3">
                           <label htmlFor="companyLeaveTypeId" className="block text-sm font-medium mb-2">
                              {t("leave.leave_type_title")}
                              <span className="text-red-600">*</span>
                           </label>
                           <Select
                              value={values.companyLeaveTypeId}
                              onValueChange={(value) => {
                                 setFieldValue("companyLeaveTypeId", value);
                                 setFieldTouched("companyLeaveTypeId", true);
                              }}
                              disabled={!selectedGuardId || balancesFetching || policyLeaveOptions.length === 0}
                           >
                              <SelectTrigger className="input-class h-10 text-sm">
                                 <SelectValue
                                    placeholder={
                                       policyLeaveOptions.length === 0
                                          ? t("guard_module.select_leave_policy")
                                          : t("leave.select_leave_type")
                                    }
                                 />
                              </SelectTrigger>
                              <SelectContent>
                                 {policyLeaveOptions.map((balance) => {
                                    const remaining =
                                       balance.remainingDays ??
                                       Math.max(0, balance.allocatedDays - (balance.takenDays ?? 0));
                                    const typeId = String(balance.companyLeaveTypeId);
                                    return (
                                       <SelectItem key={typeId} value={typeId}>
                                          {balance.leaveName} ({balance.leaveCode}) (
                                          {t("leave.days_available", { count: remaining })}
                                          )
                                       </SelectItem>
                                    );
                                 })}
                              </SelectContent>
                           </Select>

                           <ErrorMessage name="companyLeaveTypeId" component="p" className="text-red-600 text-sm mt-1" />
                           {isGuardApplicant && selectedLeaveBalance?.medicalDocumentRequired && (
                              <p className="text-amber-600 dark:text-amber-400 text-xs mt-1">
                                 {t("leave.document_required_hint")}
                              </p>
                           )}
                           {isGuardApplicant && selectedAdvanceNoticeRule && (
                              <p className="text-muted-foreground text-xs mt-1">
                                 {t("leave.advance_notice_rules_hint", {
                                    leaveDays: selectedAdvanceNoticeRule.leaveDays,
                                    applyBeforeDays: selectedAdvanceNoticeRule.applyBeforeDays,
                                 })}
                              </p>
                           )}
                        </div>

                        <div className="mb-2.5">
                           <div className="inline-flex h-10 items-center justify-center rounded-md bg-secondary/10 dark:bg-primary/20 p-1">
                              <button
                                 type="button"
                                 className={`inline-flex items-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium transition-all shadow-none ${
                                    status === "Fullday"
                                       ? "bg-primary/90 dark:bg-primary text-white shadow-sm"
                                       : "bg-card dark:bg-card text-gray-400 hover:bg-primary/20 hover:text-primary dark:hover:text-white"
                                 }`}
                                 onClick={() => setStatus("Fullday")}
                              >
                                 {t("leave.full_days")}
                              </button>
                              <button
                                 type="button"
                                 className={`inline-flex items-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium transition-all shadow-none ${
                                    status === "Custom"
                                       ? "bg-primary/90 dark:bg-primary text-white shadow-sm"
                                       : "bg-card dark:bg-card text-gray-400 hover:bg-primary/20 hover:text-primary dark:hover:text-white"
                                 }`}
                                 onClick={() => setStatus("Custom")}
                              >
                                 {t("leave.custom")}
                              </button>
                           </div>
                           <div className="mt-1.5">
                              {status === "Custom" && dateRange.length > 0 && (
                                 <DateItem
                                    dates={dateRange}
                                    leaveData={leaveData}
                                    setLeaveData={setLeaveData}
                                    setDaysDifference={setDaysDifference}
                                    editData={editData?.leaveDate || null}
                                    isEditMode={!!editData}
                                 />
                              )}
                              <div className="flex items-center gap-1 pt-1.5">
                                 <span>
                                    <Timer className="h-5 w-5 text-gray-500" />
                                 </span>
                                 <p className="text-sm text-gray-500">
                                    {t("leave.requesting_days", { count: daysDifference })}
                                 </p>
                              </div>
                           </div>
                        </div>

                        <div className="mb-3">
                           <label htmlFor="reason" className="block text-sm font-medium mb-2">
                              {t("leave.reason")}
                              <span className="text-red-600">*</span>
                           </label>
                           <Textarea
                              id="reason"
                              placeholder={t("leave.enter_reasons")}
                              rows={4}
                              {...getFieldProps("reason")}
                           />
                           <ErrorMessage name="reason" component="p" className="text-red-600 text-sm mt-1" />
                        </div>

                        {/* File Upload */}
                        <div className="mt-4">
                           <label className="block text-sm mb-2">
                              {t("leave.upload_file")}
                              {isGuardApplicant && selectedLeaveBalance?.medicalDocumentRequired && (
                                 <span className="text-red-600">*</span>
                              )}
                           </label>
                           {/* <input type="file" accept="image/*,.pdf" multiple onChange={handleFileChange} /> */}
                           <FileUploader
                              onChange={handleFileChange}
                              multiple
                              maxFiles={5}
                              accept="image/*,.pdf"
                              className="my-custom-class"
                              selectedFiles={values.attachments
                                 .filter((file: any) => file?.file instanceof File)
                                 .map((doc: any) => doc.file)} // Extract the File objects
                              selectFileText={t("common.select_image")}
                              selectedFilesText={t("common.image_selected")}
                              fileTypeText={t("common.support_img_pdf_file_types")}
                           />

                           <div className="flex flex-wrap mt-3 gap-2">
                              {formik.values.attachments.map((file: any, index: number) => (
                                 <div
                                    key={index}
                                    className="relative w-24 h-24 border rounded-lg bg-gray-50 dark:bg-gray-800"
                                 >
                                    {isImage(file.name) ? (
                                       <Image
                                          src={file.path || "/placeholder.svg"}
                                          alt={`preview-${index}`}
                                          className="object-cover w-full h-full rounded-lg"
                                          fill
                                          sizes="96px"
                                       />
                                    ) : (
                                       <div className="flex flex-col items-center justify-center h-full p-2">
                                          <IconPdf className="w-100" />
                                       </div>
                                    )}

                                    {/* Remove button */}
                                    <button
                                       type="button"
                                       onClick={() => handleRemoveImage(index)}
                                       className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 shadow-md hover:bg-red-600 transition-colors"
                                    >
                                       <X className="w-3 h-3" />
                                    </button>
                                 </div>
                              ))}
                           </div>
                           <ErrorMessage name="attachments" component="p" className="text-red-600 text-sm mt-1" />
                        </div>
                     </div>

                     {/* Action Buttons */}
                     <DialogFooter className="pb-2">
                        <Button size={"sm"} variant="outline" type="button" onClick={handleClose}>
                           {t("leave.cancel")}
                        </Button>
                        <Button type="submit" size={"sm"} disabled={btnLoading}>
                           {btnLoading ? (
                              <Loader className="w-4 h-4 animate-spin" />
                           ) : editData ? (
                              t("common.update")
                           ) : (
                              t("common.submit")
                           )}
                        </Button>
                     </DialogFooter>
                  </form>
               </FormikProvider>
            </div>
         </DialogContent>
      </Dialog>
   );
};

export default ApplyLeaveModal;
