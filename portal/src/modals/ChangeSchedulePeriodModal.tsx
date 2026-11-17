"use client";

import { Button } from "@/components/ui/button";
import { type FC, useEffect, useMemo, useRef, useState } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { toast } from "react-toastify";
import { Loader } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { handleApiError } from "@/lib/validation";
import { getGuardList } from "@/actions/authAction";
import { siteSupervisorList } from "@/actions/siteSupervisorAction";
import { sitesList } from "@/actions/siteAction";
import {
   changeSchedulePeriod,
   schedulingListApi,
   type ChangeSchedulePeriodPayload,
} from "@/actions/schedulingAction";
import { shiftingList } from "@/actions/shiftingAction";
import { MultiSelect } from "@/components/ui/multi-select";
import { SingleDatePicker } from "@/components/ui/CustomDatePicker";
import TimeInput from "@/components/ui/TimeInput";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { EmployeeSelectOption } from "@/components/common/EmployeeSelectOption";
import { useAuthStore } from "@/hooks/useAuthStore";
import {
   formatDateInTimezone,
   formatPickerDateAsYmd,
   getTimezoneTodayLocalDate,
   parseYmdToLocalDate,
} from "@/helpers/timezoneHelper";
import { isCustomShiftName, sortShiftsCustomLast } from "@/helpers/shiftNameHelper";
import { getChangePeriodMinYmd, getCurrentDateInCompanyTimezone } from "@/lib/schedulingDateHelper";
import { cn } from "@/lib/utils";
import { useParams } from "next/navigation";
import moment from "moment-timezone";
import { z } from "zod";
import { UserType } from "@/actions/clientCommon";

const STANDARD_SHIFT_THEMES = ["Morning", "Afternoon", "Evening"] as const;
type StandardShiftTheme = (typeof STANDARD_SHIFT_THEMES)[number];
type ShiftPickMode = "old" | "new";

export type ChangePeriodScheduleContext = {
   schedulingId?: string;
   assigneeId?: string;
   guardName?: string;
   siteId?: string;
   siteName?: string;
   assigneeUserType?: number;
   /** Existing schedule from date (YYYY-MM-DD) */
   fromDate: string;
   /** Existing schedule to date (YYYY-MM-DD) */
   toDate: string;
   /** Shift start HH:mm, used to lock a day whose shift has already begun */
   shiftStartTime?: string;
};

interface Props {
   open: boolean;
   close: () => void;
   t: (key: string, options?: Record<string, string | number>) => string;
   /** When opened from a list row, lock guard and constrain dates to that schedule span */
   scheduleContext?: ChangePeriodScheduleContext | null;
   /** Prefill Assignee Type from Scheduling List Employees / Site Supervisors tab */
   defaultAssigneeUserType?: number;
}

type OverlappingScheduleOption = { _id: string; label: string };

const resolveDefaultAssigneeUserType = (value?: number) =>
   value === UserType.SITE_SUPERVISOR ? UserType.SITE_SUPERVISOR : UserType.GUARD;

