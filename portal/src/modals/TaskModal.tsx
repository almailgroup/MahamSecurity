"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { FC, useState, useMemo, useEffect, useRef } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { useParams } from "next/navigation";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { toast } from "react-toastify";
import { Loader, X, Eye } from "lucide-react";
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
import { EmployeeSelectOption } from "@/components/common/EmployeeSelectOption";
import { createZodValidator, handleApiError } from "@/lib/validation";
import "react-time-picker/dist/TimePicker.css";
import { addTaskApi, editTaskApi, getActiveSchedulesForGuard } from "@/actions/taskAction";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";
import { taskAddValidationSchema } from "@/validation/validations";
import "react-quill/dist/quill.snow.css";
import { getGuardList } from "@/actions/authAction";
import { siteSupervisorList } from "@/actions/siteSupervisorAction";
import { AdvanceDatePicker } from "@/components/ui/AdvanceDatePicker";
import moment from "moment-timezone";
import Image from "next/image";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import {
   buildS3ThumbnailKey,
   mapUploadedDocumentsWithThumbnails,
   s3PublicUrl,
} from "@/helpers/s3ThumbnailHelper";
import FileUploader from "@/components/ui/FileUploader";
import IconPdf from "@/components/icons/IconPdf";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone, getTimezoneCurrentDate, getTimezoneTodayLocalDate } from "@/helpers/timezoneHelper";
import { UserType, TaskActiveStatus, TaskType, TaskPriority } from "@/actions/clientCommon";
import { WEEK_OFF_DAYS } from "@/lib/weekOffDays";
import { normalizeAppLanguage } from "@/i18n/settings";
import { localizeFormattedDateDigits } from "@/utils/numeralUtils";

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;
const todayDate = new Date().toISOString().split("T")[0];

interface Guard {
   _id: string;
   name: string;
}

interface TaskData {
   _id: string;
   guard?: Guard;
   siteSupervisor?: Guard;
   title: string;
   startDate: string;
   endDate: string;
   type: number;
   userType?: number;
   scheduleId?: string;
   scheduleLabel?: string;
   description?: string;
   taskDocument?: any;
   removeTaskDocument?: any;
   priority?: number;
   guardId?: string;
   siteSupervisorId?: string;
   siteId?: string; // legacy response alias
   daysOfWeek?: number[];
   createdBy?: { name: string };
   createdAt?: string;
   status?: number;
}

interface Props {
   open: boolean;
   close: () => void;
   editData: TaskData | null;
   t: (key: string) => string;
   viewMode?: boolean;
   /** When true (e.g. Incomplete → Add Task), lock assignee type + site/guard. */
   lockAssignee?: boolean;
   /** Prefill assignee type when opening from Employees / Site Supervisors tab. */
   defaultUserType?: number;
   /** Hide assignee-type selector and keep it locked to defaultUserType / editData. */
   lockUserType?: boolean;
}

