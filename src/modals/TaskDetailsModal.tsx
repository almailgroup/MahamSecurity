"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type React from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { type FC, useState, useMemo, useEffect, useRef } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useQuery, useQueryClient } from "react-query";
import { X, Eye, FileText, Loader } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import { buildS3ThumbnailKey, s3PublicUrl } from "@/helpers/s3ThumbnailHelper";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import {
   Select,
   SelectContent,
   SelectGroup,
   SelectItem,
   SelectLabel,
   SelectTrigger,
   SelectValue,
} from "@/components/ui/select";
import { EmployeeSelectOption } from "@/components/common/EmployeeSelectOption";
import { createZodValidator } from "@/lib/validation";
import "react-time-picker/dist/TimePicker.css";
import { taskAddValidationSchema, rescheduleTaskSchema } from "@/validation/validations";
import "react-quill/dist/quill.snow.css";
import { getGuardList } from "@/actions/authAction";
import { AdvanceDatePicker } from "@/components/ui/AdvanceDatePicker";
import moment from "moment";
import Image from "next/image";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone, getTimezoneCurrentDate, formatPickerDateAsYmd, getTimezoneTodayLocalDate, getTimezoneTodayYmd, parseYmdToLocalDate } from "@/helpers/timezoneHelper";
import { formatAppCurrency } from "@/constants/currency";
import { approveScheduledTaskApi } from "@/actions/taskAction";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";
import Swal from "sweetalert2";
import { UserType, TaskType, TaskPriority, TaskStatus, TaskApprovedStatus } from "@/actions/clientCommon";
import { toast } from "react-toastify";
import {
   getAttemptDocuments,
   normalizeScheduledTaskAttempts,
   ScheduledTaskAttempt,
} from "@/helpers/taskAttemptHelper";
import {
   canAddPenaltyOnIncomplete,
   canAddTaskOnIncomplete,
   canRescheduleOnIncomplete,
   hasTaskSkipReason,
   isTaskIncompleteDisplay,
} from "@/helpers/taskIncompleteHelper";
import {
   getRescheduledFromLabel,
   getTaskSkipReasonBadgeVariant,
   getTaskSkipReasonLabel,
} from "@/helpers/taskSkipReasonHelper";

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;
const todayDate = new Date().toISOString().split("T")[0];

interface Guard {
   _id: string;
   name: string;
}

interface TaskData {
   _id: string;
   guard?: Guard;
   note: string;
   startDate: string;
   endDate: string;
   type: number;
   description?: string;
   scheduledTaskDocuments?: any;
   removeTaskDocument?: any;
   taskDocument?: any;
   taskDocuments?: any;
   task?: any;
   status?: number;
   isApproved?: number;
   approvedAt?: string;
   updatedAt?: string;
   createdAt?: string;
   userType?: number;
   deadlineAt?: string | null;
   incompletePenaltyDecision?: number | null;
   incompletePenaltyAmount?: number | null;
   incompletePenaltyDecidedAt?: string | null;
   hasTaskLinkedPenalty?: boolean;
   isIncompletePenaltyLocked?: boolean;
   createdBy?: any;
   createdByName?: string;
   attempts?: ScheduledTaskAttempt[];
   scheduleId?: string;
   skipReason?: number | null;
   halfDayLeave?: boolean;
   rescheduledFromDate?: string | Date | null;
   rescheduledFromSkipReason?: number | null;
   schedule?: {
      _id?: string;
      fromDate?: string | Date;
      toDate?: string | Date;
   } | null;
}

interface Props {
   open: boolean;
   close: () => void;
   editData: TaskData | null;
   t: (key: string, ...args: any[]) => string;
   viewMode?: boolean;
   onIncompleteAddPenalty?: (task: any) => void;
   onIncompleteAddTask?: (task: any) => void;
   /** Add a new task for the same assignee (incomplete or completed pending approval). */
   onAddTask?: (task: any) => void;
}

const getPriorityBadge = (priority: number | undefined, t: (key: string, ...args: any[]) => string) => {
   const num = Number(priority);
   if (num === TaskPriority.LOW) return <Badge variant="lightSuccess">{t("task.low")}</Badge>;
   if (num === TaskPriority.HIGH) return <Badge variant="lightOrange">{t("task.high")}</Badge>;
   if (num === TaskPriority.URGENT) return <Badge variant="lightDanger">{t("task.urgent")}</Badge>;
   return <Badge variant="lightWarning">{t("task.medium")}</Badge>;
};

const getTypeBadge = (type: string | number | undefined, t: (key: string, ...args: any[]) => string) => {
   const value = String(type ?? "");
   if (value === String(TaskType.DAILY)) {
      return <Badge variant="lightSuccess">{t("task.daily")}</Badge>;
   }
   if (value === String(TaskType.WEEKLY)) {
      return <Badge variant="lightWarning">{t("task.weekly")}</Badge>;
   }
   return <Badge variant="lightPrimary">{t("task.one_time")}</Badge>;
};

