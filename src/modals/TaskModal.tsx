"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { FC, useState, useMemo, useEffect, useRef } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { toast } from "react-toastify";
import { Loader, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
   Select,
   SelectContent,
   SelectGroup,
   SelectItem,
   SelectLabel,
   SelectTrigger,
   SelectValue,
} from "@/components/ui/select";
import { createZodValidator, handleApiError } from "@/lib/validation";
import "react-time-picker/dist/TimePicker.css";
import { addTaskApi, editTaskApi, getActiveSchedulesForGuard } from "@/actions/taskAction";
import { taskAddValidationSchema } from "@/validation/validations";
import "react-quill/dist/quill.snow.css";
import { getGuardList } from "@/actions/authAction";
import { sitesList } from "@/actions/siteAction";
import { AdvanceDatePicker } from "@/components/ui/AdvanceDatePicker";
import moment from "moment";
import Image from "next/image";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import FileUploader from "@/components/ui/FileUploader";
import IconPdf from "@/components/icons/IconPdf";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone, getTimezoneCurrentDate } from "@/helpers/timezoneHelper";
import { UserType, TaskActiveStatus, TaskType, TaskPriority } from "@/actions/clientCommon";
import { WEEK_OFF_DAYS } from "@/lib/weekOffDays";

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;
const todayDate = new Date().toISOString().split("T")[0];

interface Guard {
   _id: string;
   name: string;
}

interface TaskData {
   _id: string;
   guard?: Guard;
   title: string;
   startDate: string;
   endDate: string;
   type: number;
   userType?: number;
   scheduleId?: string;
   description?: string;
   taskDocument?: any;
   removeTaskDocument?: any;
   priority?: number;
   guardId?: string;
   siteId?: string;
   daysOfWeek?: number[];
   createdBy?: { name: string };
   status?: number;
}

interface Props {
   open: boolean;
   close: () => void;
   editData: TaskData | null;
   t: (key: string) => string;
   viewMode?: boolean;
}