const TaskModal: FC<Props> = ({
   open,
   close,
   editData,
   t,
   viewMode = false,
   lockAssignee = false,
   defaultUserType,
   lockUserType = false,
}) => {
   const queryClient = useQueryClient();
   const [btnLoading, setBtnLoading] = useState(false);
   const useStore = useAuthStore();
   const { adminData } = useStore();
   const companyTimezone = adminData?.attendanceTimezone;
   const params = useParams() as { lng: string };
   const uiLng = normalizeAppLanguage(params?.lng);
   // Prefill-only objects (e.g. Incomplete → Add Task) have no _id — treat as create, not edit.
   const isExistingTask = Boolean(editData?._id);
   const isAssigneeLocked = isExistingTask || lockAssignee;
   const isUserTypeLocked = isAssigneeLocked || lockUserType;
   const resolvedDefaultUserType = editData?.userType
      ? editData.userType.toString()
      : String(defaultUserType ?? UserType.GUARD);
   const isScheduleBoundAssignee = (userTypeValue: string | number | undefined) =>
      String(userTypeValue) === String(UserType.GUARD) ||
      String(userTypeValue) === String(UserType.SITE_SUPERVISOR);

   /** Rebuild schedule option text in the current UI language (API label may use a stale locale). */
   const getScheduleDisplayLabel = (schedule: {
      label?: string;
      scheduleLabel?: string;
      name?: string;
      scheduleId?: string;
      fromDate?: string | Date;
      toDate?: string | Date;
   }) => {
      const rawLabel = schedule?.label || schedule?.scheduleLabel;
      if (!schedule?.fromDate || !schedule?.toDate) {
         if (rawLabel && rawLabel.includes("|")) {
            const parts = rawLabel.split("|");
            const name = parts[0].trim();
            const datesPart = parts[1].trim();
            const dateSplit = datesPart.split(/\s+(?:to|->|→)\s+/i);
            if (dateSplit.length === 2) {
               const tz = companyTimezone && moment.tz.zone(companyTimezone) ? companyTimezone : moment.tz.guess();
               const fromMoment = moment(dateSplit[0].trim(), ["DD-MM-YYYY", "YYYY-MM-DD", "DD-MMM-YYYY"]);
               const toMoment = moment(dateSplit[1].trim(), ["DD-MM-YYYY", "YYYY-MM-DD", "DD-MMM-YYYY"]);
               if (fromMoment.isValid() && toMoment.isValid()) {
                  const from = localizeFormattedDateDigits(
                     moment.tz(fromMoment, tz).locale(uiLng).format("DD-MMM-YYYY"),
                     uiLng
                  );
                  const to = localizeFormattedDateDigits(
                     moment.tz(toMoment, tz).locale(uiLng).format("DD-MMM-YYYY"),
                     uiLng
                  );
                  return `${name} | ${from} → ${to}`;
               }
            }
         }
         return rawLabel || schedule?.name || schedule?.scheduleId || "";
      }
      const siteName =
         (typeof rawLabel === "string" && rawLabel.includes("|")
            ? rawLabel.split("|")[0].trim()
            : null) ||
         schedule.name ||
         "Unknown Site";
      const tz = companyTimezone && moment.tz.zone(companyTimezone) ? companyTimezone : moment.tz.guess();
      const from = localizeFormattedDateDigits(
         moment.tz(schedule.fromDate, tz).locale(uiLng).format("DD-MMM-YYYY"),
         uiLng
      );
      const to = localizeFormattedDateDigits(
         moment.tz(schedule.toDate, tz).locale(uiLng).format("DD-MMM-YYYY"),
         uiLng
      );
      return `${siteName} | ${from} → ${to}`;
   };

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
   const todayInCompanyTz = getTimezoneTodayLocalDate(companyTimezone);
   const [searchText, setSearchText] = useState("");
   const [currentPage, setCurrentPage] = useState(1);
   const [limit, setLimit] = useState(10);
   const [hasMoreData, setHasMoreData] = useState(true);
   const [imagePreviewModal, setImagePreviewModal] = useState(false);
   const [imagePreviewLink, setImagePreviewLink] = useState<string>("");
   const [isDescExpanded, setIsDescExpanded] = useState(false);
   const schemaAdd = taskAddValidationSchema(t, companyTimezone);
   const schema = schemaAdd;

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
               queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
               queryClient.invalidateQueries(["todayAttendanceSummary"]);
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
               queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
               queryClient.invalidateQueries(["todayAttendanceSummary"]);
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
         userType: resolvedDefaultUserType,
         guardId: editData?.userType === UserType.GUARD ? (editData?.guard?._id ?? "") : "",
         siteSupervisorId: editData?.userType === UserType.SITE_SUPERVISOR
            ? (editData?.siteSupervisor?._id ?? editData?.guard?._id ?? editData?.siteSupervisorId ?? editData?.siteId ?? "")
            : "",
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
               const uploadedFileData = await mapUploadedDocumentsWithThumbnails(
                  filesToUpload,
                  uploadedFiles
               );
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
            delete payload.siteSupervisorId;
         } else if (values.userType === String(UserType.SITE_SUPERVISOR)) {
            if (values.siteSupervisorId) payload.siteSupervisorId = values.siteSupervisorId;
            delete payload.guardId;
            // Keep scheduleId — SS tasks are attendance/schedule-bound like employees
         }

         if (values.type.toString() === String(TaskType.ONE_TIME)) {
            delete payload.endDate;
         }

         if (!payload.startDate) delete payload.startDate;
         if (!payload.endDate) delete payload.endDate;
         if (values.type.toString() !== String(TaskType.WEEKLY)) {
            delete payload.daysOfWeek;
         }

         if (isExistingTask) {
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
      submitCount,
   } = formik;

   const { data: siteSupervisorData, isFetching: siteSupervisorFetching } = useQuery(
      ["site-supervisor-list-task"],
      async () => {
         const response = await siteSupervisorList({ isActive: "1", page: 1, limit: 500 });
         return response?.data || [];
      },
      {
         enabled: true,
         refetchOnWindowFocus: false,
      }
   );

   const scheduleAssigneeId =
      values?.userType === String(UserType.SITE_SUPERVISOR)
         ? values?.siteSupervisorId
         : values?.guardId;

   const { data: scheduleData, isFetching: scheduleFetching } = useQuery(
      ["active-schedules", values?.userType, scheduleAssigneeId],
      async () => {
         if (!scheduleAssigneeId) return [];
         const response = await getActiveSchedulesForGuard(scheduleAssigneeId);
         if (response?.status === 2) {
            return [];
         }
         return response?.data || [];
      },
      {
         enabled: isScheduleBoundAssignee(values?.userType) && !!scheduleAssigneeId,
         refetchOnWindowFocus: false,
      }
   );

   const selectedSchedule = useMemo(() => {
      if (!isScheduleBoundAssignee(values?.userType) || !scheduleData) return null;
      if (values?.scheduleId) {
         return scheduleData.find((s: any) => s.scheduleId === values.scheduleId) || null;
      }
      return null;
   }, [values?.userType, values?.scheduleId, scheduleData]);
   const getShiftEndTimeForDay = (
      startTime: string,
      endTime: string,
      dayDate: moment.Moment | Date,
      timezone: string
   ): moment.Moment | null => {
      if (!startTime || !startTime.includes(":") || !endTime || !endTime.includes(":")) return null;
      const dayStart = moment.tz(dayDate, timezone).startOf("day");
      const [startHours, startMinutes] = startTime.split(":").map(Number);
      const [endHours, endMinutes] = endTime.split(":").map(Number);
      const startMoment = dayStart.clone().set({
         hour: startHours,
         minute: startMinutes,
         second: 0,
         millisecond: 0,
      });
      const endMoment = dayStart.clone().set({
         hour: endHours,
         minute: endMinutes,
         second: 0,
         millisecond: 0,
      });
      if (!endMoment.isAfter(startMoment)) {
         endMoment.add(1, "day");
      }
      return endMoment;
   };

   /** Calendar date in the company timezone, as a local-midnight Date for the picker. */
   const companyCalendarDate = (timezone: string, dayOffset = 0): Date => {
      const day = moment.tz(timezone).add(dayOffset, "days");
      return new Date(day.year(), day.month(), day.date());
   };

   // Today stays selectable until shift end + auto-checkout grace.
   // Blocking at shift start hid today for a 17:00–23:00 shift that was still open at 23:32.
   const isTodayShiftPassed = useMemo(() => {
      const shift = selectedSchedule?.shift;
      if (!isScheduleBoundAssignee(values.userType) || !shift?.startTime || !shift?.endTime) {
         return false;
      }
      const companyTz = companyTimezone || moment.tz.guess();
      const currentLocalTime = moment.tz(companyTz);
      const todayStart = moment.tz(companyTz).startOf("day");
      const shiftEndToday = getShiftEndTimeForDay(shift.startTime, shift.endTime, todayStart, companyTz);
      if (!shiftEndToday) return false;
      const graceMinutes = Number(selectedSchedule?.autoCheckoutAfterShiftMinutes);
      const checkoutGrace = Number.isFinite(graceMinutes) ? graceMinutes : 120;
      const windowEnd = shiftEndToday.clone().add(checkoutGrace, "minutes");
      return currentLocalTime.isAfter(windowEnd);
   }, [values.userType, selectedSchedule, companyTimezone]);

   const startDateMin = useMemo(() => {
      let minDate = todayInCompanyTz;
      if (isTodayShiftPassed) {
         const companyTz = companyTimezone || moment.tz.guess();
         minDate = companyCalendarDate(companyTz, 1);
      }

      if (isScheduleBoundAssignee(values?.userType) && selectedSchedule) {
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
      if (isScheduleBoundAssignee(values?.userType) && selectedSchedule) {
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
         minDate = companyCalendarDate(companyTz, 1);
      }

      if (isScheduleBoundAssignee(values?.userType) && selectedSchedule) {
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
      if (isScheduleBoundAssignee(values?.userType) && selectedSchedule) {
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
      if (isUserTypeLocked && fieldName === "userType") return true;
      if (isAssigneeLocked && (fieldName === "guardId" || fieldName === "siteSupervisorId" || fieldName === "userType")) return true;
      if (isExistingTask && fieldName === "type") return true;
      const startParsed = parseLocalYYYYMMDD(values.startDate);
      if (isExistingTask && startParsed && startParsed < todayInCompanyTz && values.type.toString() !== String(TaskType.ONE_TIME)) {
         return fieldName === "startDate";
      }
      return false;
   };

   const isEndDateDisabled = (fieldName?: string) => {
      if (viewMode) return true;
      if (isUserTypeLocked && fieldName === "userType") return true;
      if (isAssigneeLocked && (fieldName === "guardId" || fieldName === "siteSupervisorId" || fieldName === "userType")) return true;
      if (isExistingTask && fieldName === "type") return true;
      const endParsed = parseLocalYYYYMMDD(values.endDate);
      if (isExistingTask && endParsed && endParsed < todayInCompanyTz && values.type.toString() !== String(TaskType.ONE_TIME)) {
         return fieldName === "startDate" || fieldName === "endDate";
      }
      return false;
   };

   const handleClose = () => {
      close();
      resetForm();
      setBtnLoading(false);
      setCurrentPage(1);
      setSearchText("");
      setHasMoreData(true);
   };

   useEffect(() => {
      if (editData?.taskDocument && editData.taskDocument.length > 0) {
         const formattedImages = editData.taskDocument.map((doc: any) => {
            const originalPath = `${BASE_URL}/${doc.fileUrl}`;
            const thumbPath =
               (doc.thumbnail ? `${BASE_URL}/${doc.thumbnail}` : null) ||
               s3PublicUrl(buildS3ThumbnailKey(doc.fileUrl)) ||
               originalPath;
            return {
               path: thumbPath,
               originalPath,
               name: doc.name,
               thumbnail: doc.thumbnail || null,
               fileUrl: doc.fileUrl,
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
         toast.error(t("task.invalid_document_file_type"));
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
      if (isExistingTask) return t("task.edit_task");
      return t("task.add_task");
   };

   // Get button text based on mode
   const getButtonText = () => {
      if (viewMode) return t("task.close");
      return isExistingTask ? t("common.update") : t("common.submit");
   };

   // Helper function to get guard name
   const getGuardName = () => {
      if (!values.guardId) return "N/A";
      const guard = guardData?.find((g: any) => g._id === values.guardId);
      if (guard) return guard.name;
      if (editData?.guard && editData.guard._id === values.guardId) return editData.guard.name;
      return "N/A";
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
               <DialogHeader className="px-6 py-4 border-b border-border">
                  <DialogTitle>{getModalTitle()}</DialogTitle>
               </DialogHeader>
               <div className="dialog-body">
                  {viewMode ? (
                     // View Mode - Display data using HTML tags without input fields
                     <div className="flex flex-col px-6 py-5">
                        {/* Task Details Header */}
                        <div className="flex flex-col gap-3">
                           <h2 className="text-xl font-bold text-foreground text-wrap break-words">
                              {values.title || "Untitled Task"}
                           </h2>
                        </div>

                        {/* Task Description (Moved up) */}
                        {values.description && (
                           <div className="flex flex-col mt-4">
                              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                 {t("task.description")}
                              </span>
                              <p className="text-[14px] text-foreground leading-relaxed whitespace-pre-wrap inline">
                                 {(!isDescExpanded && values.description.length > 150) ? values.description.substring(0, 150) + "... " : values.description + " "}
                                 {values.description.length > 150 && (
                                    <button
                                       type="button"
                                       onClick={() => setIsDescExpanded(!isDescExpanded)}
                                       className="text-primary font-semibold hover:underline inline-flex"
                                    >
                                       {isDescExpanded ? (t("common.see_less") || "See less") : (t("common.see_more") || "See more")}
                                    </button>
                                 )}
                              </p>
                           </div>
                        )}

                        <div className="flex flex-row flex-wrap items-center gap-2 mt-4">
                           <Badge variant="secondary" className="shrink-0 font-medium bg-gray-100 text-gray-700 hover:bg-gray-200 border-transparent">
                              {getTypeLabel()}
                           </Badge>
                           <div className="flex flex-row items-center gap-2">
                              {/* Priority */}
                              {(() => {
                                 const p = values.priority;
                                 const num = Number(p);
                                 let label = t("task.medium") + " priority";
                                 let variant = "lightWarning";

                                 if (num === TaskPriority.LOW) {
                                    label = t("task.low") + " priority";
                                    variant = "lightSuccess";
                                 } else if (num === TaskPriority.HIGH) {
                                    label = t("task.high") + " priority";
                                    variant = "lightOrange";
                                 } else if (num === TaskPriority.URGENT) {
                                    label = t("task.urgent") + " priority";
                                    variant = "lightDanger";
                                 }

                                 return <Badge variant={variant as any} className="shrink-0 font-medium">{label}</Badge>;
                              })()}

                              {/* Status */}
                              {editData?.status !== undefined && (
                                 <Badge variant={editData.status === TaskActiveStatus.ACTIVE ? "lightSuccess" : "lightDanger"} className="shrink-0 font-medium">
                                    {editData.status === TaskActiveStatus.ACTIVE ? t("common.actived") : t("common.inactived")}
                                 </Badge>
                              )}
                           </div>
                        </div>



                        <hr className="my-5 border-border" />

                        {/* Task Information Card */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-5 gap-x-6">
                           {/* Assignee Type */}
                           <div>
                              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                 {t("task.assignee_type")}
                              </span>
                              <span className="text-[14px] font-medium text-foreground break-words">
                                 {values.userType === String(UserType.SITE_SUPERVISOR)
                                    ? t("site.site_supervisor")
                                    : t("task.employee")}
                              </span>
                           </div>

                           {/* Assignee */}
                           <div>
                              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                 {values.userType === String(UserType.SITE_SUPERVISOR)
                                    ? t("site.site_supervisor")
                                    : t("task.guard")}
                              </span>
                              <span className="text-[14px] font-medium text-foreground break-words">
                                 {values.userType === String(UserType.SITE_SUPERVISOR)
                                    ? (editData?.siteSupervisor?.name || editData?.guard?.name || "N/A")
                                    : getGuardName()}
                              </span>
                           </div>

                           {/* Start Date */}
                           <div>
                              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                 {t("task.startDate")}
                              </span>
                              <span className="text-[14px] font-medium text-foreground break-words">
                                 {values.startDate || "N/A"}
                              </span>
                           </div>

                           {/* End Date */}
                           <div>
                              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                 {t("task.endDate")}
                              </span>
                              <span className="text-[14px] font-medium text-foreground break-words">
                                 {values.endDate || "N/A"}
                              </span>
                           </div>

                           {/* Schedule */}
                           {isScheduleBoundAssignee(values.userType) && (
                              <div className="sm:col-span-2">
                                 <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                    {t("task.schedule")}
                                 </span>
                                 <span className="text-[14px] font-medium text-foreground break-words">
                                    {getScheduleDisplayLabel(selectedSchedule || editData || {}) || editData?.scheduleId || "N/A"}
                                 </span>
                              </div>
                           )}

                           {/* Days of Week (Weekly tasks) */}
                           {values.type.toString() === String(TaskType.WEEKLY) && values.daysOfWeek && values.daysOfWeek.length > 0 && (
                              <div className="sm:col-span-2">
                                 <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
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
                                 <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                    {t("task.created_by") || "Created By"}
                                 </span>
                                 <span className="text-[14px] font-medium text-foreground break-words">
                                    {editData.createdBy.name}
                                 </span>
                              </div>
                           )}

                           {/* Created At */}
                           {editData?.createdAt && (
                              <div>
                                 <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                                    {t("task.created_at") || "Created At"}
                                 </span>
                                 <span className="text-[14px] font-medium text-foreground break-words">
                                    {moment(editData.createdAt).format("DD MMM YYYY, hh:mm A")}
                                 </span>
                              </div>
                           )}
                        </div>

                        {/* Images Gallery */}
                        {values.taskDocument && values.taskDocument.length > 0 && (
                           <div className="mt-6">
                              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-4">
                                 {t("task.task_documents") || "Task Documents"} ({values.taskDocument.length})
                              </span>
                              <div className="flex flex-wrap gap-4">
                                 {values.taskDocument.map((file: any, idx: any) => {
                                    const originalUrl =
                                       file?.originalPath ||
                                       (file?.fileUrl ? `${BASE_URL}/${file.fileUrl}` : "") ||
                                       file?.path ||
                                       "";
                                    const thumbUrl =
                                       (file?.thumbnail ? `${BASE_URL}/${file.thumbnail}` : null) ||
                                       (file?.fileUrl
                                          ? s3PublicUrl(buildS3ThumbnailKey(file.fileUrl))
                                          : null) ||
                                       file?.path ||
                                       originalUrl;
                                    const isPdfOrDoc = isPDF(file);

                                    return (
                                       <div key={idx} className="group relative cursor-pointer">
                                          <div
                                             className="relative w-32 h-32 bg-transparent rounded-xl border-2 border-border hover:border-indigo-500 transition-colors duration-300 shadow-sm hover:shadow-lg overflow-hidden flex items-center justify-center"
                                             onClick={() => {
                                                if (isPdfOrDoc) {
                                                   window.open(originalUrl, "_blank");
                                                } else {
                                                   handleClickImage(originalUrl || "/assets/images/user-dummy.jpg");
                                                }
                                             }}
                                          >
                                             {!isPdfOrDoc ? (
                                                <Image
                                                   src={thumbUrl || originalUrl}
                                                   alt={`Task document ${idx + 1}`}
                                                   width={200}
                                                   height={200}
                                                   className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                   onError={(e) => {
                                                      if (originalUrl && e.currentTarget.src !== originalUrl) {
                                                         e.currentTarget.src = originalUrl;
                                                         return;
                                                      }
                                                      e.currentTarget.src =
                                                         "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%23f3f4f6'/%3E%3Ctext x='50' y='50' font-family='Arial' font-size='12' fill='%23666' text-anchor='middle' dy='0.3em'%3EImage%3C/text%3E%3C/svg%3E";
                                                   }}
                                                />
                                             ) : (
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
                                                   <span className="text-[10px] text-gray-400 truncate w-full px-1">
                                                      {file.name || file.fileName || `Document ${idx + 1}`}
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
                                          </div>
                                       </div>
                                    );
                                 })}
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
                              <div className={`grid grid-cols-1 gap-4 ${lockUserType ? "" : "md:grid-cols-2"}`}>
                                 {!lockUserType && (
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
                                             siteSupervisorId: "",
                                             scheduleId: "",
                                          });
                                          const shouldTouch = submitCount > 0;
                                          setFieldTouched("guardId", shouldTouch);
                                          setFieldTouched("siteSupervisorId", shouldTouch);
                                          setFieldTouched("scheduleId", shouldTouch);
                                       }}
                                       disabled={isUserTypeLocked}
                                    >
                                       <SelectTrigger className="input-class h-10 text-sm">
                                          <SelectValue placeholder={t("task.assignee_type")} />
                                       </SelectTrigger>
                                       <SelectContent>
                                          <SelectItem value={String(UserType.GUARD)}>{t("task.employee")}</SelectItem>
                                          <SelectItem value={String(UserType.SITE_SUPERVISOR)}>
                                             {t("site.site_supervisor")}
                                          </SelectItem>
                                       </SelectContent>
                                    </Select>
                                 </div>
                                 )}

                                 <div>
                                    <label htmlFor={values.userType?.toString() === String(UserType.SITE_SUPERVISOR) ? "siteSupervisorId" : "guardId"} className="block text-sm font-medium mb-2">
                                       {values.userType?.toString() === String(UserType.SITE_SUPERVISOR)
                                          ? t("site.site_supervisor")
                                          : t("task.guard")}
                                       <span className="text-red-600">*</span>
                                    </label>
                                    {values.userType?.toString() === String(UserType.SITE_SUPERVISOR) ? (
                                       <>
                                          <Select
                                             value={values.siteSupervisorId || ""}
                                             onValueChange={(value) => {
                                                setValues({
                                                   ...values,
                                                   siteSupervisorId: value,
                                                   scheduleId: "",
                                                });
                                                setTimeout(() => setFieldTouched("siteSupervisorId", true), 0);
                                             }}
                                             disabled={isAssigneeLocked || siteSupervisorFetching}
                                          >
                                             <SelectTrigger className="input-class h-10 text-sm">
                                                <SelectValue placeholder={t("task.select_site_supervisor") || t("site.select_supervisor")} />
                                             </SelectTrigger>
                                             <SelectContent showSearch={true} searchPlaceholder={t("task.select_site_supervisor") || t("site.select_supervisor")}>
                                                <SelectGroup>
                                                   {(siteSupervisorData || []).map((supervisor: any) => (
                                                      <SelectItem key={supervisor._id} value={supervisor._id}>
                                                         <EmployeeSelectOption name={supervisor.name} email={supervisor.email} />
                                                      </SelectItem>
                                                   ))}
                                                </SelectGroup>
                                             </SelectContent>
                                          </Select>
                                          <ErrorMessage
                                             name="siteSupervisorId"
                                             component="p"
                                             className="text-red-600 text-sm mt-1"
                                          />
                                       </>
                                    ) : (
                                       <>
                                          <Select
                                             value={values.guardId || ""}
                                             onValueChange={(value) => {
                                                setValues({
                                                   ...values,
                                                   guardId: value,
                                                   scheduleId: "",
                                                });
                                                setTimeout(() => setFieldTouched("guardId", true), 0);
                                             }}
                                             disabled={isAssigneeLocked || guardFetching}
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
                                       </>
                                    )}
                                 </div>
                              </div>

                              {/* Schedule (Employee + Site Supervisor — attendance-wise) */}
                              {isScheduleBoundAssignee(values.userType) && (
                                 <div>
                                    <label htmlFor="scheduleId" className="block text-sm font-medium mb-2">
                                       {t("task.schedule")}
                                       <span className="text-red-600">*</span>
                                    </label>
                                    <Select
                                       value={values.scheduleId || ""}
                                       onValueChange={(value) => setFieldValue("scheduleId", value)}
                                       disabled={isExistingTask || scheduleFetching || !scheduleAssigneeId || (!scheduleData || scheduleData.length === 0)}
                                    >
                                       <SelectTrigger className="input-class h-10 text-sm">
                                          <SelectValue
                                             placeholder={
                                                !scheduleAssigneeId
                                                   ? values.userType === String(UserType.SITE_SUPERVISOR)
                                                      ? (t("task.select_site_supervisor") || "Select Site Supervisor First")
                                                      : (t("task.select_guard_first") || "Select Employee First")
                                                   : t("task.select_schedule")
                                             }
                                          />
                                       </SelectTrigger>
                                       <SelectContent showSearch={true} searchPlaceholder={t("task.select_schedule")}>
                                          <SelectGroup>
                                             {isExistingTask && editData && values.scheduleId && (!scheduleData || !scheduleData.find((s: any) => s.scheduleId === values.scheduleId)) && (
                                                <SelectItem key={values.scheduleId} value={values.scheduleId}>
                                                   {editData.scheduleLabel || editData.scheduleId}
                                                </SelectItem>
                                             )}
                                             {(scheduleData || []).map((schedule: any) => (
                                                <SelectItem key={schedule.scheduleId} value={schedule.scheduleId}>
                                                   {getScheduleDisplayLabel(schedule)}
                                                </SelectItem>
                                             ))}
                                          </SelectGroup>
                                       </SelectContent>
                                    </Select>
                                    {!isExistingTask && scheduleAssigneeId && !scheduleFetching && (!scheduleData || scheduleData.length === 0) ? (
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
                                       disabled={isFieldDisabled("startDate") || (isScheduleBoundAssignee(values.userType) && !!scheduleAssigneeId && !scheduleFetching && (!scheduleData || scheduleData.length === 0))}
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
                                          disabled={isEndDateDisabled("endDate") || (isScheduleBoundAssignee(values.userType) && !!scheduleAssigneeId && !scheduleFetching && (!scheduleData || scheduleData.length === 0))}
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
                                          const noSchedule =
                                             isScheduleBoundAssignee(values.userType) &&
                                             !!scheduleAssigneeId &&
                                             !scheduleFetching &&
                                             (!scheduleData || scheduleData.length === 0);
                                          const isAllowed = allowedDaysOfWeek.includes(dayIndex) && !noSchedule;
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
                                       <label className={`flex items-center space-x-2 ${!(isScheduleBoundAssignee(values.userType) && !!scheduleAssigneeId && !scheduleFetching && (!scheduleData || scheduleData.length === 0)) ? "cursor-pointer" : "cursor-not-allowed opacity-50"}`}>
                                          <input
                                             type="checkbox"
                                             checked={isAllAllowedSelected}
                                             disabled={isScheduleBoundAssignee(values.userType) && !!scheduleAssigneeId && !scheduleFetching && (!scheduleData || scheduleData.length === 0)}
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

                              {/* Documents */}
                              <div>
                                 <label className="block text-sm font-medium mb-2">
                                    {t("task.upload_document")}
                                 </label>
                                 <FileUploader
                                    // ref={fileInputRef}
                                    onChange={handleFileChange}
                                    multiple
                                    maxFiles={5}
                                    accept={{
                                       "image/png": [".png"],
                                       "image/jpeg": [".jpg", ".jpeg"],
                                       "image/webp": [".webp"],
                                       "application/pdf": [".pdf"],
                                    }}
                                    className="my-custom-class"
                                    selectedFiles={values.taskDocument || []}
                                    selectFileText={t("common.select_file")}
                                    selectedFilesText={t("common.file_selected")}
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
                              <Button type="submit" disabled={btnLoading || (isExistingTask && !viewMode && !formik.dirty)} className="w-full">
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