const TaskDetailsModal: FC<Props> = ({
   open,
   close,
   editData,
   t,
   viewMode = false,
   onIncompleteAddPenalty,
   onIncompleteAddTask,
   onAddTask,
}) => {
   const queryClient = useQueryClient();
   const [btnLoading, setBtnLoading] = useState(false);
   const useStore = useAuthStore();
   const { adminData } = useStore();
   const companyTimezone = adminData?.attendanceTimezone;

   const isIncomplete = isTaskIncompleteDisplay(editData, adminData?.userType);
   const canPenaltyIncomplete = canAddPenaltyOnIncomplete(editData, adminData?.userType);
   const canAddTaskIncomplete = canAddTaskOnIncomplete(editData, adminData?.userType);
   const canRescheduleIncomplete = canRescheduleOnIncomplete(editData, adminData?.userType);
   const isTaskCreator =
      editData?.task?.createdBy?._id === adminData?._id ||
      editData?.task?.createdBy === adminData?._id;
   const isSkippedPending =
      hasTaskSkipReason(editData) &&
      [TaskStatus.PENDING, TaskStatus.RESCHEDULED].includes(Number(editData?.status));
   const canRescheduleSkipped =
      isSkippedPending &&
      [
         UserType.COMPANY,
         UserType.COMPANY_ROLE,
         UserType.SUB_ADMIN,
         UserType.SITE_MANAGEMENT,
         UserType.SITE_SUPERVISOR,
      ].includes(Number(adminData?.userType));
   const canCancelSkipped =
      isSkippedPending &&
      (Number(adminData?.userType) === UserType.COMPANY ||
         Number(adminData?.userType) === UserType.SITE_SUPERVISOR ||
         Number(adminData?.userType) === UserType.SUB_ADMIN ||
         (Number(adminData?.userType) === UserType.SITE_MANAGEMENT && isTaskCreator) ||
         (Number(adminData?.userType) === UserType.COMPANY_ROLE && isTaskCreator));
   const skipReasonLabel = getTaskSkipReasonLabel(t, editData?.skipReason);
   const skipReasonVariant = getTaskSkipReasonBadgeVariant(editData?.skipReason);
   const rescheduledFromLabel = getRescheduledFromLabel(
      t,
      editData?.rescheduledFromDate
         ? formatDateInTimezone(editData.rescheduledFromDate, companyTimezone, "ddd DD MMM YYYY")
         : null,
      editData?.rescheduledFromSkipReason
   );
   const handleAddTask = onAddTask || onIncompleteAddTask;

   /**
    * Parse a YYYY-MM-DD string directly into a Date object (in local browser time).
    * No timezone conversion—treats the string as-is in local time.
    */
   const parseLocalYYYYMMDD = (dateString: string | undefined): Date | undefined => {
      if (!dateString) return undefined;
      const [year, month, day] = dateString.split("-").map(Number);
      if (!year || !month || !day) return undefined;
      const date = new Date(year, month - 1, day);
      return isNaN(date.getTime()) ? undefined : date;
   };

   /** Reschedule date must stay inside the linked schedule (or parent task) range. */
   const rescheduleScheduleBounds = useMemo(() => {
      const fromRaw =
         editData?.schedule?.fromDate ||
         editData?.task?.schedule?.fromDate ||
         editData?.task?.startDate;
      const toRaw =
         editData?.schedule?.toDate ||
         editData?.task?.schedule?.toDate ||
         editData?.task?.endDate;
      const fromYmd = fromRaw
         ? formatDateInTimezone(fromRaw, companyTimezone, "YYYY-MM-DD")
         : null;
      const toYmd = toRaw
         ? formatDateInTimezone(toRaw, companyTimezone, "YYYY-MM-DD")
         : null;
      const todayYmd = getTimezoneTodayYmd(companyTimezone);
      const minYmd =
         fromYmd && fromYmd > todayYmd ? fromYmd : todayYmd;
      return {
         fromYmd,
         toYmd,
         minYmd,
         minDate: parseYmdToLocalDate(minYmd) ?? getTimezoneTodayLocalDate(companyTimezone),
         maxDate: toYmd ? parseYmdToLocalDate(toYmd) ?? undefined : undefined,
      };
   }, [editData?.schedule, editData?.task, companyTimezone]);

   const todayInCompanyTz = (() => {
      const ymd = formatDateInTimezone(getTimezoneCurrentDate(companyTimezone), companyTimezone, "YYYY-MM-DD");
      const d = new Date(ymd + "T00:00:00");
      return isNaN(d.getTime()) ? new Date() : d;
   })();
   const [searchText, setSearchText] = useState("");
   const [currentPage, setCurrentPage] = useState(1);
   const [limit, setLimit] = useState(10);
   const [hasMoreData, setHasMoreData] = useState(true);
   const [listSiteData, setListSiteData] = useState<any>([]);
   const [isLoadingMore, setIsLoadingMore] = useState(false);
   const listInnerRef = useRef<HTMLDivElement>(null);
   const [imagePreviewModal, setImagePreviewModal] = useState(false);
   const [imagePreviewLink, setImagePreviewLink] = useState<string>("");
   const [showRescheduleField, setShowRescheduleField] = useState(false);
   const [rescheduleReason, setRescheduleReason] = useState("");
   const [rescheduleDate, setRescheduleDate] = useState("");
   const [rescheduleError, setRescheduleError] = useState("");
   const [rescheduleDateError, setRescheduleDateError] = useState("");
   const attempts = useMemo(() => normalizeScheduledTaskAttempts(editData), [editData]);
   const [selectedAttemptNumber, setSelectedAttemptNumber] = useState(1);
   const selectedAttempt =
      attempts.find((attempt) => attempt.attemptNumber === selectedAttemptNumber) ||
      attempts[attempts.length - 1];
   const latestAttempt = attempts[attempts.length - 1];

   useEffect(() => {
      if (open && latestAttempt) {
         setSelectedAttemptNumber(latestAttempt.attemptNumber);
      }
   }, [open, editData?._id, latestAttempt?.attemptNumber]);

   useEffect(() => {
      setShowRescheduleField(false);
      setRescheduleReason("");
      setRescheduleDate(getTimezoneTodayYmd(companyTimezone));
      setRescheduleError("");
      setRescheduleDateError("");
   }, [selectedAttemptNumber, companyTimezone]);

   const schemaAdd = taskAddValidationSchema(t, companyTimezone);
   const schema = schemaAdd;

   const isViewMode = viewMode;

   const { data: guardData, isFetching: guardFetching } = useQuery(
      useMemo(() => ["guard-list"], []),
      async () => {
         const isPermission = true;
         const response = await getGuardList({ isActive: "1", isPermission: isPermission, activeScheduleOnly: "1" });
         return response?.data;
      },
      {
         enabled: true,
         refetchOnWindowFocus: false,
      }
   );
   console.log({ guardData });

   console.log("Edit Edit", editData);

   const formik = useFormik({
      enableReinitialize: true,
      initialValues: {
         taskId: editData?._id ?? "",
         guardId: editData?.guard?._id ?? "",
         startDate: editData?.startDate ? formatDateInTimezone(editData.startDate, companyTimezone, "YYYY-MM-DD") : "",
         note: editData?.note ?? "",
         endDate: editData?.endDate ? formatDateInTimezone(editData.endDate, companyTimezone, "YYYY-MM-DD") : "",
         type: editData?.type ? editData.type.toString() : String(TaskType.WEEKLY),
         description: editData?.task?.description ?? "",
         scheduledTaskDocuments: editData?.scheduledTaskDocuments ?? [],
         removeTaskDocument: editData?.removeTaskDocument ?? [],
      },
      validateOnBlur: false,
      validate: isViewMode ? undefined : createZodValidator(schema),
      onSubmit: async (values) => { },
   });

   const {
      handleSubmit,
      resetForm,
      getFieldProps,
      setFieldError,
      setFieldValue,
      handleChange,
      handleBlur,
      values,
      errors,
   } = formik;

   const isFieldDisabled = (fieldName?: string) => {
      if (isViewMode) return true;
      if (editData && values.startDate && new Date(values.startDate) < new Date(todayDate)) {
         return fieldName === "guardId" || fieldName === "startDate";
      }
      return false;
   };

   const isEndDateDisabled = (fieldName?: string) => {
      if (isViewMode) return true;
      if (editData && values.endDate && new Date(values.endDate) < new Date(todayDate)) {
         return fieldName === "guardId" || fieldName === "startDate" || fieldName === "endDate";
      }
      return false;
   };

   const handleClose = () => {
      close();
      resetForm();
      setBtnLoading(false);
      setCurrentPage(1);
      setListSiteData([]);
      setSearchText("");
      setHasMoreData(true);
      setShowRescheduleField(false);
      setRescheduleReason("");
      setRescheduleError("");
   };

   const handleClickImage = (imageUrl: string) => {
      setImagePreviewLink(imageUrl);
      setImagePreviewModal(true);
   };

   const handleImageModalClose = () => {
      setImagePreviewLink("");
      setImagePreviewModal(false);
   };

   useHeadlessDialogEscapeClose(open, handleClose);
   useHeadlessDialogEscapeClose(imagePreviewModal, handleImageModalClose);

   useEffect(() => {
      const attemptDocuments = getAttemptDocuments(selectedAttempt).map((fileUrl, index) => ({
         path: fileUrl.startsWith("http") ? fileUrl : `${BASE_URL}/${fileUrl}`,
         name: `attempt-${selectedAttempt?.attemptNumber || 1}-image-${index + 1}`,
         _id: `attempt-${selectedAttempt?.attemptNumber || 1}-image-${index}`,
      }));
      formik.setFieldValue("scheduledTaskDocuments", attemptDocuments);
   }, [editData?._id, selectedAttemptNumber]);

   /**
    * Convert a Date from the picker (in browser local time) to YYYY-MM-DD string.
    * Do NOT apply timezone conversion here—the picker already shows the correct local date.
    */
   const dateToYYYYMMDD = (date: Date): string => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");
      return `${year}-${month}-${day}`;
   };

   const handleStartDateChange = (date: Date | undefined) => {
      if (isViewMode) return;
      const dateString = date ? dateToYYYYMMDD(date) : "";
      setFieldValue("startDate", dateString);
      setFieldError("startDate", "");
   };

   const handleEndDateChange = (date: Date | undefined) => {
      if (isViewMode) return;
      const dateString = date ? dateToYYYYMMDD(date) : "";
      setFieldValue("endDate", dateString);
      setFieldError("endDate", "");
   };

   const fileInputRef = useRef<HTMLInputElement | null>(null);

   const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      if (isViewMode) return;
      const files = Array.from(e.target.files || []);
      const uploadedDocs = files.map((file: File) => ({
         file,
         name: file.name,
         size: file.size,
         type: file.type,
         path: URL.createObjectURL(file),
         thumbnail: null,
      }));
      formik.setFieldValue("scheduledTaskDocuments", [
         ...(formik.values.scheduledTaskDocuments || []),
         ...uploadedDocs,
      ]);
      if (fileInputRef.current) {
         fileInputRef.current.value = "";
      }
   };

   const handleRemoveImage = (removeIndex: number) => {
      if (isViewMode) return;
      const removedItem = formik.values.scheduledTaskDocuments[removeIndex];
      if (removedItem && removedItem._id) {
         const updatedRemoveDocs = [...(formik.values.removeTaskDocument || []), removedItem._id];
         formik.setFieldValue("removeTaskDocument", updatedRemoveDocs);
      }
      const updatedDocs = formik.values.scheduledTaskDocuments.filter((_: any, i: number) => i !== removeIndex);
      formik.setFieldValue("scheduledTaskDocuments", updatedDocs);
   };

   const getApproveErrorMessage = (response: any, fallback: string) => {
      if (response?.error?.error) {
         if (typeof response.error.error === "string") return response.error.error;
         if (typeof response.error.error === "object") {
            return Object.values(response.error.error)[0] as string;
         }
      }
      if (response?.error?.message) return response.error.message;
      return fallback;
   };

   const handleCancelSkippedTask = async () => {
      setBtnLoading(true);
      try {
         const response = await approveScheduledTaskApi({
            scheduledTaskId: editData?._id || "",
            cancelSkipped: true,
         });
         if (response.status === 2) {
            throw new Error(getApproveErrorMessage(response, "Failed to cancel task"));
         }
         toast.success(t("task.scheduled_task_canceled", "Task canceled successfully"));
         queryClient.invalidateQueries();
         close();
      } catch (error: any) {
         toast.error(error?.message || t("common.something_went_wrong"));
      } finally {
         setBtnLoading(false);
      }
   };

   const handleApproveTask = async (isApproved: number, note?: string, dateYmd?: string) => {
      const isApproving = isApproved === TaskApprovedStatus.APPROVED;
      const isRescheduling = !!note?.trim();

      const runApproveApi = async () => {
         const response = await approveScheduledTaskApi({
            scheduledTaskId: editData?._id || "",
            isApproved: isRescheduling ? TaskApprovedStatus.PENDING : isApproved,
            ...(isRescheduling
               ? {
                    rescheduleReason: note!.trim(),
                    rescheduleDate: dateYmd || getTimezoneTodayYmd(companyTimezone),
                 }
               : {}),
         });

         if (response.status === 2) {
            throw new Error(getApproveErrorMessage(response, "Failed to process task"));
         }

         return response;
      };

      if (isApproving) {
         const confirmResult = await Swal.fire({
            title: t("task.approve_confirm_title", "Approve Task?"),
            text: t("task.approve_confirm_text", "Are you sure you want to approve this task?"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#10b981",
            cancelButtonColor: "#6b7280",
            confirmButtonText: t("common.approve", "Approve"),
            cancelButtonText: t("common.cancel", "Cancel"),
         });

         if (!confirmResult.isConfirmed) return;

         try {
            setBtnLoading(true);
            await runApproveApi();
            toast.success(t("task.scheduled_task_approved"));
            queryClient.invalidateQueries("taskdetails-list");
            queryClient.invalidateQueries("taskdetail-list");
            queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
            queryClient.invalidateQueries(["todayAttendanceSummary"]);
            close();
         } catch (error: any) {
            const message = error?.message || t("task.failed_to_process") || "Failed to process task";
            queryClient.invalidateQueries("taskdetails-list");
            queryClient.invalidateQueries("taskdetail-list");
            queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
            await Swal.fire({
               icon: "error",
               title: t("common.error") || "Error",
               text: message,
               confirmButtonText: t("common.ok") || "OK",
               confirmButtonColor: "#6b7280",
            });
         } finally {
            setBtnLoading(false);
         }
         return;
      }

      try {
         setBtnLoading(true);
         const response = await approveScheduledTaskApi({
            scheduledTaskId: editData?._id || "",
            isApproved: isRescheduling ? TaskApprovedStatus.PENDING : isApproved,
            ...(isRescheduling
               ? {
                    rescheduleReason: note!.trim(),
                    rescheduleDate: dateYmd || getTimezoneTodayYmd(companyTimezone),
                 }
               : {}),
         });

         if (response.status === 2) {
            let errMsg = "Failed to process task";
            if (response.error?.error) {
               if (typeof response.error.error === 'string') {
                  errMsg = response.error.error;
               } else if (typeof response.error.error === 'object') {
                  errMsg = Object.values(response.error.error)[0] as string;
               }
            } else if (response.error?.message) {
               errMsg = response.error.message;
            }
            toast.error(errMsg);
         } else {
            toast.success(isRescheduling ? t("task.scheduled_task_rescheduled") : t("task.scheduled_task_approved"));
            queryClient.invalidateQueries("taskdetails-list");
            queryClient.invalidateQueries("taskdetail-list");
            queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
            queryClient.invalidateQueries(["todayAttendanceSummary"]);
            close();
         }
      } catch (error: any) {
         toast.error(error.message || "Failed to process task");
      } finally {
         setBtnLoading(false);
      }
   };

   const getModalTitle = () => {
      return t("task.view_task_detail");
   };

   const getButtonText = () => {
      if (isViewMode) return t("task.close");
      return t("site.submit");
   };

   return (
      <>
         <Dialog
            open={open}
            onOpenChange={v => {
               if (!v) {
                  close();
               }
            }}>
            <DialogContent className="max-h-[90vh] overflow-y-auto custom-scrollbar p-0" onInteractOutside={(e) => e.preventDefault()}>
               <DialogHeader className="px-6 py-4 border-b">
                  <DialogTitle className="flex items-center gap-3">
                     {getModalTitle()}
                     {isViewMode && (
                        getPriorityBadge(editData?.task?.priority, t)
                     )}
                  </DialogTitle>
               </DialogHeader>
               <div className="dialog-body">
                  <FormikProvider value={formik}>
                     {isViewMode ? (
                        <div className="space-y-6 px-6 py-4">
                           {/* Priority removed from here, now in header */}

                           {/* Title */}
                           {editData?.task?.title && (
                              <div className="mb-4">
                                 <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                    {t("task.title")}
                                 </span>
                                 <span className="text-base font-medium text-foreground break-all">
                                    {editData?.task?.title}
                                 </span>
                              </div>
                           )}

                           {/* Description */}
                           {values.description && (
                              <div className="mb-4">
                                 <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                    {t("task.description")}
                                 </span>
                                 <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap break-words">
                                    {values.description}
                                 </p>
                              </div>
                           )}

                           {/* Start Date and End Date */}
                           <div className="grid grid-cols-2 gap-4">
                              <div>
                                 <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                    {t("task.startDate")}
                                 </span>
                                 <span className="text-base font-medium text-foreground break-all">
                                    {values.startDate || "-"}
                                 </span>
                              </div>
                              <div>
                                 <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                    {t("task.endDate")}
                                 </span>
                                 <span className="text-base font-medium text-foreground break-all">
                                    {values.endDate || "-"}
                                 </span>
                              </div>
                           </div>

                           {/* Type and Created By */}
                           <div className="grid grid-cols-2 gap-4">
                              <div>
                                 <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                    {t("task.type")}
                                 </span>
                                 <div className="mt-1">{getTypeBadge(values.type, t)}</div>
                              </div>
                              <div>
                                 <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                    {t("task.created_by") || "Created By"}
                                 </span>
                                 <span className="text-base font-medium text-foreground break-all">
                                    {editData?.task?.createdBy?.name || editData?.task?.createdByName || editData?.createdBy?.name || "-"}
                                 </span>
                              </div>
                           </div>

                           {/* Status and Approval Status */}
                           <div className="grid grid-cols-2 gap-4">
                              <div>
                                 <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                    {t("task.status")}
                                 </span>
                                 <span className="text-base font-medium text-foreground break-all">
                                    {(() => {
                                       if (
                                          isIncomplete &&
                                          selectedAttempt?.attemptNumber === latestAttempt?.attemptNumber
                                       ) {
                                          return <Badge variant="lightDanger">{t("task_status.incomplete")}</Badge>;
                                       }
                                       const isLatestAttempt =
                                          selectedAttempt?.attemptNumber === latestAttempt?.attemptNumber;
                                       const attemptStatus = selectedAttempt?.status ?? TaskStatus.PENDING;
                                       // After reschedule the task stays RESCHEDULED and the new attempt is PENDING.
                                       // Show the task status so this badge matches the list.
                                       const s =
                                          isLatestAttempt &&
                                          Number(editData?.status) === TaskStatus.RESCHEDULED &&
                                          attemptStatus === TaskStatus.PENDING
                                             ? TaskStatus.RESCHEDULED
                                             : attemptStatus;
                                       let label = t("task_status.pending");
                                       let variant = "lightWarning";
                                       if (skipReasonLabel && skipReasonVariant && s === TaskStatus.PENDING) {
                                          label = skipReasonLabel;
                                          variant = skipReasonVariant;
                                       } else if (editData?.halfDayLeave && s === TaskStatus.PENDING) {
                                          label = t("task.half_day_leave", "Half-day leave");
                                          variant = "lightWarning";
                                       } else if (s === TaskStatus.IN_PROGRESS) { label = t("task_status.in_progress"); variant = "lightPrimary"; }
                                       else if (s === TaskStatus.COMPLETED) { label = t("task_status.complete"); variant = "lightSuccess"; }
                                       else if (s === TaskStatus.CANCELED) { label = t("task_status.canceled"); variant = "lightDanger"; }
                                       else if (s === TaskStatus.RESCHEDULED) { label = t("task.rescheduled"); variant = "lightSecondary"; }
                                       return <Badge variant={variant as any}>{label}</Badge>;
                                    })()}
                                 </span>
                                 {rescheduledFromLabel && (
                                    <p className="text-xs text-muted-foreground mt-1">{rescheduledFromLabel}</p>
                                 )}
                              </div>
                              <div>
                                 <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                    {t("task.approval_status") || "Approval Status"}
                                 </span>
                                 <span className="text-base font-medium text-foreground break-all">
                                    {(() => {
                                       const isLatestAttempt = selectedAttempt?.attemptNumber === latestAttempt?.attemptNumber;
                                       const wasRescheduled = !!selectedAttempt?.rescheduleReason;
                                       let label = t("task.approval_pending") || "Pending";
                                       let variant = "lightWarning";
                                       if (isLatestAttempt) {
                                          const a = editData?.isApproved ?? TaskApprovedStatus.PENDING;
                                          if (a === TaskApprovedStatus.APPROVED) {
                                             label = t("task.approval_approved") || "Approved";
                                             variant = "lightSuccess";
                                          }
                                       } else if (wasRescheduled) {
                                          label = t("task.rescheduled") || "Rescheduled";
                                          variant = "lightSecondary";
                                       }
                                       return <Badge variant={variant as any}>{label}</Badge>;
                                    })()}
                                 </span>
                                 {editData?.isApproved === TaskApprovedStatus.APPROVED && editData?.approvedAt && (
                                    <p className="text-xs text-muted-foreground mt-1">
                                       {t("task.approved_on")}:{" "}
                                       {formatDateInTimezone(editData.approvedAt, companyTimezone, "DD MMM YYYY, hh:mm A")}
                                    </p>
                                 )}
                                 {selectedAttempt?.rescheduledAt && (
                                    <p className="text-xs text-muted-foreground mt-1">
                                       {t("task.rescheduled_on")}:{" "}
                                       {formatDateInTimezone(selectedAttempt.rescheduledAt, companyTimezone, "DD MMM YYYY, hh:mm A")}
                                    </p>
                                 )}
                              </div>
                           </div>

                           {/* Incomplete task penalty decision */}
                           {(() => {
                              const decision = Number(editData?.incompletePenaltyDecision);
                              const hasDecision = decision === 1 || decision === 2;
                              if (!hasDecision) return null;
                              const isApplied = decision === 1;
                              return (
                                 <div className="grid grid-cols-2 gap-4">
                                    <div>
                                       <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                          {t("task.incomplete_penalty_status") || "Task Penalty"}
                                       </span>
                                       <Badge
                                          variant={isApplied ? "lightDanger" : "lightWarning"}
                                          className="whitespace-nowrap"
                                       >
                                          {isApplied
                                             ? t("task.incomplete_penalty_applied") || "Penalty Applied"
                                             : t("task.incomplete_penalty_waived") || "Penalty Skipped"}
                                       </Badge>
                                       {editData?.incompletePenaltyDecidedAt && (
                                          <p className="text-xs text-muted-foreground mt-1">
                                             {formatDateInTimezone(
                                                editData.incompletePenaltyDecidedAt,
                                                companyTimezone,
                                                "DD MMM YYYY, hh:mm A"
                                             )}
                                          </p>
                                       )}
                                    </div>
                                    <div>
                                       <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                          {t("task.incomplete_penalty_amount") || "Penalty Amount"}
                                       </span>
                                       <span className="text-base font-medium text-foreground">
                                          {isApplied
                                             ? formatAppCurrency(editData?.incompletePenaltyAmount ?? 0)
                                             : "—"}
                                       </span>
                                    </div>
                                 </div>
                              );
                           })()}

                           {/* Task Documents */}
                           {(() => {
                              const taskDocs = editData?.task?.taskDocument || editData?.taskDocuments || editData?.taskDocument || [];
                              return taskDocs && taskDocs.length > 0 && (
                              <div>
                                 <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                    {t("task.task_documents")}
                                 </span>
                                 <div className="flex flex-wrap gap-4 mt-1">
                                    {taskDocs.map((doc: any, idx: number) => {
                                       let docPath = doc.path || doc.url || doc.fileUrl || doc;
                                       if (typeof docPath === 'string' && !docPath.startsWith("http") && !docPath.startsWith("blob:") && !docPath.startsWith("data:")) {
                                          docPath = `${BASE_URL}/${docPath}`;
                                       }
                                       const fileKey =
                                          typeof doc.fileUrl === "string"
                                             ? doc.fileUrl
                                             : typeof doc.path === "string" && !doc.path.startsWith("http")
                                               ? doc.path
                                               : "";
                                       const thumbSrc =
                                          (doc.thumbnail ? `${BASE_URL}/${doc.thumbnail}` : null) ||
                                          (fileKey ? s3PublicUrl(buildS3ThumbnailKey(fileKey)) : null) ||
                                          docPath;
                                       const isImage = typeof docPath === 'string' && !!docPath.match(/\.(jpeg|jpg|gif|png|webp|svg|jfif)$/i) || (doc.type || doc.fileType)?.startsWith("image/");
                                       
                                       if (isImage) {
                                          return (
                                             <div key={idx} className="group relative cursor-pointer">
                                                <div
                                                   className="relative w-24 h-24 bg-transparent rounded-xl border-2 border-border hover:border-indigo-500 transition-colors duration-300 shadow-sm hover:shadow-lg overflow-hidden flex items-center justify-center"
                                                   onClick={() => handleClickImage(docPath)}
                                                >
                                                   <Image
                                                      src={thumbSrc || docPath}
                                                      alt={`preview-${idx}`}
                                                      width={200}
                                                      height={200}
                                                      className="w-full h-full object-cover rounded-xl transition-transform duration-300 group-hover:scale-105"
                                                      onError={(e) => {
                                                         if (docPath && e.currentTarget.src !== docPath) {
                                                            e.currentTarget.src = docPath;
                                                            return;
                                                         }
                                                         e.currentTarget.src =
                                                            "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%23f3f4f6'/%3E%3Ctext x='50' y='50' font-family='Arial' font-size='12' fill='%23666' text-anchor='middle' dy='0.3em'%3EImage%3C/text%3E%3C/svg%3E";
                                                      }}
                                                   />
                                                   <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition duration-300 flex items-center justify-center">
                                                      <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                                         <div className="bg-white rounded-full p-2 shadow-lg">
                                                            <Eye className="h-5 w-5 text-gray-600" />
                                                         </div>
                                                      </div>
                                                   </div>
                                                </div>
                                             </div>
                                          );
                                       }

                                       const isPdf = typeof docPath === 'string' && !!docPath.match(/\.pdf$/i) || (doc.type || doc.fileType) === "application/pdf";

                                       return (
                                          <a 
                                             key={idx} 
                                             href={docPath} 
                                             target="_blank" 
                                             rel="noopener noreferrer"
                                             title={doc.name || `Document ${idx + 1}`}
                                             className="group relative flex items-center justify-center w-24 h-24 bg-transparent rounded-xl border-2 border-border hover:border-indigo-500 transition-colors duration-300 shadow-sm hover:shadow-lg overflow-hidden"
                                          >
                                             {isPdf ? (
                                                <div className="flex flex-col items-center justify-center text-gray-500 px-2 text-center select-none w-full overflow-hidden">
                                                   <div className="mb-1">
                                                      <svg
                                                         xmlns="http://www.w3.org/2000/svg"
                                                         className="h-10 w-10 text-red-500"
                                                         fill="none"
                                                         viewBox="0 0 24 24"
                                                         stroke="currentColor"
                                                      >
                                                         <path
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            strokeWidth={2}
                                                            d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h9l7 7v9a2 2 0 01-2 2z"
                                                         />
                                                      </svg>
                                                   </div>
                                                   <span className="text-sm font-semibold">
                                                      PDF Document
                                                   </span>
                                                </div>
                                             ) : (
                                                <div className="flex flex-col items-center justify-center text-gray-500 px-2 text-center select-none w-full overflow-hidden">
                                                   <div className="mb-1">
                                                      <svg
                                                         xmlns="http://www.w3.org/2000/svg"
                                                         className="h-10 w-10 text-gray-400"
                                                         fill="none"
                                                         viewBox="0 0 24 24"
                                                         stroke="currentColor"
                                                      >
                                                         <path
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            strokeWidth={2}
                                                            d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h9l7 7v9a2 2 0 01-2 2z"
                                                         />
                                                      </svg>
                                                   </div>
                                                   <span className="text-sm font-semibold">
                                                      Document
                                                   </span>
                                                </div>
                                             )}

                                             <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition duration-300 flex items-center justify-center">
                                                <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                                   <div className="bg-white rounded-full p-2 shadow-lg">
                                                      <Eye className="h-5 w-5 text-gray-600" />
                                                   </div>
                                                </div>
                                             </div>
                                          </a>
                                       );
                                    })}
                                 </div>
                              </div>
                              );
                           })()}

                           {/* Attempt selector — only when multiple attempts exist */}
                           {attempts.length > 1 && (
                              <div className="space-y-3">
                                 <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                                    {t("task.attempt_history", "Attempt History")}
                                 </span>
                                 <div
                                    className="flex w-full gap-1 rounded-lg border border-border bg-muted/60 p-1"
                                    role="tablist"
                                    aria-label={t("task.attempt_history", "Attempt History")}
                                 >
                                    {attempts.map((attempt) => {
                                       const isSelected = attempt.attemptNumber === selectedAttempt?.attemptNumber;
                                       return (
                                          <button
                                             key={attempt.attemptNumber}
                                             type="button"
                                             role="tab"
                                             aria-selected={isSelected}
                                             onClick={() => setSelectedAttemptNumber(attempt.attemptNumber)}
                                             className={`flex min-w-0 flex-1 items-center justify-center gap-2 rounded-md px-3 py-2.5 text-sm whitespace-nowrap transition-all ${
                                                isSelected
                                                   ? "border border-border bg-white text-slate-900 shadow-sm font-semibold dark:bg-zinc-900 dark:text-zinc-50"
                                                   : "border border-transparent text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-zinc-300 dark:hover:bg-zinc-900/70 dark:hover:text-zinc-50"
                                             }`}
                                          >
                                             <span
                                                className={`inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1 text-[11px] font-semibold ${
                                                   isSelected
                                                      ? "bg-slate-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                                                      : "bg-slate-200 text-slate-700 dark:bg-zinc-700 dark:text-zinc-100"
                                                }`}
                                             >
                                                {attempt.attemptNumber}
                                             </span>
                                             <span className="shrink-0">
                                                {t("task.attempt", "Attempt")}
                                             </span>
                                          </button>
                                       );
                                    })}
                                 </div>
                              </div>
                           )}

                           {selectedAttempt?.rescheduleReason && (
                              <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-4 py-3">
                                 <div className="flex items-start justify-between gap-3 mb-1">
                                    <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                                       {t("task.reschedule_reason", "Rescheduled Reason")}
                                    </span>
                                    {selectedAttempt.rescheduledAt && (
                                       <span className="text-[11px] text-muted-foreground shrink-0">
                                          {formatDateInTimezone(selectedAttempt.rescheduledAt, companyTimezone, "DD MMM YYYY, hh:mm A")}
                                       </span>
                                    )}
                                 </div>
                                 <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap break-words">
                                    {selectedAttempt.rescheduleReason}
                                 </p>
                              </div>
                           )}

                           {/* Status history stepper */}
                           {(() => {
                              const history = selectedAttempt?.statusHistory || [];
                              const previouslyDisplayedDocuments = new Set<string>();

                              return history.length > 0 ? (
                                 <div>
                                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-2">
                                       {t("task.status_history")}
                                    </span>
                                    <div className="mb-4 ml-2 mt-1">
                                       <div className="relative space-y-6 pb-2">
                                          {history.map((entry, idx) => {
                                             const showRescheduledTaskStatus =
                                                idx === history.length - 1 &&
                                                selectedAttempt?.attemptNumber === latestAttempt?.attemptNumber &&
                                                Number(editData?.status) === TaskStatus.RESCHEDULED &&
                                                entry.status === TaskStatus.PENDING;
                                             let borderColor = "border-slate-400";
                                             let dotColor = "bg-slate-400";
                                             let titleColor = "text-slate-700 dark:text-slate-200";
                                             let title = t("task.pending");
                                             if (showRescheduledTaskStatus || entry.status === TaskStatus.RESCHEDULED) {
                                                borderColor = "border-amber-500";
                                                dotColor = "bg-amber-500";
                                                titleColor = "text-amber-700 dark:text-amber-400";
                                                title = t("task.rescheduled", "Rescheduled");
                                             } else if (entry.status === TaskStatus.IN_PROGRESS) {
                                                borderColor = "border-blue-500";
                                                dotColor = "bg-blue-500";
                                                titleColor = "text-blue-600 dark:text-blue-400";
                                                title = t("task.in_progress");
                                             } else if (entry.status === TaskStatus.COMPLETED) {
                                                borderColor = "border-green-600";
                                                dotColor = "bg-green-600";
                                                titleColor = "text-green-700 dark:text-green-400";
                                                title = t("task.completed");
                                             }

                                             const statusDocuments = Array.from(
                                                new Set(entry.documents || [])
                                             ).filter((document) => {
                                                if (previouslyDisplayedDocuments.has(document)) return false;
                                                previouslyDisplayedDocuments.add(document);
                                                return true;
                                             });

                                             return (
                                                <div key={`${entry.status}-${entry.changedAt}-${idx}`} className="relative pl-6">
                                                   {idx !== history.length - 1 && (
                                                      <span className="absolute left-[4.5px] top-4 bottom-[-24px] w-px bg-slate-300 dark:bg-gray-700" />
                                                   )}
                                                   <span
                                                      className={`absolute left-0 top-1.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-gray-950 z-10 ring-1 ring-black/5 dark:ring-white/10 ${borderColor} ${dotColor}`}
                                                   />

                                                   <div className="flex flex-col">
                                                      <h4 className={`text-sm font-semibold ${titleColor}`}>
                                                         {title}
                                                      </h4>
                                                      {entry.note && (
                                                         <span className="mt-1 text-sm text-slate-600 dark:text-gray-300 whitespace-pre-wrap break-words">
                                                            {entry.note}
                                                         </span>
                                                      )}
                                                      {entry.changedAt && (
                                                         <span className="text-[11px] text-slate-500 dark:text-gray-500 font-medium">
                                                            {formatDateInTimezone(entry.changedAt, companyTimezone, "DD MMM YYYY, hh:mm A")}
                                                         </span>
                                                      )}

                                                      {statusDocuments.length > 0 && (
                                                         <div className="mt-3">
                                                            <div className="flex flex-wrap gap-3">
                                                               {statusDocuments.map((document, documentIndex) => {
                                                                  const filePath =
                                                                     document.startsWith("http") ||
                                                                     document.startsWith("blob:") ||
                                                                     document.startsWith("data:")
                                                                        ? document
                                                                        : `${BASE_URL}/${document}`;
                                                                  return (
                                                                     <div
                                                                        key={`${document}-${documentIndex}`}
                                                                        className="group relative cursor-pointer"
                                                                        onClick={() => handleClickImage(filePath)}
                                                                     >
                                                                        <div className="relative w-20 h-20 rounded-lg border border-border overflow-hidden bg-muted/40 hover:border-primary/50 transition-colors">
                                                                           <Image
                                                                              src={filePath}
                                                                              alt={`${title}-${documentIndex + 1}`}
                                                                              width={200}
                                                                              height={200}
                                                                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                                           />
                                                                           <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition duration-300 flex items-center justify-center">
                                                                              <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                                                                 <div className="bg-background rounded-full p-1.5 shadow">
                                                                                    <Eye className="h-4 w-4 text-foreground" />
                                                                                 </div>
                                                                              </div>
                                                                           </div>
                                                                        </div>
                                                                     </div>
                                                                  );
                                                               })}
                                                            </div>
                                                         </div>
                                                      )}
                                                   </div>
                                                </div>
                                             );
                                          })}
                                       </div>
                                    </div>
                                 </div>
                              ) : null;
                           })()}
                           {showRescheduleField && (
                              <div className="space-y-4 pt-4 border-t border-border mt-6 w-full">
                                 <div>
                                    <label className="block text-sm font-semibold text-foreground mb-2 text-left">
                                       {t("task.reschedule_date", "Reschedule Date")} <span className="text-red-500">*</span>
                                    </label>
                                    <AdvanceDatePicker
                                       date={parseLocalYYYYMMDD(rescheduleDate)}
                                       onDateChange={(date) => {
                                          setRescheduleDate(date ? formatPickerDateAsYmd(date) ?? "" : "");
                                          setRescheduleDateError("");
                                       }}
                                       minDate={rescheduleScheduleBounds.minDate}
                                       maxDate={rescheduleScheduleBounds.maxDate}
                                       today={getTimezoneTodayLocalDate(companyTimezone)}
                                       placeholder={t("task.reschedule_date", "Reschedule Date")}
                                    />
                                    {rescheduleDateError && (
                                       <span className="pt-1 text-red-600 text-xs font-medium block text-left">
                                          {rescheduleDateError}
                                       </span>
                                    )}
                                 </div>
                                 <div>
                                    <label className="block text-sm font-semibold text-foreground mb-2 text-left">
                                       {t("task.reschedule_reason", "Reschedule Reason")} <span className="text-red-500">*</span>
                                    </label>
                                    <Input
                                       type="text"
                                       placeholder={t("task.reschedule_reason", "Reschedule Reason")}
                                       value={rescheduleReason}
                                       onChange={(e) => {
                                          setRescheduleReason(e.target.value);
                                          setRescheduleError("");
                                       }}
                                       className="w-full"
                                    />
                                    {rescheduleError && (
                                       <span className="pt-1 text-red-600 text-xs font-medium block text-left">
                                          {rescheduleError}
                                       </span>
                                    )}
                                 </div>
                                 <div className="flex gap-2 justify-end w-full">
                                    <Button
                                       type="button"
                                       variant="outline"
                                       size="sm"
                                       onClick={() => {
                                          setShowRescheduleField(false);
                                          setRescheduleReason("");
                                          setRescheduleDate(getTimezoneTodayYmd(companyTimezone));
                                          setRescheduleError("");
                                          setRescheduleDateError("");
                                       }}
                                       disabled={btnLoading}
                                       className="flex-1 sm:flex-initial text-xs sm:text-sm sm:px-4"
                                    >
                                       {t("task.back", "Back")}
                                    </Button>
                                    <Button
                                       type="button"
                                       variant="warning"
                                       size="sm"
                                       disabled={btnLoading}
                                       onClick={() => {
                                          const trimmedNote = rescheduleReason.trim();
                                          const dateYmd = rescheduleDate.trim();
                                          const validationResult = rescheduleTaskSchema(t).safeParse({
                                             rescheduleReason: trimmedNote,
                                             rescheduleDate: dateYmd,
                                          });
                                          if (!validationResult.success) {
                                             const errors = validationResult.error.flatten().fieldErrors;
                                             setRescheduleError(errors.rescheduleReason?.[0] || "");
                                             setRescheduleDateError(errors.rescheduleDate?.[0] || "");
                                             return;
                                          }
                                          const todayYmd = getTimezoneTodayYmd(companyTimezone);
                                          if (dateYmd < todayYmd) {
                                             setRescheduleDateError(
                                                t("task.reschedule_date_cannot_be_past") ||
                                                   "Reschedule date cannot be in the past."
                                             );
                                             return;
                                          }
                                          if (
                                             rescheduleScheduleBounds.fromYmd &&
                                             dateYmd < rescheduleScheduleBounds.fromYmd
                                          ) {
                                             setRescheduleDateError(
                                                t("task.reschedule_date_outside_schedule") ||
                                                   "Reschedule date must be within the linked schedule date range."
                                             );
                                             return;
                                          }
                                          if (
                                             rescheduleScheduleBounds.toYmd &&
                                             dateYmd > rescheduleScheduleBounds.toYmd
                                          ) {
                                             setRescheduleDateError(
                                                t("task.reschedule_date_outside_schedule") ||
                                                   "Reschedule date must be within the linked schedule date range."
                                             );
                                             return;
                                          }
                                          handleApproveTask(TaskApprovedStatus.PENDING, trimmedNote, dateYmd);
                                       }}
                                       className="flex-1 sm:flex-initial text-xs sm:text-sm sm:px-4"
                                    >
                                       {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("task.reschedule", "Reschedule")}
                                    </Button>
                                 </div>
                              </div>
                           )}

                           {!showRescheduleField && (
                              <div className="border-t border-border pt-4 flex flex-row flex-wrap justify-end gap-2 w-full mt-6">
                                 <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={close}
                                    disabled={btnLoading}
                                    className="flex-1 sm:flex-initial text-xs sm:text-sm sm:px-4"
                                 >
                                    {t("common.close")}
                                 </Button>
                                 {isSkippedPending &&
                                    selectedAttempt?.attemptNumber === latestAttempt?.attemptNumber && (
                                    <>
                                       {canRescheduleSkipped && (
                                          <Button
                                             type="button"
                                             variant="warning"
                                             size="sm"
                                             disabled={btnLoading}
                                             onClick={() => setShowRescheduleField(true)}
                                             className="flex-1 sm:flex-initial text-xs sm:text-sm sm:px-4"
                                          >
                                             {t("task.reschedule", "Reschedule")}
                                          </Button>
                                       )}
                                       {canCancelSkipped && (
                                          <Button
                                             type="button"
                                             variant="danger"
                                             size="sm"
                                             disabled={btnLoading}
                                             onClick={handleCancelSkippedTask}
                                             className="flex-1 sm:flex-initial text-xs sm:text-sm sm:px-4"
                                          >
                                             {btnLoading ? (
                                                <Loader className="w-4 h-4 animate-spin" />
                                             ) : (
                                                t("task.cancel_day", "Cancel day")
                                             )}
                                          </Button>
                                       )}
                                    </>
                                 )}
                                 {!isSkippedPending &&
                                    (isIncomplete || canPenaltyIncomplete) &&
                                    selectedAttempt?.attemptNumber === latestAttempt?.attemptNumber && (
                                    <>
                                       {isIncomplete && canRescheduleIncomplete && (
                                          <Button
                                             type="button"
                                             variant="warning"
                                             size="sm"
                                             disabled={btnLoading}
                                             onClick={() => setShowRescheduleField(true)}
                                             className="flex-1 sm:flex-initial text-xs sm:text-sm sm:px-4"
                                          >
                                             {t("task.reschedule", "Reschedule")}
                                          </Button>
                                       )}
                                       {isIncomplete && canAddTaskIncomplete && handleAddTask && (
                                          <Button
                                             type="button"
                                             variant="default"
                                             size="sm"
                                             disabled={btnLoading}
                                             onClick={() => handleAddTask(editData)}
                                             className="flex-1 sm:flex-initial text-xs sm:text-sm sm:px-4"
                                          >
                                             {t("task.add_task")}
                                          </Button>
                                       )}
                                       {canPenaltyIncomplete && onIncompleteAddPenalty && (
                                          <Button
                                             type="button"
                                             variant="danger"
                                             size="sm"
                                             disabled={btnLoading}
                                             onClick={() => onIncompleteAddPenalty(editData)}
                                             className="flex-1 sm:flex-initial text-xs sm:text-sm sm:px-4"
                                          >
                                             {t("task.add_penalty")}
                                          </Button>
                                       )}
                                    </>
                                 )}
                                 {!isIncomplete &&
                                    !canPenaltyIncomplete &&
                                    selectedAttempt?.attemptNumber === latestAttempt?.attemptNumber &&
                                    selectedAttempt?.status === TaskStatus.COMPLETED &&
                                    editData?.isApproved === TaskApprovedStatus.PENDING &&
                                    isTaskCreator && (
                                    <>
                                       <Button
                                          type="button"
                                          variant="warning"
                                          size="sm"
                                          disabled={btnLoading}
                                          onClick={() => setShowRescheduleField(true)}
                                          className="flex-1 sm:flex-initial text-xs sm:text-sm sm:px-4"
                                       >
                                          {t("task.reschedule", "Reschedule")}
                                       </Button>
                                       {handleAddTask && (
                                          <Button
                                             type="button"
                                             variant="default"
                                             size="sm"
                                             disabled={btnLoading}
                                             onClick={() => handleAddTask(editData)}
                                             className="flex-1 sm:flex-initial text-xs sm:text-sm sm:px-4"
                                          >
                                             {t("task.add_task")}
                                          </Button>
                                       )}
                                       <Button
                                          type="button"
                                          variant="default"
                                          size="sm"
                                          className="flex-1 sm:flex-initial text-xs sm:text-sm sm:px-4 bg-emerald-600 hover:bg-emerald-700 text-white"
                                          disabled={btnLoading}
                                          onClick={() => handleApproveTask(TaskApprovedStatus.APPROVED)}
                                       >
                                          {t("common.approve")}
                                       </Button>
                                    </>
                                 )}
                              </div>
                           )}
                        </div>
                     ) : (
                        <form onSubmit={handleSubmit} className="flex flex-col"><div className="px-6 pt-5 pb-4 space-y-4">
                           {/* Guard and Type */}
                           <div className="grid grid-cols-2 gap-4">
                              <div>
                                 <label className="block text-sm font-medium mb-1">{t("task.guard")}</label>
                                 <Select
                                    value={getFieldProps("guardId").value || ""}
                                    onValueChange={(value) => setFieldValue("guardId", value)}
                                    disabled={isFieldDisabled("guardId") || guardFetching}
                                 >
                                    <SelectTrigger className="input-class h-10 text-sm">
                                       <SelectValue placeholder={t("task.select_guard")} />
                                    </SelectTrigger>
                                    <SelectContent showSearch={true} searchPlaceholder={t("guard_module.search_employee") || "Search employee..."}>
                                       <SelectGroup>
                                          {(guardData || []).map((guard: any) => (
                                             <SelectItem key={guard._id} value={guard._id}>
                                                <EmployeeSelectOption name={guard.name} email={guard.email} />
                                             </SelectItem>
                                          ))}
                                       </SelectGroup>
                                    </SelectContent>
                                 </Select>
                                 <ErrorMessage
                                    name="guardId"
                                    component="p"
                                    className="text-red-600 text-sm mt-1"
                                 />
                              </div>
                              <div>
                                 <label className="block text-sm font-medium mb-1">{t("task.type")}</label>
                                 <Select
                                    value={values.type.toString()}
                                    onValueChange={(value) => setFieldValue("type", Number(value))}
                                 >
                                    <SelectTrigger className="input-class text-muted h-10 text-sm">
                                       <SelectValue placeholder="Select Type" />
                                    </SelectTrigger>
                                    <SelectContent>
                                       <SelectGroup>
                                          <SelectLabel>{t("task.select_type")}</SelectLabel>
                                          <SelectItem value={String(TaskType.DAILY)}>{t("task.daily")}</SelectItem>
                                          <SelectItem value={String(TaskType.WEEKLY)}>{t("task.weekly")}</SelectItem>
                                       </SelectGroup>
                                    </SelectContent>
                                 </Select>
                                 <ErrorMessage
                                    name="type"
                                    component="span"
                                    className="text-red-600 text-sm mt-1"
                                 />
                              </div>
                           </div>
                           {/* Start Date and End Date */}
                           <div className="grid grid-cols-2 gap-4">
                              <div>
                                 <label className="block text-sm font-medium mb-1">{t("task.startDate")}</label>
                                 <AdvanceDatePicker
                                    date={parseLocalYYYYMMDD(values.startDate)}
                                    onDateChange={handleStartDateChange}
                                    placeholder={t("date_time_picker.placeholder")}
                                    minDate={todayInCompanyTz}
                                    today={todayInCompanyTz}
                                    disabled={isFieldDisabled("startDate")}
                                 />
                                 <ErrorMessage
                                    name="startDate"
                                    component="div"
                                    className="text-red-500 text-sm mt-1"
                                 />
                              </div>
                              <div>
                                 <label className="block text-sm font-medium mb-1">{t("task.endDate")}</label>
                                 <AdvanceDatePicker
                                    date={parseLocalYYYYMMDD(values.endDate)}
                                    onDateChange={handleEndDateChange}
                                    placeholder={t("date_time_picker.placeholder")}
                                    minDate={parseLocalYYYYMMDD(values.startDate) ?? todayInCompanyTz}
                                    today={todayInCompanyTz}
                                    disabled={isEndDateDisabled("endDate")}
                                 />
                                 <ErrorMessage
                                    name="endDate"
                                    component="div"
                                    className="text-red-500 text-sm mt-1"
                                 />
                              </div>
                           </div>
                           {/* Images */}
                           <div>
                              {((formik.values.scheduledTaskDocuments &&
                                 formik.values.scheduledTaskDocuments.length > 0) ||
                                 !isViewMode) && (
                                    <label className="block text-sm font-medium mb-1">{t("task.images")}</label>
                                 )}
                              {!isViewMode && (
                                 <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    onChange={handleFileChange}
                                 />
                              )}
                              <div className="flex flex-wrap mt-2 gap-4">
                                 {(formik.values.scheduledTaskDocuments || []).map((file: any, idx: any) => (
                                    <div key={idx} className="group relative cursor-pointer">
                                       <div
                                          className="relative w-24 h-24 bg-transparent rounded-xl border-2 border-border hover:border-indigo-500 transition-colors duration-300 shadow-sm hover:shadow-lg overflow-hidden flex items-center justify-center"
                                          onClick={() => handleClickImage(file.path || "/placeholder.svg")}
                                       >
                                          <Image
                                             src={file.path || "/placeholder.svg"}
                                             alt={`preview-${idx}`}
                                             width={200}
                                             height={200}
                                             className="w-full h-full object-cover rounded-xl transition-transform duration-300 group-hover:scale-105"
                                             onError={(e) => {
                                                e.currentTarget.src =
                                                   "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%23f3f4f6'/%3E%3Ctext x='50' y='50' font-family='Arial' font-size='12' fill='%23666' text-anchor='middle' dy='0.3em'%3EImage%3C/text%3E%3C/svg%3E";
                                             }}
                                          />
                                          <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition duration-300 flex items-center justify-center">
                                             <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                                <div className="bg-white rounded-full p-2 shadow-lg">
                                                   <Eye className="h-5 w-5 text-gray-600" />
                                                </div>
                                             </div>
                                          </div>
                                          {!isViewMode && (
                                             <button
                                                type="button"
                                                className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 z-10 hover:bg-red-600"
                                                onClick={(e) => {
                                                   e.stopPropagation(); // Prevent triggering the image click
                                                   handleRemoveImage(idx);
                                                }}
                                             >
                                                <X className="h-3 w-3" />
                                             </button>
                                          )}
                                       </div>
                                    </div>
                                 ))}
                              </div>
                           </div>
                        </div></form>
                     )}
                  </FormikProvider>
               </div>
            </DialogContent>
         </Dialog>
         {imagePreviewModal && (
            <ImagePreviewModal
               modalOpen={imagePreviewModal}
               modelClose={handleImageModalClose}
               imagePreview={imagePreviewLink}
            />
         )}
      </>
   );
};

export default TaskDetailsModal;