const TaskModal: FC<Props> = ({ open, close, editData, t, viewMode = false }) => {
   const queryClient = useQueryClient();
   const [btnLoading, setBtnLoading] = useState(false);
   const useStore = useAuthStore();
   const { adminData } = useStore();
   const companyTimezone = adminData?.attendanceTimezone;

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

   /** Convert a YYYY-MM-DD string or Date to a Date object at midnight for display in the company timezone. */
   const toCompanyTimezoneDate = (value: Date | string | null | undefined): Date | undefined => {
      if (!value) return undefined;
      const ymd = formatDateInTimezone(value, companyTimezone, "YYYY-MM-DD");
      if (!ymd || ymd === "-") return undefined;
      const parsed = new Date(ymd + "T00:00:00");
      return isNaN(parsed.getTime()) ? undefined : parsed;
   };

   /** Today's date as a Date object in the company timezone (for minDate). */
   const todayInCompanyTz = toCompanyTimezoneDate(getTimezoneCurrentDate(companyTimezone)) ?? new Date();
   const [searchText, setSearchText] = useState("");
   const [currentPage, setCurrentPage] = useState(1);
   const [limit, setLimit] = useState(10);
   const [hasMoreData, setHasMoreData] = useState(true);
   const [listSiteData, setListSiteData] = useState<any>([]);
   const [imagePreviewModal, setImagePreviewModal] = useState(false);
   const [imagePreviewLink, setImagePreviewLink] = useState<string>("");
   const schemaAdd = taskAddValidationSchema(t, companyTimezone);
   const schema = schemaAdd;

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

   const { mutateAsync: addTaskData } = useMutation(
      async (data: any) => {
         return await addTaskApi(data);
      },
      {
         onSuccess: (data: any) => {
            const errorStatus = data?.status;
            if (errorStatus == 2 || errorStatus == 0) {
               if (data?.error && typeof data.error === 'object' && typeof data.error.error === 'string') {
                  toast.error(data.error.error);
               } else if (data?.error && Object.keys(data.error).length > 0) {
                  handleApiError(data?.error, setFieldError);
               } else {
                  toast.error(data?.message || t("common.error"));
               }
            } else {
               const message = data?.message;
               toast.success(message);
               handleClose();
               queryClient.invalidateQueries(["task-list"]);
            }
            setBtnLoading(false);
         },
         onError: (error) => {
            setBtnLoading(false);
         },
      }
   );

   const { mutateAsync: editTaskData } = useMutation(
      async (data: any) => {
         const { taskId, ...rest } = data;
         const payload = {
            taskId: taskId,
            ...rest,
         };
         return await editTaskApi(payload);
      },
      {
         onSuccess: (data: any) => {
            const errorStatus = data?.status;
            if (errorStatus == 2 || errorStatus == 0) {
               if (data?.error && typeof data.error === 'object' && typeof data.error.error === 'string') {
                  toast.error(data.error.error);
               } else if (data?.error && Object.keys(data.error).length > 0) {
                  handleApiError(data?.error, setFieldError);
               } else {
                  toast.error(data?.message || t("common.error"));
               }
            } else {
               const message = data?.message;
               toast.success(message);
               handleClose();
               queryClient.invalidateQueries(["task-list"]);
            }
            setBtnLoading(false);
         },
         onError: (error) => {
            setBtnLoading(false);
         },
      }
   );

   const formik = useFormik({
      enableReinitialize: true,
      initialValues: {
         taskId: editData?._id ?? "",
         userType: editData?.userType ? editData.userType.toString() : String(UserType.GUARD),
         guardId: editData?.userType === UserType.GUARD ? (editData?.guard?._id ?? "") : "",
         siteId: editData?.userType === UserType.SITES ? (editData?.guard?._id ?? "") : "",
         scheduleId: editData?.scheduleId ?? "",
         startDate: editData?.startDate ? formatDateInTimezone(editData.startDate, companyTimezone, "YYYY-MM-DD") : "",
         title: editData?.title ?? "",
         endDate: editData?.endDate ? formatDateInTimezone(editData.endDate, companyTimezone, "YYYY-MM-DD") : "",
         type: editData?.type ? editData.type.toString() : String(TaskType.DAILY),
         description: editData?.description ?? "",
         taskDocument: editData?.taskDocument ?? [],
         removeTaskDocument: editData?.removeTaskDocument ?? [],
         priority: editData?.priority ?? TaskPriority.MEDIUM,
         daysOfWeek: editData?.daysOfWeek ?? [],
      },
      validateOnBlur: false,
      validate: viewMode ? undefined : createZodValidator(schema),
      onSubmit: async (values) => {
         if (viewMode) return;

         setBtnLoading(true);

         let uploadedFileObjects: any = [];
         const newFiles = values.taskDocument.filter((item: any) => item.file && item.file instanceof File);

         const filesToUpload: File[] = newFiles.map((item: any) => item.file);
         console.log("filesToUpload", filesToUpload);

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

         const payload: any = {
            ...values,
            title: values.title?.trim() || "",
            description: values.description?.trim() || "",
            type: Number(values.type),
            userType: Number(values.userType),
            taskDocument: [...uploadedFileObjects],
         };

         if (values.userType === String(UserType.GUARD)) {
            if (values.guardId) payload.guardId = values.guardId;
            delete payload.siteId;
            if (values.type.toString() === String(TaskType.ONE_TIME)) {
               // Schedule is automatically resolved by backend for ONE_TIME tasks
               delete payload.scheduleId;
            }
         } else if (values.userType === String(UserType.SITES)) {
            if (values.siteId) payload.siteId = values.siteId;
            delete payload.guardId;
            delete payload.scheduleId;
         }

         if (values.type.toString() === String(TaskType.ONE_TIME)) {
            delete payload.endDate;
         }

         if (!payload.startDate) delete payload.startDate;
         if (!payload.endDate) delete payload.endDate;
         if (values.type.toString() !== String(TaskType.WEEKLY)) {
            delete payload.daysOfWeek;
         }

         if (editData) {
            await editTaskData(payload);
            setBtnLoading(false);
         } else {
            await addTaskData(payload);
         }
      },
   });

   const {
      handleSubmit,
      resetForm,
      getFieldProps,
      setFieldError,
      setFieldValue,
      setFieldTouched,
      handleChange,
      handleBlur,
      values,
      errors,
      touched,
      setValues,
   } = formik;

   const { data: siteData, isFetching: siteFetching } = useQuery(
      ["sites-list"],
      async () => {
         const response = await sitesList({ isActive: "1" });
         return response?.data;
      },
      {
         enabled: true,
         refetchOnWindowFocus: false,
      }
   );

   const { data: scheduleData, isFetching: scheduleFetching } = useQuery(
      ["active-schedules", values?.guardId],
      async () => {
         if (!values?.guardId) return [];
         const response = await getActiveSchedulesForGuard(values.guardId);
         if (response?.status === 2) {
            return [];
         }
         return response?.data || [];
      },
      {
         enabled: values?.userType === String(UserType.GUARD) && !!values?.guardId,
         refetchOnWindowFocus: false,
      }
   );

   const selectedSchedule = useMemo(() => {
      if (values?.userType !== String(UserType.GUARD) || !scheduleData) return null;
      if (values?.type.toString() === String(TaskType.ONE_TIME)) {
         if (scheduleData.length > 0) return scheduleData[0];
      } else if (values?.scheduleId) {
         return scheduleData.find((s: any) => s.scheduleId === values.scheduleId) || null;
      }
      return null;
   }, [values?.userType, values?.type, values?.scheduleId, scheduleData]);
   const getShiftStartTimeForDay = (
      startTime: string,
      dayDate: moment.Moment | Date,
      timezone: string
   ): moment.Moment | null => {
      if (!startTime || !startTime.includes(":")) return null;
      const dayStart = moment.tz(dayDate, timezone).startOf("day");
      const [hours, minutes] = startTime.split(":").map(Number);
      return dayStart.clone().set({
         hour: hours,
         minute: minutes,
         second: 0,
         millisecond: 0,
      });
   };

   const isTodayShiftPassed = useMemo(() => {
      if (values.type.toString() === String(TaskType.ONE_TIME)) {
         return false;
      }
      if (values.userType !== String(UserType.GUARD) || !selectedSchedule?.shift?.startTime) {
         return false;
      }
      const companyTz = companyTimezone || moment.tz.guess();
      const currentLocalTime = moment.tz(companyTz);
      const todayStart = moment.tz(companyTz).startOf("day");
      const shiftStartToday = getShiftStartTimeForDay(selectedSchedule.shift.startTime, todayStart, companyTz);
      return shiftStartToday ? currentLocalTime.isAfter(shiftStartToday) : false;
   }, [values.type, values.userType, selectedSchedule, companyTimezone]);

   const startDateMin = useMemo(() => {
      let minDate = todayInCompanyTz;
      if (isTodayShiftPassed) {
         const companyTz = companyTimezone || moment.tz.guess();
         minDate = moment.tz(companyTz).add(1, "days").startOf("day").toDate();
      }

      if (values?.userType === String(UserType.GUARD) && selectedSchedule) {
         const schedFrom = toCompanyTimezoneDate(selectedSchedule.fromDate);
         if (schedFrom && schedFrom > minDate) {
            minDate = schedFrom;
         }
         // Cap minDate so it doesn't exceed the schedule's end date (maxDate)
         const schedTo = toCompanyTimezoneDate(selectedSchedule.toDate);
         if (schedTo && minDate > schedTo) {
            minDate = schedTo;
         }
      }
      return minDate;
   }, [values?.userType, selectedSchedule, todayInCompanyTz, isTodayShiftPassed, companyTimezone]);

   const startDateMax = useMemo(() => {
      if (values?.userType === String(UserType.GUARD) && selectedSchedule) {
         return toCompanyTimezoneDate(selectedSchedule.toDate);
      }
      return undefined;
   }, [values?.userType, selectedSchedule]);

   const endDateMin = useMemo(() => {
      const startParsed = parseLocalYYYYMMDD(values?.startDate);
      if (startParsed) return startParsed;

      let minDate = todayInCompanyTz;
      if (isTodayShiftPassed) {
         const companyTz = companyTimezone || moment.tz.guess();
         minDate = moment.tz(companyTz).add(1, "days").startOf("day").toDate();
      }

      if (values?.userType === String(UserType.GUARD) && selectedSchedule) {
         const schedFrom = toCompanyTimezoneDate(selectedSchedule.fromDate);
         if (schedFrom && schedFrom > minDate) {
            minDate = schedFrom;
         }
         // Cap minDate so it doesn't exceed the schedule's end date (maxDate)
         const schedTo = toCompanyTimezoneDate(selectedSchedule.toDate);
         if (schedTo && minDate > schedTo) {
            minDate = schedTo;
         }
      }
      return minDate;
   }, [values?.startDate, values?.userType, selectedSchedule, todayInCompanyTz, isTodayShiftPassed, companyTimezone]);

   const endDateMax = useMemo(() => {
      if (values?.userType === String(UserType.GUARD) && selectedSchedule) {
         return toCompanyTimezoneDate(selectedSchedule.toDate);
      }
      return undefined;
   }, [values?.userType, selectedSchedule]);

   const allowedDaysOfWeek = useMemo<number[]>(() => {
      if (!values.startDate || !values.endDate) {
         return [0, 1, 2, 3, 4, 5, 6];
      }
      const start = moment(values.startDate, "YYYY-MM-DD");
      const end = moment(values.endDate, "YYYY-MM-DD");
      if (!start.isValid() || !end.isValid()) {
         return [0, 1, 2, 3, 4, 5, 6];
      }

      const days = new Set<number>();
      let current = start.clone();
      const diffInDays = end.diff(start, "days");
      if (diffInDays >= 6) {
         return [0, 1, 2, 3, 4, 5, 6];
      }

      while (current.isSameOrBefore(end)) {
         days.add(current.day());
         current.add(1, "days");
      }
      return Array.from(days).sort((a, b) => a - b);
   }, [values.startDate, values.endDate]);

   const isAllAllowedSelected = useMemo(() => {
      const selected = values.daysOfWeek || [];
      if (allowedDaysOfWeek.length === 0) return false;
      return allowedDaysOfWeek.every(day => selected.includes(day));
   }, [allowedDaysOfWeek, values.daysOfWeek]);

   useEffect(() => {
      if (viewMode) return;
      const selected = values.daysOfWeek || [];
      if (values.type.toString() === String(TaskType.WEEKLY) && selected.length > 0) {
         const filtered = selected.filter((day: number) => allowedDaysOfWeek.includes(day));
         if (filtered.length !== selected.length) {
            setFieldValue("daysOfWeek", filtered);
         }
      }
   }, [allowedDaysOfWeek, values.daysOfWeek, values.type, setFieldValue, viewMode]);

   useEffect(() => {
      if (viewMode) return;
      if (isTodayShiftPassed) {
         const companyTz = companyTimezone || moment.tz.guess();
         const todayStr = moment.tz(companyTz).format("YYYY-MM-DD");

         // Do not wipe if it's the last day of the schedule and they have no other choice
         const isLastDay = selectedSchedule && toCompanyTimezoneDate(selectedSchedule.toDate) &&
            moment.tz(toCompanyTimezoneDate(selectedSchedule.toDate), companyTz).format("YYYY-MM-DD") === todayStr;

         if (!isLastDay) {
            if (values.startDate === todayStr) {
               setFieldValue("startDate", "");
            }
            if (values.endDate === todayStr) {
               setFieldValue("endDate", "");
            }
         }
      }
   }, [isTodayShiftPassed, values.startDate, values.endDate, companyTimezone, setFieldValue, viewMode, selectedSchedule]);

   console.log({ values })
   // Helper function to determine if field should be disabled
   const isFieldDisabled = (fieldName?: string) => {
      if (viewMode) return true;
      if (editData && (fieldName === "guardId" || fieldName === "siteId" || fieldName === "userType" || fieldName === "type")) return true;
      if (editData && values.startDate && new Date(values.startDate) < new Date(todayDate) && values.type.toString() !== String(TaskType.ONE_TIME)) {
         return fieldName === "startDate";
      }
      return false;
   };

   const isEndDateDisabled = (fieldName?: string) => {
      if (viewMode) return true;
      if (editData && (fieldName === "guardId" || fieldName === "siteId" || fieldName === "userType" || fieldName === "type")) return true;
      if (editData && values.endDate && new Date(values.endDate) < new Date(todayDate) && values.type.toString() !== String(TaskType.ONE_TIME)) {
         return fieldName === "startDate" || fieldName === "endDate";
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
   };

   useEffect(() => {
      if (editData?.taskDocument && editData.taskDocument.length > 0) {
         const formattedImages = editData.taskDocument.map((doc: any) => {
            const imagePath = `${BASE_URL}/${doc.fileUrl}`;
            return {
               path: imagePath,
               name: doc.name,
               _id: doc._id,
            };
         });
         formik.setFieldValue("taskDocument", formattedImages);
      }
   }, [editData]);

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
      if (viewMode) return;
      if (date) {
         const dateStr = dateToYYYYMMDD(date);
         setFieldValue("startDate", dateStr);
      } else {
         setFieldValue("startDate", "");
      }
      setFieldError("startDate", ""); // Clear error when date is selected or cleared
      if (values.type.toString() !== String(TaskType.ONE_TIME) && values.endDate && date && moment(date).startOf("day").isAfter(moment(values.endDate).startOf("day"))) {
         setFieldValue("endDate", "");
      }
   };

   const handleEndDateChange = (date: Date | undefined) => {
      if (viewMode) return;
      if (date) {
         setFieldValue("endDate", dateToYYYYMMDD(date));
      } else {
         setFieldValue("endDate", "");
      }
      setFieldError("endDate", ""); // Clear error when date is selected or cleared
   };

   const fileInputRef = useRef<HTMLInputElement | null>(null);

   // const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
   const handleFileChange = async (files: File[]) => {
      if (files.length === 0) return;
      if (viewMode) return;
      // const files = Array.from(e.target.files || []);
      const selectedFiles = formik.values.taskDocument || [];
      const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp", "application/pdf"];
      // File validation logic
      if (files.length + selectedFiles.length > 5) {
         toast.error(t("leave.max_file_limit"));
         return;
      }

      const hasInvalidType = files.some((file) => !allowedTypes.includes(file.type));
      if (hasInvalidType) {
         toast.error(t("task.invalid_file_type"));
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
         file,
         name: file.name,
         size: file.size,
         type: file.type,
         path: URL.createObjectURL(file),
         thumbnail: null,
      }));

      formik.setFieldValue("taskDocument", [...(formik.values.taskDocument || []), ...uploadedDocs]);

      if (fileInputRef.current) {
         fileInputRef.current.value = "";
      }
   };

   const isPDF = (file: any) => {
      const fileName = file?.name || file?.path || "";
      const pdfExt = fileName?.toLowerCase().endsWith(".pdf");
      if (pdfExt) {
         return true;
      } else {
         return false;
      }
   };

   const handleRemoveImage = (removeIndex: number) => {
      if (viewMode) return;

      const removedItem = formik.values.taskDocument[removeIndex];
      if (removedItem && removedItem._id) {
         const updatedRemoveDocs = [...(formik.values.removeTaskDocument || []), removedItem._id];
         formik.setFieldValue("removeTaskDocument", updatedRemoveDocs);
      }

      const updatedDocs = formik.values.taskDocument.filter((_: any, i: number) => i !== removeIndex);
      formik.setFieldValue("taskDocument", updatedDocs);
   };

   // Get modal title based on mode
   const getModalTitle = () => {
      if (viewMode) return t("task.view_task");
      if (editData) return t("task.edit_task");
      return t("task.add_task");
   };

   // Get button text based on mode
   const getButtonText = () => {
      if (viewMode) return t("task.close");
      return editData ? t("common.update") : t("common.submit");
   };

   // Helper function to get guard name
   const getGuardName = () => {
      if (!values.guardId || !guardData) return "N/A";
      const guard = guardData.find((g: any) => g._id === values.guardId);
      return guard ? guard.name : "N/A";
   };

   // Helper function to get type label
   const getTypeLabel = () => {
      if (values.type === String(TaskType.DAILY)) return t("task.daily");
      if (values.type === String(TaskType.WEEKLY)) return t("task.weekly");
      return t("task.one_time");
   };

   const handleClickImage = (imageUrl: string) => {
      setImagePreviewLink(imageUrl);
      setImagePreviewModal(true);
   };

   // Handle image modal close
   const handleImageModalClose = () => {
      setImagePreviewLink("");
      setImagePreviewModal(false);
   };

   useHeadlessDialogEscapeClose(open, handleClose);

   return (
      <>
         <Dialog
            open={open}
            onOpenChange={v => {
               if (!v) {
                  close();
               }
            }}>



            <DialogContent onInteractOutside={(e) => e.preventDefault()}>
               <DialogHeader><DialogTitle>
                  {getModalTitle()}
               </DialogTitle></DialogHeader>
               <div className="dialog-body">
                  {viewMode ? (
                     // View Mode - Display data using HTML tags without input fields
                     <div className="space-y-6 px-6 py-4">
                        {/* Task Details Header */}
                        <div className="flex flex-row items-center gap-3">
                           <h2 className="text-xl font-bold text-foreground truncate">
                              {values.title || "Untitled Task"}
                           </h2>
                           <Badge variant="lightPrimary" className="shrink-0">
                              {getTypeLabel()}
                           </Badge>
                        </div>

                        {/* Task Information Card */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                           {/* Assignee Type */}
                           <div>
                              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                 {t("task.assignee_type")}
                              </span>
                              <span className="text-base font-medium text-foreground break-words">
                                 {values.userType === String(UserType.SITES) ? t("task.site") : t("task.employee")}
                              </span>
                           </div>

                           {/* Priority */}
                           <div>
                              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                 {t("task.priority")}
                              </span>
                              <div className="text-base font-medium text-foreground break-words">
                                 {(() => {
                                    const p = values.priority;
                                    const num = Number(p);
                                    let label = t("task.medium");
                                    let variant: "lightSuccess" | "lightPrimary" | "lightOrange" | "lightDanger" | "lightWarning" | "default" = "lightWarning";

                                    if (num === TaskPriority.LOW) {
                                       label = t("task.low");
                                       variant = "lightSuccess";
                                    } else if (num === TaskPriority.HIGH) {
                                       label = t("task.high");
                                       variant = "lightOrange";
                                    } else if (num === TaskPriority.URGENT) {
                                       label = t("task.urgent");
                                       variant = "lightDanger";
                                    }

                                    return <Badge variant={variant as any} className="shrink-0">{label}</Badge>;
                                 })()}
                              </div>
                           </div>

                           {/* Start Date */}
                           <div>
                              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                 {t("task.startDate")}
                              </span>
                              <span className="text-base font-medium text-foreground break-words">
                                 {values.startDate || "N/A"}
                              </span>
                           </div>

                           {/* End Date */}
                           <div>
                              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                 {t("task.endDate")}
                              </span>
                              <span className="text-base font-medium text-foreground break-words">
                                 {values.endDate || "N/A"}
                              </span>
                           </div>

                           {/* Assignee */}
                           <div>
                              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                 {values.userType === String(UserType.SITES) ? t("task.site") : t("task.guard")}
                              </span>
                              <span className="text-base font-medium text-foreground break-words">
                                 {values.userType === String(UserType.SITES)
                                    ? (editData?.guard?.name || "N/A")
                                    : getGuardName()}
                              </span>
                           </div>

                           {/* Schedule */}
                           {values.userType === String(UserType.GUARD) && values.type.toString() !== String(TaskType.ONE_TIME) && (
                              <div>
                                 <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                    {t("task.schedule")}
                                 </span>
                                 <span className="text-base font-medium text-foreground break-words">
                                    {selectedSchedule?.label || editData?.scheduleId || "N/A"}
                                 </span>
                              </div>
                           )}

                           {/* Days of Week (Weekly tasks) */}
                           {values.type.toString() === String(TaskType.WEEKLY) && values.daysOfWeek && values.daysOfWeek.length > 0 && (
                              <div className="sm:col-span-2">
                                 <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                    {t("task.days_of_week") || "Days of Week"}
                                 </span>
                                 <div className="flex flex-wrap gap-2 mt-1">
                                    {values.daysOfWeek.map((dayVal) => {
                                       const dayObj = WEEK_OFF_DAYS.find((d) => d.value === dayVal);
                                       return (
                                          <Badge key={dayVal} variant="lightPrimary">
                                             {dayObj ? t(dayObj.labelKey) : dayVal}
                                          </Badge>
                                       );
                                    })}
                                 </div>
                              </div>
                           )}

                           {/* Created By */}
                           {editData?.createdBy?.name && (
                              <div>
                                 <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                    {t("task.created_by") || "Created By"}
                                 </span>
                                 <span className="text-base font-medium text-foreground break-words">
                                    {editData.createdBy.name}
                                 </span>
                              </div>
                           )}

                           {/* Status */}
                           {editData?.status !== undefined && (
                              <div>
                                 <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                    {t("common.status")}
                                 </span>
                                 <span className="text-base font-medium text-foreground break-words">
                                    <Badge variant={editData.status === TaskActiveStatus.ACTIVE ? "lightSuccess" : "lightDanger"}>
                                       {editData.status === TaskActiveStatus.ACTIVE ? t("common.actived") : t("common.inactived")}
                                    </Badge>
                                 </span>
                              </div>
                           )}

                           {/* Description */}
                           {values.description && (
                              <div className="sm:col-span-2">
                                 <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                    {t("task.description")}
                                 </span>
                                 <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                                    {values.description}
                                 </p>
                              </div>
                           )}
                        </div>

                        {/* Images Gallery */}
                        {values.taskDocument && values.taskDocument.length > 0 && (
                           <div className="bg-card rounded-xl border border-border shadow-sm p-5">
                              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-4">
                                 Task Images ({values.taskDocument.length})
                              </span>
                              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                                 {values.taskDocument.map((file: any, idx: any) => (
                                    <div
                                       key={idx}
                                       className="relative aspect-square border-2 border-border rounded-lg overflow-hidden transition-colors"
                                    >
                                       {isPDF(file) ? (
                                          <IconPdf handleClick={() => window.open(file?.path, "_blank")} />
                                       ) : (
                                          <Image
                                             src={file.path}
                                             alt={`Task image ${idx + 1}`}
                                             className="object-cover hover:scale-105 cursor-pointer transition-transform duration-200"
                                             fill
                                             onClick={() =>
                                                handleClickImage(
                                                   file.path ? file.path : "/assets/images/user-dummy.jpg"
                                                )
                                             }
                                          />
                                       )}
                                    </div>
                                 ))}
                              </div>
                           </div>
                        )}
                     </div>
                  ) : (
                     // Edit/Add Mode - Display form inputs
                     <FormikProvider value={formik}>
                        <form onSubmit={handleSubmit} className="flex flex-col"><div className="px-6 pt-5 pb-4 space-y-4">
                           <div className="p-4 max-h-[500px] overflow-y-auto overflow-x-visible space-y-2.5">
                              {/* Task Type */}
                              <div>
                                 <label htmlFor="type" className="block text-sm font-medium mb-2">
                                    {t("task.type")}
                                    <span className="text-red-600">*</span>
                                 </label>
                                 <Select
                                    value={values.type.toString()}
                                    onValueChange={(value) => {
                                       setValues({
                                          ...values,
                                          type: value,
                                       });
                                    }}
                                    disabled={isFieldDisabled("type")}
                                 >
                                    <SelectTrigger className="input-class text-muted h-10 text-sm">
                                       <SelectValue placeholder={t("task.select_type")} />
                                    </SelectTrigger>
                                    <SelectContent>
                                       <SelectGroup>
                                          <SelectLabel>{t("task.select_type")}</SelectLabel>
                                          <SelectItem value={String(TaskType.ONE_TIME)}> {t("task.one_time")}</SelectItem>
                                          <SelectItem value={String(TaskType.DAILY)}> {t("task.daily")}</SelectItem>
                                          <SelectItem value={String(TaskType.WEEKLY)}> {t("task.weekly")}</SelectItem>
                                       </SelectGroup>
                                    </SelectContent>
                                 </Select>
                                 <ErrorMessage
                                    name="type"
                                    component="span"
                                    className="text-red-600 text-sm mt-1"
                                 />
                              </div>

                              {/* Title */}
                              <div>
                                 <label htmlFor="name" className="block text-sm font-medium mb-2">
                                    {t("task.title")}
                                    <span className="text-red-600">*</span>
                                 </label>
                                 <Input
                                    id="name"
                                    type="text"
                                    placeholder={t("task.enter_title")}
                                    // labelText={t("task.title")}
                                    {...getFieldProps("title")}
                                    onBlur={(e) => {
                                       setFieldValue("title", e.target.value.trim());
                                       handleBlur(e);
                                    }}
                                 />
                                 <ErrorMessage
                                    name="title"
                                    component="span"
                                    className="pt-1 text-red-600 text-sm"
                                 />
                              </div>

                              {/* Assignee Type and Assignee */}
                              <div className="grid md:grid-cols-2 grid-cols-1 gap-4">
                                 {adminData?.userType !== UserType.SITES && (
                                    <div>
                                       <label htmlFor="userType" className="block text-sm font-medium mb-2">
                                          {t("task.assignee_type")}
                                          <span className="text-red-600">*</span>
                                       </label>
                                       <Select
                                          value={values.userType}
                                          onValueChange={(value) => {
                                             setValues({
                                                ...values,
                                                userType: value,
                                                guardId: "",
                                                siteId: "",
                                                scheduleId: "",
                                             });
                                             setFieldTouched("guardId", true);
                                             setFieldTouched("siteId", true);
                                             setFieldTouched("scheduleId", true);
                                          }}
                                          disabled={!!editData}
                                       >
                                          <SelectTrigger className="input-class h-10 text-sm">
                                             <SelectValue placeholder={t("task.assignee_type")} />
                                          </SelectTrigger>
                                          <SelectContent>
                                             <SelectItem value={String(UserType.GUARD)}>{t("task.employee")}</SelectItem>
                                             <SelectItem value={String(UserType.SITES)}>{t("task.site")}</SelectItem>
                                          </SelectContent>
                                       </Select>
                                    </div>
                                 )}

                                 <div className={adminData?.userType === UserType.SITES ? "md:col-span-2" : ""}>
                                    <label htmlFor={values.userType?.toString() === String(UserType.SITES) ? "siteId" : "guardId"} className="block text-sm font-medium mb-2">
                                       {values.userType?.toString() === String(UserType.SITES) ? t("task.site") : t("task.guard")}
                                       <span className="text-red-600">*</span>
                                    </label>
                                    {values.userType?.toString() === String(UserType.SITES) ? (
                                       <>
                                          <Select
                                             value={values.siteId || ""}
                                             onValueChange={(value) => {
                                                setFieldTouched("siteId", true);
                                                setFieldValue("siteId", value);
                                             }}
                                             disabled={!!editData || siteFetching}
                                          >
                                             <SelectTrigger className="input-class h-10 text-sm">
                                                <SelectValue placeholder={t("task.select_site")} />
                                             </SelectTrigger>
                                             <SelectContent showSearch={true} searchPlaceholder={t("task.select_site")}>
                                                <SelectGroup>
                                                   {(siteData || []).map((site: any) => (
                                                      <SelectItem key={site._id} value={site._id}>
                                                         {site.name}
                                                      </SelectItem>
                                                   ))}
                                                </SelectGroup>
                                             </SelectContent>
                                          </Select>
                                          <ErrorMessage
                                             name="siteId"
                                             component="p"
                                             className="text-red-600 text-sm mt-1"
                                          />
                                       </>
                                    ) : (
                                       <>
                                          <Select
                                             value={values.guardId || ""}
                                             onValueChange={(value) => {
                                                setFieldTouched("guardId", true);
                                                setFieldValue("guardId", value);
                                             }}
                                             disabled={!!editData || guardFetching}
                                          >
                                             <SelectTrigger className="input-class h-10 text-sm">
                                                <SelectValue placeholder={t("task.select_guard")} />
                                             </SelectTrigger>
                                             <SelectContent showSearch={true} searchPlaceholder={t("guard_module.search_employee") || "Search employee..."}>
                                                <SelectGroup>
                                                   {(guardData || []).map((guard: any) => (
                                                      <SelectItem key={guard._id} value={guard._id}>
                                                         {guard.name}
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
                                       </>
                                    )}
                                 </div>
                              </div>

                              {/* Schedule */}
                              {values.userType === String(UserType.GUARD) && values.type.toString() === String(TaskType.ONE_TIME) && (
                                 <div>
                                    <label className="block text-sm font-medium mb-2">
                                       {t("task.current_schedule")}
                                    </label>
                                    <Select disabled value={selectedSchedule?.scheduleId || ""}>
                                       <SelectTrigger className="input-class h-10 text-sm">
                                          <div className="overflow-hidden text-ellipsis whitespace-nowrap">
                                             {scheduleFetching ? (
                                                t("common.loading")
                                             ) : selectedSchedule ? (
                                                <span title={selectedSchedule.label} className="text-foreground">{selectedSchedule.label}</span>
                                             ) : values.guardId ? (
                                                <span className="text-muted-foreground">{t("task.select_guard_first") || "Select Employee First"}</span>
                                             ) : (
                                                <span className="text-muted-foreground">{t("task.select_guard_first")}</span>
                                             )}
                                          </div>
                                       </SelectTrigger>
                                    </Select>
                                    {values.guardId && !scheduleFetching && !selectedSchedule && (
                                       <p className="text-red-600 text-sm mt-1">{t("task.no_active_schedule_for_guard")}</p>
                                    )}
                                 </div>
                              )}

                              {values.userType === String(UserType.GUARD) && values.type.toString() !== String(TaskType.ONE_TIME) && (
                                 <div>
                                    <label htmlFor="scheduleId" className="block text-sm font-medium mb-2">
                                       {t("task.schedule")}
                                       <span className="text-red-600">*</span>
                                    </label>
                                    <Select
                                       value={values.scheduleId || ""}
                                       onValueChange={(value) => setFieldValue("scheduleId", value)}
                                       disabled={!!editData || scheduleFetching || !values.guardId || (!scheduleData || scheduleData.length === 0)}
                                    >
                                       <SelectTrigger className="input-class h-10 text-sm">
                                          <SelectValue placeholder={!values.guardId ? (t("task.select_guard_first") || "Select Employee First") : t("task.select_schedule")} />
                                       </SelectTrigger>
                                       <SelectContent showSearch={true} searchPlaceholder={t("task.select_schedule")}>
                                          <SelectGroup>
                                             {(scheduleData || []).map((schedule: any) => (
                                                <SelectItem key={schedule.scheduleId} value={schedule.scheduleId}>
                                                   {schedule.label || schedule.name || schedule.scheduleId}
                                                </SelectItem>
                                             ))}
                                          </SelectGroup>
                                       </SelectContent>
                                    </Select>
                                    {values.guardId && !scheduleFetching && (!scheduleData || scheduleData.length === 0) ? (
                                       <p className="text-red-600 text-sm mt-1">{t("task.no_active_schedule_for_guard")}</p>
                                    ) : (
                                       <ErrorMessage
                                          name="scheduleId"
                                          component="p"
                                          className="text-red-600 text-sm mt-1"
                                       />
                                    )}
                                 </div>
                              )}

                              {/* Start Date and End Date */}
                              <div className={values.type.toString() === String(TaskType.ONE_TIME) ? "w-full" : "grid md:grid-cols-2 grid-cols-1 gap-4"}>
                                 <div>
                                    <label htmlFor="startDate" className="block text-sm font-medium mb-2">
                                       {values.type.toString() === String(TaskType.ONE_TIME) ? (t("common.date") || "Date") : t("task.startDate")}
                                       <span className="text-red-600">*</span>
                                    </label>
                                    <AdvanceDatePicker
                                       date={parseLocalYYYYMMDD(values.startDate)}
                                       onDateChange={handleStartDateChange}
                                       placeholder={t("date_time_picker.placeholder")}
                                       minDate={startDateMin}
                                       maxDate={startDateMax}
                                       today={todayInCompanyTz}
                                       disabled={isFieldDisabled("startDate") || (values.userType === String(UserType.GUARD) && !!values.guardId && !scheduleFetching && (!scheduleData || scheduleData.length === 0))}
                                    />
                                    {errors.startDate && touched.startDate && (
                                       <div className="text-red-600 text-sm mt-1">
                                          {values.type.toString() === String(TaskType.ONE_TIME)
                                             ? (t("task.date_required") || "Date is required")
                                             : (t("task.start_date_required") || "Start date is required")}
                                       </div>
                                    )}
                                 </div>

                                 {values.type.toString() !== String(TaskType.ONE_TIME) && (
                                    <div>
                                       <label htmlFor="endDate" className="block text-sm font-medium mb-2">
                                          {t("task.endDate")}
                                          <span className="text-red-600">*</span>
                                       </label>
                                       <AdvanceDatePicker
                                          date={parseLocalYYYYMMDD(values.endDate)}
                                          onDateChange={handleEndDateChange}
                                          placeholder={t("date_time_picker.placeholder")}
                                          minDate={endDateMin}
                                          maxDate={endDateMax}
                                          today={todayInCompanyTz}
                                          disabled={isEndDateDisabled("endDate") || (values.userType === String(UserType.GUARD) && !!values.guardId && !scheduleFetching && (!scheduleData || scheduleData.length === 0))}
                                       />
                                       <ErrorMessage
                                          name="endDate"
                                          component="div"
                                          className="text-red-600 text-sm mt-1"
                                       />
                                    </div>
                                 )}
                              </div>

                              {values.type.toString() === String(TaskType.WEEKLY) && (
                                 <div>
                                    <label className="block text-sm font-medium mb-2">
                                       {t("task.repeat_on")}
                                       <span className="text-red-600">*</span>
                                    </label>
                                    <div className="flex flex-wrap gap-4 items-center">
                                       {WEEK_OFF_DAYS.map(({ value: dayIndex, labelKey }) => {
                                          const isChecked = (values.daysOfWeek || []).includes(dayIndex);
                                          const isAllowed = allowedDaysOfWeek.includes(dayIndex) && !(values.userType === String(UserType.GUARD) && !!values.guardId && !scheduleFetching && (!scheduleData || scheduleData.length === 0));
                                          return (
                                             <label
                                                key={dayIndex}
                                                className={`flex items-center space-x-2 ${isAllowed ? "cursor-pointer" : "cursor-not-allowed opacity-50"}`}
                                             >
                                                <input
                                                   type="checkbox"
                                                   checked={isChecked}
                                                   disabled={!isAllowed}
                                                   onChange={(e) => {
                                                      const currentSelected = values.daysOfWeek || [];
                                                      if (e.target.checked) {
                                                         setFieldValue("daysOfWeek", [...currentSelected, dayIndex]);
                                                      } else {
                                                         setFieldValue("daysOfWeek", currentSelected.filter((d: number) => d !== dayIndex));
                                                      }
                                                   }}
                                                   className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 disabled:cursor-not-allowed"
                                                />
                                                <span className="text-sm text-gray-700 dark:text-gray-300">
                                                   {t(labelKey)}
                                                </span>
                                             </label>
                                          );
                                       })}
                                       <label className={`flex items-center space-x-2 ${!(values.userType === String(UserType.GUARD) && !!values.guardId && !scheduleFetching && (!scheduleData || scheduleData.length === 0)) ? "cursor-pointer" : "cursor-not-allowed opacity-50"}`}>
                                          <input
                                             type="checkbox"
                                             checked={isAllAllowedSelected}
                                             disabled={values.userType === String(UserType.GUARD) && !!values.guardId && !scheduleFetching && (!scheduleData || scheduleData.length === 0)}
                                             onChange={() => {
                                                if (isAllAllowedSelected) {
                                                   setFieldValue("daysOfWeek", []);
                                                } else {
                                                   setFieldValue("daysOfWeek", allowedDaysOfWeek);
                                                }
                                             }}
                                             className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 disabled:cursor-not-allowed cursor-pointer"
                                          />
                                          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                             {isAllAllowedSelected ? t("task.deselect_all") : t("task.select_all")}
                                          </span>
                                       </label>
                                    </div>
                                    <ErrorMessage
                                       name="daysOfWeek"
                                       component="div"
                                       className="text-red-600 text-sm mt-1"
                                    />
                                 </div>
                              )}

                              {/* Priority */}
                              <div>
                                 <label htmlFor="priority" className="block text-sm font-medium mb-2">
                                    {t("task.priority")}
                                    <span className="text-red-600">*</span>
                                 </label>
                                 <Select
                                    value={values.priority ? values.priority.toString() : String(TaskPriority.MEDIUM)}
                                    onValueChange={(value) => setFieldValue("priority", Number(value))}
                                 >
                                    <SelectTrigger className="input-class text-muted h-10 text-sm">
                                       <SelectValue placeholder={t("task.priority")} />
                                    </SelectTrigger>
                                    <SelectContent>
                                       <SelectGroup>
                                          <SelectItem value={String(TaskPriority.LOW)}>{t("task.low")}</SelectItem>
                                          <SelectItem value={String(TaskPriority.MEDIUM)}>{t("task.medium")}</SelectItem>
                                          <SelectItem value={String(TaskPriority.HIGH)}>{t("task.high")}</SelectItem>
                                          <SelectItem value={String(TaskPriority.URGENT)}>{t("task.urgent")}</SelectItem>
                                       </SelectGroup>
                                    </SelectContent>
                                 </Select>
                                 <ErrorMessage
                                    name="priority"
                                    component="span"
                                    className="text-red-600 text-sm mt-1"
                                 />
                              </div>

                              {/* Description */}
                              <div>
                                 <label htmlFor="description" className="block text-sm font-medium mb-2">
                                    {t("task.description")}
                                    <span className="text-red-600">*</span>
                                 </label>
                                 <textarea
                                    id="description"
                                    name="description"
                                    value={values.description}
                                    onChange={handleChange}
                                    onBlur={(e) => {
                                       setFieldValue("description", e.target.value.trim());
                                       handleBlur(e);
                                    }}
                                    placeholder={t("task.enter_description")}
                                    className="flex min-h-[100px] w-full rounded-md text-secondary dark:text-white/80 border border-input outline-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-input bg-transparent disabled:cursor-not-allowed disabled:opacity-50 p-3 resize-none"
                                 />
                                 <ErrorMessage
                                    name="description"
                                    component="span"
                                    className="pt-1 text-red-600 text-sm"
                                 />
                              </div>

                              {/* Images */}
                              <div>
                                 <label className="block text-sm font-medium mb-2">
                                    {t("task.upload_image")}
                                 </label>
                                 <FileUploader
                                    // ref={fileInputRef}
                                    onChange={handleFileChange}
                                    multiple
                                    maxFiles={5}
                                    accept="image/*"
                                    className="my-custom-class"
                                    selectedFiles={values.taskDocument || []}
                                    selectFileText={t("common.select_image")}
                                    selectedFilesText={t("common.image_selected")}
                                    fileTypeText={t("common.supported_guard_file_types")}
                                 />
                                 <ErrorMessage
                                    name="taskDocument"
                                    component="div"
                                    className="block mt-1 pt-1  text-red-600 text-sm"
                                 />

                                 <div className="flex flex-wrap mt-2 gap-2">
                                    {(formik.values.taskDocument || []).map((file: any, idx: any) => (
                                       <div
                                          key={idx}
                                          className="relative w-24 h-24 border border-input rounded overflow-hidden"
                                       >
                                          {isPDF(file) ? (
                                             <IconPdf />
                                          ) : (
                                             <Image
                                                src={file.path}
                                                alt={`preview - ${idx}`}
                                                className="object-cover"
                                                fill
                                             />
                                          )}
                                          <button
                                             type="button"
                                             onClick={() => handleRemoveImage(idx)}
                                             className="absolute top-1 right-1 bg-white rounded-full p-1 shadow"
                                          >
                                             <X className="w-4 h-4 text-red-600" />
                                          </button>
                                       </div>
                                    ))}
                                 </div>
                              </div>
                           </div>
                           <div className="px-4 py-2 border-t border-gray-200 dark:border-gray-700 flex items-center justify-end gap-2">
                              <Button type="submit" disabled={btnLoading} className="w-full">
                                 {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : getButtonText()}
                              </Button>
                           </div>
                        </div></form>
                     </FormikProvider>
                  )}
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

export default TaskModal;