const ChangeSchedulePeriodModal: FC<Props> = ({
   open,
   close,
   t,
   scheduleContext = null,
   defaultAssigneeUserType,
}) => {
   const queryClient = useQueryClient();
   const [btnLoading, setBtnLoading] = useState(false);
   const useStore = useAuthStore();
   const { adminData } = useStore();
   const companyTimezone = adminData?.attendanceTimezone;
   const params = useParams() as { lng?: string };
   const lng = params?.lng || "en";
   const overlappingScheduleOptionsRef = useRef<OverlappingScheduleOption[]>([]);

   const todayInCompanyTz = useMemo(
      () => getTimezoneTodayLocalDate(companyTimezone),
      [companyTimezone]
   );

   const todayYmd = useMemo(
      () => getCurrentDateInCompanyTimezone(companyTimezone),
      [companyTimezone]
   );

   const periodMinYmd = useMemo(() => {
      if (!scheduleContext?.fromDate) return todayYmd;
      return getChangePeriodMinYmd({
         todayYmd,
         scheduleFromYmd: scheduleContext.fromDate,
         shiftStartTime: scheduleContext.shiftStartTime,
         timezone: companyTimezone,
      });
   }, [scheduleContext?.fromDate, scheduleContext?.shiftStartTime, todayYmd, companyTimezone]);

   const periodMaxYmd = useMemo(
      () => scheduleContext?.toDate || "",
      [scheduleContext?.toDate]
   );

   const periodMinDate = useMemo(() => {
      const parsed = parseYmdToLocalDate(periodMinYmd);
      if (parsed) {
         return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
      }
      return todayInCompanyTz
         ? new Date(todayInCompanyTz.getFullYear(), todayInCompanyTz.getMonth(), todayInCompanyTz.getDate())
         : undefined;
   }, [periodMinYmd, todayInCompanyTz]);

   const periodMaxDate = useMemo(() => {
      if (!periodMaxYmd) return undefined;
      const parsed = parseYmdToLocalDate(periodMaxYmd);
      if (!parsed) return undefined;
      return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
   }, [periodMaxYmd]);

   const schema = useMemo(
      () =>
         z
            .object({
               siteId: z.string().min(1, t("shifting.select_site") || "Select site"),
               assigneeIds: z.array(z.string()).min(1, t("scheduling.select_guard") || "Select employee"),
               schedulingId: z.string().optional(),
               fromDate: z.string().min(1, t("validation.from_date_required") || "From date is required"),
               toDate: z.string().min(1, t("validation.to_date_required") || "To date is required"),
               shiftPickMode: z.enum(["old", "new"]),
               shiftId: z.string().optional(),
               shiftName: z.string().optional(),
               startTime: z.string().optional(),
               endTime: z.string().optional(),
            })
            .superRefine((data, ctx) => {
               if (data.shiftPickMode === "old") {
                  if (!data.shiftId) {
                     ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: t("scheduling.select_shift") || "Select shift",
                        path: ["shiftId"],
                     });
                  }
               } else {
                  if (
                     !data.shiftName ||
                     !STANDARD_SHIFT_THEMES.includes(data.shiftName as StandardShiftTheme)
                  ) {
                     ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message:
                           t("shifting.select_shift_name") ||
                           t("scheduling.select_shift") ||
                           "Select shift",
                        path: ["shiftName"],
                     });
                  }
               }

               const startOk = /^([01]\d|2[0-3]):([0-5]\d)$/.test(String(data.startTime || ""));
               const endOk = /^([01]\d|2[0-3]):([0-5]\d)$/.test(String(data.endTime || ""));
               if (!startOk) {
                  ctx.addIssue({
                     code: z.ZodIssueCode.custom,
                     message: t("shifting.select_start_time") || "Select start time",
                     path: ["startTime"],
                  });
               }
               if (!endOk) {
                  ctx.addIssue({
                     code: z.ZodIssueCode.custom,
                     message: t("shifting.select_end_time") || "Select end time",
                     path: ["endTime"],
                  });
               }

               if (data.fromDate && data.fromDate < todayYmd) {
                  ctx.addIssue({
                     code: z.ZodIssueCode.custom,
                     message: t("scheduling.Cannot_change_past_period") || "Cannot change a past period",
                     path: ["fromDate"],
                  });
               }
               if (scheduleContext) {
                  if (data.fromDate && data.fromDate < periodMinYmd) {
                     ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message:
                           t("scheduling.Period_must_be_within_schedule") ||
                           "Date must be within the selected schedule range",
                        path: ["fromDate"],
                     });
                  }
                  if (periodMaxYmd && data.fromDate && data.fromDate > periodMaxYmd) {
                     ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message:
                           t("scheduling.Period_must_be_within_schedule") ||
                           "Date must be within the selected schedule range",
                        path: ["fromDate"],
                     });
                  }
                  if (periodMaxYmd && data.toDate && data.toDate > periodMaxYmd) {
                     ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message:
                           t("scheduling.Period_must_be_within_schedule") ||
                           "Date must be within the selected schedule range",
                        path: ["toDate"],
                     });
                  }
               }
               if (data.fromDate && data.toDate && data.fromDate > data.toDate) {
                  ctx.addIssue({
                     code: z.ZodIssueCode.custom,
                     message: t("validation.from_must_be_less_than_to") || "From date must be before to date",
                     path: ["toDate"],
                  });
               }
               // Overnight shifts (e.g. 21:00 → 07:00) are allowed; only identical times are invalid.
               if (data.startTime && data.endTime && data.startTime === data.endTime) {
                  ctx.addIssue({
                     code: z.ZodIssueCode.custom,
                     message:
                        t("validation.start_time_and_end_time_cannot_be_same") ||
                        "Start time and end time cannot be the same",
                     path: ["endTime"],
                  });
               }
               // Selected start time on today must still be in the future
               if (data.fromDate && data.fromDate === todayYmd && data.startTime) {
                  const tz =
                     companyTimezone && moment.tz.zone(companyTimezone)
                        ? companyTimezone
                        : moment.tz.guess();
                  const startHm = data.startTime.slice(0, 5);
                  const startAt = moment.tz(`${todayYmd} ${startHm}`, "YYYY-MM-DD HH:mm", tz);
                  if (startAt.isValid() && moment.tz(tz).isAfter(startAt)) {
                     ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message:
                           t("scheduling.Cannot_change_to_past_time") ||
                           "Cannot change the schedule to a past time.",
                        path: ["startTime"],
                     });
                  }
               }
            }),
      [t, todayYmd, scheduleContext, periodMinYmd, periodMaxYmd, companyTimezone]
   );

   const { data: siteOptions = [], isFetching: isSiteFetching } = useQuery(
      ["change-period-site-list"],
      async () => {
         const response = await sitesList({ isActive: "1", isPermission: true });
         if (response?.status === 2) {
            handleApiError(response);
            return [];
         }
         return Array.isArray(response?.data) ? response.data : [];
      },
      { enabled: open, refetchOnWindowFocus: false }
   );

   const { mutateAsync: submitChangePeriod } = useMutation(
      async (payload: ChangeSchedulePeriodPayload) => changeSchedulePeriod(payload),
      {
         onSuccess: (response) => {
            if (response?.status === 2) {
               handleApiError(response);
               return;
            }
            toast.success(response?.message || t("scheduling.Period_changed"));
            queryClient.invalidateQueries(["scheduling-list"]);
            queryClient.invalidateQueries(["site-scheduling-list"]);
            close();
         },
         onError: (error: any) => {
            toast.error(error?.message || t("common.something_went_wrong"));
         },
         onSettled: () => setBtnLoading(false),
      }
   );

   const formik = useFormik({
      enableReinitialize: true,
      initialValues: {
         siteId: scheduleContext?.siteId || "",
         assigneeUserType: Number(
            scheduleContext?.assigneeUserType ??
               resolveDefaultAssigneeUserType(defaultAssigneeUserType)
         ),
         assigneeIds: scheduleContext?.assigneeId ? [scheduleContext.assigneeId] : ([] as string[]),
         schedulingId: scheduleContext?.schedulingId || "",
         fromDate: "",
         toDate: "",
         shiftPickMode: "old" as ShiftPickMode,
         shiftId: "",
         shiftName: "" as "" | StandardShiftTheme | string,
         startTime: "",
         endTime: "",
      },
      validate: (formValues) => {
         const result = schema.safeParse(formValues);
         const errors: Record<string, string> = {};
         if (!result.success) {
            for (const issue of result.error.issues) {
               const key = String(issue.path[0] || "");
               if (key && !errors[key]) errors[key] = issue.message;
            }
         }
         if (
            !scheduleContext &&
            overlappingScheduleOptionsRef.current.length > 1 &&
            !formValues.schedulingId
         ) {
            errors.schedulingId =
               t("scheduling.select_schedule") || "Select Schedule";
         }
         return errors;
      },
      onSubmit: async (formValues) => {
         setBtnLoading(true);
         const themeName = String(formValues.shiftName || "").trim();
         const preferTheme =
            formValues.shiftPickMode === "new" ||
            (themeName &&
               STANDARD_SHIFT_THEMES.includes(themeName as StandardShiftTheme) &&
               !isCustomShiftName(themeName));
         await submitChangePeriod({
            assigneeIds: formValues.assigneeIds,
            schedulingId:
               scheduleContext?.schedulingId || formValues.schedulingId || undefined,
            siteId: formValues.siteId || undefined,
            assigneeUserType: Number(formValues.assigneeUserType) || UserType.GUARD,
            fromDate: formValues.fromDate,
            toDate: formValues.toDate,
            startTime: formValues.startTime,
            endTime: formValues.endTime,
            // Add New: always send theme. Old: send theme only for Morning/Afternoon/Evening.
            shiftName: preferTheme ? themeName : undefined,
         });
      },
   });

   const { handleSubmit, values, setFieldValue, getFieldProps, resetForm } = formik;

   const selectedSiteId = values.siteId || "";

   const { data: shiftingData, isFetching: shiftIsFetching } = useQuery(
      ["change-period-shift-list", selectedSiteId],
      async () => {
         if (!selectedSiteId) return [];
         const response = await shiftingList({
            siteId: selectedSiteId,
            isActive: "1",
            isPermission: true,
         });
         if (response?.status === 2) {
            handleApiError(response);
            return [];
         }
         return Array.isArray(response?.data) ? response.data : [];
      },
      {
         enabled: open && !!selectedSiteId,
         refetchOnWindowFocus: false,
      }
   );

   const siteShiftOptions = useMemo(
      () => sortShiftsCustomLast(Array.isArray(shiftingData) ? shiftingData : []),
      [shiftingData]
   );

   const clearShiftFields = () => {
      setFieldValue("shiftId", "");
      setFieldValue("shiftName", "");
      setFieldValue("startTime", "");
      setFieldValue("endTime", "");
   };

   const applyShiftPickMode = (mode: ShiftPickMode) => {
      setFieldValue("shiftPickMode", mode);
      clearShiftFields();
   };

   /** Old shift: pick an existing site shift and lock times from it. */
   const applyExistingShift = (shiftId: string) => {
      const selected = siteShiftOptions.find((s: any) => String(s._id) === String(shiftId));
      if (!selected) {
         clearShiftFields();
         return;
      }
      setFieldValue("shiftId", String(selected._id));
      setFieldValue("shiftName", String(selected.shiftName || "").trim());
      setFieldValue("startTime", selected.startTime || "");
      setFieldValue("endTime", selected.endTime || "");
   };

   /** Add New: theme only; optionally prefill times from first matching site shift. */
   const applyShiftTheme = (theme: string) => {
      setFieldValue("shiftName", theme);
      setFieldValue("shiftId", "");
      const match = siteShiftOptions.find(
         (s: any) =>
            String(s.shiftName || "").trim().toLowerCase() === String(theme).toLowerCase() &&
            s.startTime &&
            s.endTime
      );
      if (match?.startTime && match?.endTime) {
         setFieldValue("startTime", match.startTime);
         setFieldValue("endTime", match.endTime);
      } else {
         setFieldValue("startTime", "");
         setFieldValue("endTime", "");
      }
   };

   const isSiteSupervisorAssignee =
      Number(values.assigneeUserType) === UserType.SITE_SUPERVISOR;

   const singleAssigneeId =
      !scheduleContext && values.assigneeIds?.length === 1 ? values.assigneeIds[0] : "";

   const canFetchOverlappingSchedules =
      open &&
      !scheduleContext &&
      !!singleAssigneeId &&
      !!values.siteId &&
      !!values.fromDate &&
      !!values.toDate &&
      values.fromDate <= values.toDate;

   const { data: overlappingScheduleData } = useQuery(
      [
         "change-period-overlapping-schedules",
         singleAssigneeId,
         values.siteId,
         values.fromDate,
         values.toDate,
         values.assigneeUserType,
      ],
      async () => {
         const response = await schedulingListApi({
            page: 1,
            limit: 100,
            isCancel: "1",
            assigneeId: singleAssigneeId,
            siteId: values.siteId || undefined,
            assigneeUserType: Number(values.assigneeUserType) || undefined,
         });
         if (response?.status === 2) {
            handleApiError(response);
            return [] as OverlappingScheduleOption[];
         }
         const rows = Array.isArray(response?.data) ? response.data : [];
         const periodFrom = values.fromDate;
         const periodTo = values.toDate;
         return rows
            .filter((row: any) => {
               const from =
                  formatDateInTimezone(row.fromDate, companyTimezone, "YYYY-MM-DD") || "";
               const to =
                  formatDateInTimezone(row.toDate, companyTimezone, "YYYY-MM-DD") || "";
               if (!from || !to || from === "-" || to === "-") return false;
               return from <= periodTo && to >= periodFrom;
            })
            .map((row: any): OverlappingScheduleOption => {
               const from =
                  formatDateInTimezone(row.fromDate, companyTimezone, "DD-MM-YYYY") || "-";
               const to =
                  formatDateInTimezone(row.toDate, companyTimezone, "DD-MM-YYYY") || "-";
               const shiftLabel =
                  row.shift?.shiftName ||
                  [row.shift?.startTime, row.shift?.endTime].filter(Boolean).join(" - ") ||
                  "";
               return {
                  _id: String(row._id),
                  label: shiftLabel ? `${shiftLabel} (${from} – ${to})` : `${from} – ${to}`,
               };
            });
      },
      {
         enabled: canFetchOverlappingSchedules,
         refetchOnWindowFocus: false,
      }
   );

   const overlappingScheduleOptions: OverlappingScheduleOption[] = useMemo(
      () => overlappingScheduleData ?? [],
      [overlappingScheduleData]
   );

   overlappingScheduleOptionsRef.current = overlappingScheduleOptions;

   const overlappingScheduleIdsKey = useMemo(
      () => overlappingScheduleOptions.map((opt: OverlappingScheduleOption) => opt._id).join("|"),
      [overlappingScheduleOptions]
   );

   useEffect(() => {
      const currentId = values.schedulingId || "";
      let nextId = currentId;

      if (scheduleContext?.schedulingId) {
         nextId = scheduleContext.schedulingId;
      } else if (!canFetchOverlappingSchedules) {
         nextId = "";
      } else if (overlappingScheduleOptions.length === 1) {
         nextId = overlappingScheduleOptions[0]._id;
      } else if (overlappingScheduleOptions.length === 0) {
         nextId = "";
      } else if (
         currentId &&
         !overlappingScheduleOptions.some((opt: OverlappingScheduleOption) => opt._id === currentId)
      ) {
         nextId = "";
      }

      if (nextId !== currentId) {
         setFieldValue("schedulingId", nextId);
      }
   }, [
      scheduleContext?.schedulingId,
      canFetchOverlappingSchedules,
      overlappingScheduleIdsKey,
      overlappingScheduleOptions,
      setFieldValue,
      values.schedulingId,
   ]);

   const { data: guardOptions = [] } = useQuery(
      ["change-period-guard-list"],
      async () => {
         const isPermission = true;
         const response = await getGuardList({
            page: 1,
            limit: 500,
            isPermission,
            isActive: "1",
         });
         if (response?.status === 2) {
            handleApiError(response);
            return [];
         }
         const rows = Array.isArray(response?.data) ? response.data : [];
         return rows.map((g: any) => ({
            _id: g._id,
            title: g.name || g.email || g._id,
         }));
      },
      {
         enabled: open && !scheduleContext && !isSiteSupervisorAssignee,
         refetchOnWindowFocus: false,
      }
   );

   const { data: siteSupervisorOptions = [] } = useQuery(
      ["change-period-site-supervisor-list"],
      async () => {
         const response = await siteSupervisorList({ page: 1, limit: 500, isActive: "1", isPermission: true });
         if (response?.status === 2) {
            handleApiError(response);
            return [];
         }
         const rows = Array.isArray(response?.data) ? response.data : [];
         return rows.map((s: any) => ({
            _id: s._id,
            title: s.name || s.email || s._id,
         }));
      },
      {
         enabled: open && !scheduleContext && isSiteSupervisorAssignee,
         refetchOnWindowFocus: false,
      }
   );

   const lockedGuardOptions = useMemo(() => {
      if (!scheduleContext?.assigneeId) return [];
      return [
         {
            _id: scheduleContext.assigneeId,
            title: scheduleContext.guardName || scheduleContext.assigneeId,
         },
      ];
   }, [scheduleContext]);

   const assigneeOptions = scheduleContext
      ? lockedGuardOptions
      : isSiteSupervisorAssignee
        ? siteSupervisorOptions
        : guardOptions;

   useEffect(() => {
      if (!open) {
         resetForm();
         setBtnLoading(false);
      }
   }, [open, resetForm]);

   useHeadlessDialogEscapeClose(open, close);

   const toDateMin = useMemo(() => {
      if (values.fromDate) {
         return parseYmdToLocalDate(values.fromDate) ?? periodMinDate;
      }
      return periodMinDate;
   }, [values.fromDate, periodMinDate]);

   return (
      <Dialog
         open={open}
         onOpenChange={(v) => {
            if (!v) close();
         }}
      >
         <DialogContent>
            <DialogHeader>
               <DialogTitle>{t("scheduling.change_period")}</DialogTitle>
            </DialogHeader>
            <div className="dialog-body overflow-visible">
               <FormikProvider value={formik}>
                  <form onSubmit={handleSubmit} className="flex flex-col">
                     <div className="px-6 pt-5 pb-4 space-y-4">
                        {scheduleContext && (
                           <p className="text-sm text-muted-foreground">
                              {t("scheduling.change_period_within_hint") ||
                                 "Choose dates within this schedule range to update times for that period only."}
                           </p>
                        )}

                        <div>
                           <label className="block text-sm font-medium mb-1">
                              {t("shifting.site")}
                              <span className="text-red-600">*</span>
                           </label>
                           <Select
                              value={getFieldProps("siteId").value || ""}
                              onValueChange={(value) => {
                                 setFieldValue("siteId", value);
                                 clearShiftFields();
                              }}
                              disabled={isSiteFetching}
                           >
                              <SelectTrigger className="input-class h-10 text-sm">
                                 <SelectValue placeholder={t("shifting.select_site")} />
                              </SelectTrigger>
                              <SelectContent showSearch searchPlaceholder={t("shifting.search_site") || "Search..."}>
                                 <SelectGroup>
                                    {(siteOptions || []).map((site: any) => (
                                       <SelectItem key={site._id} value={site._id}>
                                          <EmployeeSelectOption name={site.name} email={site.email} />
                                       </SelectItem>
                                    ))}
                                 </SelectGroup>
                              </SelectContent>
                           </Select>
                           <ErrorMessage name="siteId" component="p" className="text-red-600 text-sm mt-1" />
                        </div>

                        {!scheduleContext && (
                           <div>
                              <label className="block text-sm font-medium mb-1">
                                 {t("scheduling.assignee_type")}
                                 <span className="text-red-600">*</span>
                              </label>
                              <Select
                                 value={String(values.assigneeUserType || UserType.GUARD)}
                                 onValueChange={(value) => {
                                    setFieldValue("assigneeUserType", Number(value) || UserType.GUARD);
                                    setFieldValue("assigneeIds", []);
                                 }}
                              >
                                 <SelectTrigger className="input-class h-10 text-sm">
                                    <SelectValue placeholder={t("scheduling.select_assignee_type")} />
                                 </SelectTrigger>
                                 <SelectContent>
                                    <SelectGroup>
                                       <SelectItem value={String(UserType.GUARD)}>
                                          {t("scheduling.assignee_guard")}
                                       </SelectItem>
                                       <SelectItem value={String(UserType.SITE_SUPERVISOR)}>
                                          {t("scheduling.assignee_site_supervisor")}
                                       </SelectItem>
                                    </SelectGroup>
                                 </SelectContent>
                              </Select>
                           </div>
                        )}

                        <div>
                           <label className="block text-sm font-medium mb-1">
                              {isSiteSupervisorAssignee
                                 ? t("scheduling.site_supervisor")
                                 : t("scheduling.guard")}
                              <span className="text-red-600">*</span>
                           </label>
                           <MultiSelect
                              options={assigneeOptions}
                              value={getFieldProps("assigneeIds").value || []}
                              onChange={(value) => {
                                 if (scheduleContext) return;
                                 setFieldValue("assigneeIds", value);
                              }}
                              placeholder={
                                 isSiteSupervisorAssignee
                                    ? t("scheduling.select_site_supervisor")
                                    : t("scheduling.select_guard")
                              }
                              className="input-class"
                              disabled={!!scheduleContext}
                           />
                           <ErrorMessage name="assigneeIds" component="p" className="text-red-600 text-sm mt-1" />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                           <div className="min-w-0 w-full relative z-10">
                              <label className="block text-sm font-medium mb-1">
                                 {t("scheduling.from_date")}
                                 <span className="text-red-600">*</span>
                              </label>
                              <SingleDatePicker
                                 date={values.fromDate}
                                 onDateChange={(date: Date | undefined) => {
                                    const dateString = date ? formatPickerDateAsYmd(date) ?? "" : "";
                                    setFieldValue("fromDate", dateString);
                                    if (values.toDate && dateString && values.toDate < dateString) {
                                       setFieldValue("toDate", "");
                                    }
                                 }}
                                 placeholder={t("date_time_picker.placeholder")}
                                 minDate={periodMinDate}
                                 maxDate={periodMaxDate}
                                 today={todayInCompanyTz}
                              />
                              <ErrorMessage name="fromDate" component="p" className="text-red-600 text-sm mt-1" />
                           </div>
                           <div className="min-w-0 w-full relative z-10">
                              <label className="block text-sm font-medium mb-1">
                                 {t("scheduling.to_date")}
                                 <span className="text-red-600">*</span>
                              </label>
                              <SingleDatePicker
                                 date={values.toDate}
                                 onDateChange={(date: Date | undefined) => {
                                    const dateString = date ? formatPickerDateAsYmd(date) ?? "" : "";
                                    setFieldValue("toDate", dateString);
                                 }}
                                 placeholder={t("date_time_picker.placeholder")}
                                 minDate={toDateMin}
                                 maxDate={periodMaxDate}
                                 today={todayInCompanyTz}
                              />
                              <ErrorMessage name="toDate" component="p" className="text-red-600 text-sm mt-1" />
                           </div>
                        </div>

                        {!scheduleContext && overlappingScheduleOptions.length > 1 && (
                           <div>
                              <label className="block text-sm font-medium mb-1">
                                 {t("scheduling.select_schedule") || "Select Schedule"}
                                 <span className="text-red-600">*</span>
                              </label>
                              <Select
                                 value={values.schedulingId || ""}
                                 onValueChange={(value) => setFieldValue("schedulingId", value)}
                              >
                                 <SelectTrigger className="input-class h-10 text-sm">
                                    <SelectValue
                                       placeholder={
                                          t("scheduling.select_schedule") || "Select Schedule"
                                       }
                                    />
                                 </SelectTrigger>
                                 <SelectContent>
                                    <SelectGroup>
                                       {overlappingScheduleOptions.map((opt) => (
                                          <SelectItem key={opt._id} value={opt._id}>
                                             {opt.label}
                                          </SelectItem>
                                       ))}
                                    </SelectGroup>
                                 </SelectContent>
                              </Select>
                              <ErrorMessage
                                 name="schedulingId"
                                 component="p"
                                 className="text-red-600 text-sm mt-1"
                              />
                              <p className="text-xs text-muted-foreground mt-1">
                                 {t("scheduling.Multiple_schedules_overlap_period") ||
                                    "Multiple schedules overlap this period for the employee. Select which schedule to update."}
                              </p>
                           </div>
                        )}

                        <div className="space-y-3">
                           <label className="block text-sm font-medium">
                              {t("shifting.shifting") || t("shifting.shift_name")}
                              <span className="text-red-600">*</span>
                           </label>
                           <RadioGroup
                              value={values.shiftPickMode || "old"}
                              onValueChange={(value) =>
                                 applyShiftPickMode(value === "new" ? "new" : "old")
                              }
                              className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                              disabled={!selectedSiteId}
                           >
                              {[
                                 {
                                    value: "old",
                                    id: "change-period-old-shift",
                                    label:
                                       t("scheduling.old_shift") || "Old Shift",
                                 },
                                 {
                                    value: "new",
                                    id: "change-period-add-new-shift",
                                    label:
                                       t("scheduling.add_new_shift") || "Add New",
                                 },
                              ].map(({ value, id, label }) => {
                                 const isSelected = values.shiftPickMode === value;
                                 return (
                                    <label
                                       key={value}
                                       htmlFor={id}
                                       className={cn(
                                          "flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 transition-colors",
                                          !selectedSiteId && "pointer-events-none opacity-60",
                                          isSelected
                                             ? "border-primary bg-muted/30"
                                             : "border-border bg-card hover:bg-muted/10"
                                       )}
                                    >
                                       <RadioGroupItem value={value} id={id} className="shrink-0" />
                                       <span className="min-w-0 flex-1 text-sm font-semibold leading-snug">
                                          {label}
                                       </span>
                                    </label>
                                 );
                              })}
                           </RadioGroup>
                        </div>

                        {values.shiftPickMode === "old" ? (
                           <div>
                              <label className="block text-sm font-medium mb-1">
                                 {t("scheduling.select_shift") || t("shifting.select_shift")}
                                 <span className="text-red-600">*</span>
                              </label>
                              <Select
                                 value={values.shiftId || ""}
                                 onValueChange={applyExistingShift}
                                 disabled={!selectedSiteId || shiftIsFetching}
                              >
                                 {shiftIsFetching ? (
                                    <div className="flex items-center justify-center h-10">
                                       <Loader className="w-4 h-4 animate-spin" />
                                    </div>
                                 ) : (
                                    <SelectTrigger className="input-class h-10 text-sm">
                                       <SelectValue
                                          placeholder={
                                             t("scheduling.select_shift") || "Select shift"
                                          }
                                       />
                                    </SelectTrigger>
                                 )}
                                 <SelectContent>
                                    {!selectedSiteId ? (
                                       <div className="px-3 py-2 text-sm text-muted-foreground">
                                          {t("common.select_site_first") || "Select site first"}
                                       </div>
                                    ) : siteShiftOptions.length > 0 ? (
                                       <SelectGroup>
                                          {siteShiftOptions.map((shift: any) => {
                                             const start = shift.startTime
                                                ? moment(shift.startTime, "HH:mm").format("hh:mm A")
                                                : "";
                                             const end = shift.endTime
                                                ? moment(shift.endTime, "HH:mm").format("hh:mm A")
                                                : "";
                                             const label =
                                                start && end
                                                   ? `${shift.shiftName} (${start} - ${end})`
                                                   : String(shift.shiftName || "");
                                             return (
                                                <SelectItem
                                                   key={shift._id}
                                                   value={String(shift._id)}
                                                >
                                                   {label}
                                                </SelectItem>
                                             );
                                          })}
                                       </SelectGroup>
                                    ) : (
                                       <div className="px-3 py-2 text-sm text-muted-foreground">
                                          {t("general_module.no_shifts_found") ||
                                             "No shifts found"}
                                       </div>
                                    )}
                                 </SelectContent>
                              </Select>
                              <ErrorMessage
                                 name="shiftId"
                                 component="p"
                                 className="text-red-600 text-sm mt-1"
                              />
                           </div>
                        ) : (
                           <>
                              <div>
                                 <label className="block text-sm font-medium mb-1">
                                    {t("shifting.shift_name") || t("shifting.shifting")}
                                    <span className="text-red-600">*</span>
                                 </label>
                                 <Select
                                    value={
                                       STANDARD_SHIFT_THEMES.includes(
                                          values.shiftName as StandardShiftTheme
                                       )
                                          ? values.shiftName
                                          : ""
                                    }
                                    onValueChange={applyShiftTheme}
                                    disabled={!selectedSiteId}
                                 >
                                    <SelectTrigger className="input-class h-10 text-sm">
                                       <SelectValue
                                          placeholder={
                                             t("shifting.select_shift_name") ||
                                             t("scheduling.select_shift") ||
                                             "Select shift"
                                          }
                                       />
                                    </SelectTrigger>
                                    <SelectContent>
                                       {!selectedSiteId ? (
                                          <div className="px-3 py-2 text-sm text-muted-foreground">
                                             {t("common.select_site_first") ||
                                                "Select site first"}
                                          </div>
                                       ) : (
                                          <SelectGroup>
                                             <SelectItem value="Morning">
                                                {t("shifting.morning")}
                                             </SelectItem>
                                             <SelectItem value="Afternoon">
                                                {t("shifting.afternoon")}
                                             </SelectItem>
                                             <SelectItem value="Evening">
                                                {t("shifting.evening")}
                                             </SelectItem>
                                          </SelectGroup>
                                       )}
                                    </SelectContent>
                                 </Select>
                                 <ErrorMessage
                                    name="shiftName"
                                    component="p"
                                    className="text-red-600 text-sm mt-1"
                                 />
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 relative z-0">
                                 <div className="min-w-0 w-full">
                                    <label className="block text-sm font-medium mb-1">
                                       {t("shifting.start_time")}
                                       <span className="text-red-600">*</span>
                                    </label>
                                    <TimeInput
                                       value={values.startTime}
                                       onChange={(value) => setFieldValue("startTime", value)}
                                       placeholder={t("shifting.select_start_time")}
                                       t={t}
                                       lng={lng}
                                    />
                                    <ErrorMessage
                                       name="startTime"
                                       component="p"
                                       className="text-red-600 text-sm mt-1"
                                    />
                                 </div>
                                 <div className="min-w-0 w-full">
                                    <label className="block text-sm font-medium mb-1">
                                       {t("shifting.end_time")}
                                       <span className="text-red-600">*</span>
                                    </label>
                                    <TimeInput
                                       value={values.endTime}
                                       onChange={(value) => setFieldValue("endTime", value)}
                                       placeholder={t("shifting.select_end_time")}
                                       t={t}
                                       lng={lng}
                                    />
                                    <ErrorMessage
                                       name="endTime"
                                       component="p"
                                       className="text-red-600 text-sm mt-1"
                                    />
                                 </div>
                              </div>
                           </>
                        )}
                     </div>
                     <DialogFooter>
                        <Button type="submit" disabled={btnLoading} className="w-full">
                           {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("common.submit")}
                        </Button>
                     </DialogFooter>
                  </form>
               </FormikProvider>
            </div>
         </DialogContent>
      </Dialog>
   );
};

export default ChangeSchedulePeriodModal;
