"use client";
import { Button } from "@/components/ui/button";
import { type FC, useState, useMemo, useEffect, useRef } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { toast } from "react-toastify";
import { Loader, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmployeeSelectOption } from "@/components/common/EmployeeSelectOption";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { sitesList } from "@/actions/siteAction";
import { shiftingList } from "@/actions/shiftingAction";
import { schedulingEditValidationSchema, schedulingValidationSchema } from "@/validation/validations";
import {
   addScheduling,
   type AddSchedulingPayload,
   editScheduling,
   type EditSchedulingPayload,
   type SchedulingPayload,
} from "@/actions/schedulingAction";
import { getGuardByIdApi, getGuardList } from "@/actions/authAction";
import { siteSupervisorList } from "@/actions/siteSupervisorAction";
import { getInstructionList } from "@/actions/instruction";
import { MultiSelect } from "@/components/ui/multi-select";
import moment from "moment";
import { SingleDatePicker } from "@/components/ui/CustomDatePicker";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone, formatPickerDateAsYmd, getTimezoneTodayLocalDate, parseYmdToLocalDate } from "@/helpers/timezoneHelper";
import { getCurrentDateInCompanyTimezone, isScheduleCurrentlyActive } from "@/lib/schedulingDateHelper";
import { UserType } from "@/actions/clientCommon";
import { sortShiftsCustomLast } from "@/helpers/shiftNameHelper";

// Helper function to convert Arabic numerals to Western numerals
const convertArabicToEnglishNumbers = (str: string): string => {
   const arabicNumbers = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
   const englishNumbers = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
   let converted = str;
   for (let i = 0; i < arabicNumbers.length; i++) {
      const regex = new RegExp(arabicNumbers[i], "g");
      converted = converted.replace(regex, englishNumbers[i]);
   }
   return converted;
};

interface Props {
   open: boolean;
   close: () => void;
   editData: SchedulingPayload | null;
   t: (key: string) => string;
   /** Prefill Assignee Type from Scheduling List Employees / Site Supervisors tab */
   defaultAssigneeUserType?: number;
}

const resolveDefaultAssigneeUserType = (value?: number) =>
   value === UserType.SITE_SUPERVISOR ? UserType.SITE_SUPERVISOR : UserType.GUARD;

const ShiftingModal: FC<Props> = ({ open, close, editData, t, defaultAssigneeUserType }) => {
   const queryClient = useQueryClient();
   const [btnLoading, setBtnLoading] = useState(false);
   const [listSiteData, setListSiteData] = useState<any>([]);
   const [selectedSiteId, setSelectedSiteId] = useState<string>("");
   // Add state to track if form has been initialized
   const [formInitialized, setFormInitialized] = useState(false);
   const siteManuallyChangedRef = useRef(false);
   const lastAutoFilledGuardIdRef = useRef<string>("");
   const useStore = useAuthStore();
   const { adminData } = useStore();
   const companyTimezone = adminData?.attendanceTimezone;

   const todayInCompanyTz = useMemo(
      () => getTimezoneTodayLocalDate(companyTimezone),
      [companyTimezone]
   );

   const todayYmd = useMemo(
      () => getCurrentDateInCompanyTimezone(companyTimezone),
      [companyTimezone]
   );

   const shouldDisableEditStartFields = useMemo(() => {
      if (!editData?.fromDate) return false;
      const fromDate = formatDateInTimezone(editData.fromDate, companyTimezone, "YYYY-MM-DD");
      // Lock once the schedule has started (today or any previous day in company TZ).
      return fromDate <= todayYmd;
   }, [editData?.fromDate, companyTimezone, todayYmd]);

   const isScheduleCurrentlyRunning = useMemo(() => {
      if (!editData) return false;
      return isScheduleCurrentlyActive(editData, companyTimezone);
   }, [editData, companyTimezone, todayYmd]);

   const isSiteSelectDisabled = isScheduleCurrentlyRunning;

   const schema = editData ? schedulingEditValidationSchema(t) : schedulingValidationSchema(t, companyTimezone);

   const {
      data: siteData,
      refetch: listSiteIsFetching,
      isFetching,
   } = useQuery(
      useMemo(() => ["siteList"], []),
      async () => {
         const isPermission = true;
         const response = await sitesList({ isActive: "1", isPermission: isPermission });
         if (response?.status == 2) {
            handleApiError(response);
         }
         return response?.data;
      },
      {
         enabled: true,
         refetchOnWindowFocus: false,
      }
   );

   // Update the shifting data query to use selectedSiteId
   const { data: shiftingData, isFetching: shiftIsFetching } = useQuery(
      useMemo(() => ["shift-list", selectedSiteId], [selectedSiteId]),
      async () => {
         if (selectedSiteId) {
            const isPermission = true;
            const response = await shiftingList({ siteId: selectedSiteId, isActive: "1", isPermission: isPermission });
            return response?.data;
         }
         return null;
      },
      {
         enabled: !!selectedSiteId,
         refetchOnWindowFocus: false,
      }
   );

   const sortedShiftingData = useMemo(
      () => sortShiftsCustomLast(Array.isArray(shiftingData) ? shiftingData : []),
      [shiftingData]
   );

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

   const { data: siteSupervisorData, isFetching: siteSupervisorFetching } = useQuery(
      useMemo(() => ["scheduling-site-supervisor-list"], []),
      async () => {
         const response = await siteSupervisorList({ isActive: "1", page: 1, limit: 500, isPermission: true });
         if (response?.status == 2) {
            handleApiError(response);
            return [];
         }
         return Array.isArray(response?.data) ? response.data : [];
      },
      {
         enabled: true,
         refetchOnWindowFocus: false,
      }
   );

   const { data: instructionsData } = useQuery(
      useMemo(() => ["instruction-list", selectedSiteId], [selectedSiteId]),
      async () => {
         if (selectedSiteId) {
            const isPermission = true;
            const response = await getInstructionList({ siteId: selectedSiteId, isPermission: isPermission });
            return response?.data;
         }
         return null;
      },
      {
         enabled: !!selectedSiteId,
         refetchOnWindowFocus: false,
      }
   );

   const { mutateAsync: addSchedulingApi } = useMutation(
      async (data: AddSchedulingPayload) => {
         return await addScheduling(data);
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
               queryClient.invalidateQueries(["scheduling-list"]);
            }
            setBtnLoading(false);
         },
         onError: (error) => {
            setBtnLoading(false);
         },
      }
   );

   const { mutateAsync: editSchedulingApi } = useMutation(
      async (data: EditSchedulingPayload) => {
         return await editScheduling(data);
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
               queryClient.invalidateQueries(["scheduling-list"]);
               queryClient.invalidateQueries(["attendance-list"]);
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
         schedulingId: editData?._id ?? "",
         assigneeUserType: Number(
            (editData as any)?.assigneeUserType ??
               resolveDefaultAssigneeUserType(defaultAssigneeUserType)
         ),
         assigneeId: editData?.guard?._id ?? (editData as any)?.assigneeId ?? "",
         siteId: editData?.site?._id ?? "",
         shiftId: editData?.shift?._id ?? "",
         fromDate: editData?.fromDate
            ? formatDateInTimezone(editData.fromDate, companyTimezone, "YYYY-MM-DD")
            : getCurrentDateInCompanyTimezone(companyTimezone),
         toDate: editData?.toDate ? formatDateInTimezone(editData.toDate, companyTimezone, "YYYY-MM-DD") : "",
         instructions: Array.isArray(editData?.instructions)
            ? editData.instructions.map((instruction: any) =>
               typeof instruction === "string" ? instruction : instruction._id
            )
            : [],
      },
      validateOnBlur: false,
      validateOnChange: false,
      validate: createZodValidator(schema),
      onSubmit: async (values) => {
         // Convert Arabic numerals to English numerals for API submission
         const submitValues = {
            ...values,
            assigneeUserType: Number(values.assigneeUserType) || UserType.GUARD,
            fromDate: values.fromDate ? convertArabicToEnglishNumbers(values.fromDate) : "", // Convert Arabic numerals to English
            toDate: values.toDate ? convertArabicToEnglishNumbers(values.toDate) : "", // Convert Arabic numerals to English
         };

         setBtnLoading(true);
         if (editData) {
            await editSchedulingApi(submitValues);
            setBtnLoading(false);
         } else {
            await addSchedulingApi(submitValues);
         }
      },
   });

   // Set initial selected site ID when editing or when form initializes
   useEffect(() => {
      if (editData?.site?._id && !formInitialized) {
         setSelectedSiteId(editData.site._id);
         setFormInitialized(true);
      }
   }, [editData, formInitialized]);

   const handleClose = () => {
      close();
      resetForm();
      setBtnLoading(false);
      setListSiteData([]);
      setSelectedSiteId(""); // Reset selected site
      setFormInitialized(false); // Reset form initialization flag
      siteManuallyChangedRef.current = false;
      lastAutoFilledGuardIdRef.current = "";
   };

   const handleAssigneeTypeChange = (value: string) => {
      const nextType = Number(value) || UserType.GUARD;
      setFieldValue("assigneeUserType", nextType);
      setFieldValue("assigneeId", "");
      setFieldError("assigneeId", "");
      siteManuallyChangedRef.current = false;
      lastAutoFilledGuardIdRef.current = "";
      setFieldValue("siteId", "");
      setSelectedSiteId("");
      setFieldValue("shiftId", "");
      setFieldValue("instructions", []);
      setFieldError("siteId", "");
      setFieldError("shiftId", "");
      setFieldError("instructions", "");
   };

   const handleGuardChange = (guardId: string) => {
      setFieldValue("assigneeId", guardId);
      setFieldError("assigneeId", "");
      setFieldTouched("assigneeId", false);
      siteManuallyChangedRef.current = false;
      lastAutoFilledGuardIdRef.current = "";
      setFieldValue("siteId", "");
      setSelectedSiteId("");
      setFieldValue("shiftId", "");
      setFieldValue("instructions", []);
      setFieldError("siteId", "");
      setFieldError("shiftId", "");
      setFieldError("instructions", "");
   };

   // Handle site selection change
   const handleSiteChange = (siteId: string) => {
      siteManuallyChangedRef.current = true;
      setFieldValue("siteId", siteId);
      setSelectedSiteId(siteId);
      // Clear the siteId error and reset touched state
      setFieldError("siteId", "");
      setFieldTouched("siteId", false);
      // Reset shift and instructions selection when site changes
      setFieldValue("shiftId", "");
      setFieldValue("instructions", []);
      // Also clear errors for dependent fields since they're being reset
      setFieldError("shiftId", "");
      setFieldError("instructions", "");
   };

   // Helper functions to handle date changes - Fixed to properly handle cleared dates
   const handleFromDateChange = (date: Date | undefined) => {
      const dateString = date ? formatPickerDateAsYmd(date) ?? "" : "";
      setFieldValue("fromDate", dateString);
      setFieldError("fromDate", "");

      if (values.toDate && date) {
         const toDate = parseYmdToLocalDate(values.toDate);
         if (toDate && (date > toDate || toDate < todayInCompanyTz)) {
            setFieldValue("toDate", "");
            setFieldError("toDate", "");
         }
      }
   };

   const handleToDateChange = (date: Date | undefined) => {
      const dateString = date ? formatPickerDateAsYmd(date) ?? "" : "";
      setFieldValue("toDate", dateString);
      setFieldError("toDate", ""); // Clear error when date is selected or cleared
   };

   const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values, setFieldTouched } = formik;

   const isSiteSupervisorAssignee =
      Number(values.assigneeUserType) === UserType.SITE_SUPERVISOR;

   const { data: selectedGuardData } = useQuery(
      useMemo(() => ["guard-site-prefill", values.assigneeId], [values.assigneeId]),
      async () => {
         const response = await getGuardByIdApi(values.assigneeId, true);
         if (response?.status == 2) {
            handleApiError(response);
            return null;
         }
         return response?.data ?? null;
      },
      {
         enabled: !editData && !!values.assigneeId && !isSiteSupervisorAssignee,
         refetchOnWindowFocus: false,
      }
   );

   const selectedSiteSupervisor = useMemo(() => {
      if (!isSiteSupervisorAssignee || !values.assigneeId) return null;
      return (siteSupervisorData || []).find((s: any) => s._id === values.assigneeId) || null;
   }, [isSiteSupervisorAssignee, values.assigneeId, siteSupervisorData]);

   // Site Supervisor can be scheduled to any site; site is auto-assigned when schedule starts
   const availableSitesForAssignee = useMemo(() => siteData || [], [siteData]);

   useEffect(() => {
      if (editData || !values.assigneeId) return;
      if (siteManuallyChangedRef.current) return;
      if (lastAutoFilledGuardIdRef.current === values.assigneeId) return;

      if (isSiteSupervisorAssignee) {
         const firstSiteId = selectedSiteSupervisor?.sites?.[0]?._id || "";
         if (firstSiteId) {
            setFieldValue("siteId", firstSiteId);
            setSelectedSiteId(firstSiteId);
            setFieldError("siteId", "");
         } else {
            setFieldValue("siteId", "");
            setSelectedSiteId("");
         }
         lastAutoFilledGuardIdRef.current = values.assigneeId;
         return;
      }

      if (selectedGuardData === undefined) return;
      const siteId = selectedGuardData?.guard?.siteManagementId ?? "";

      if (siteId) {
         setFieldValue("siteId", siteId);
         setSelectedSiteId(siteId);
         setFieldError("siteId", "");
      } else {
         setFieldValue("siteId", "");
         setSelectedSiteId("");
      }

      lastAutoFilledGuardIdRef.current = values.assigneeId;
   }, [
      editData,
      values.assigneeId,
      selectedGuardData,
      isSiteSupervisorAssignee,
      selectedSiteSupervisor,
      setFieldValue,
      setFieldError,
   ]);

   useHeadlessDialogEscapeClose(open, handleClose);

   return (
      // isFetching || shiftIsFetching || guardFetching || instructionFetching ? (
      //     <Loading2 />
      // ) : (

      <>
         <Dialog
            open={open}
            onOpenChange={v => {
               if (!v) {
                  close();
               }
            }}>



            <DialogContent>
               <DialogHeader><DialogTitle>
                  {editData ? t("scheduling.edit_scheduling") : t("scheduling.add_scheduling")}
               </DialogTitle></DialogHeader>
               <div className="dialog-body max-h-[70vh] overflow-y-auto">
                  <FormikProvider value={formik}>
                     <form onSubmit={handleSubmit} className="flex flex-col"><div className="px-6 pt-5 pb-4 space-y-4">
                        <div className="space-y-4">
                           <div>
                              <label htmlFor="assigneeUserType" className="block text-sm font-medium mb-1">
                                 {t("scheduling.assignee_type")}
                                 <span className="text-red-600">*</span>
                              </label>
                              <Select
                                 value={String(getFieldProps("assigneeUserType").value || UserType.GUARD)}
                                 onValueChange={handleAssigneeTypeChange}
                                 disabled={shouldDisableEditStartFields}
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
                              <ErrorMessage name="assigneeUserType" component="p" className="text-red-600 text-sm mt-1" />
                           </div>

                           <div>
                              <label htmlFor="assigneeId" className="block text-sm font-medium mb-1">
                                 {isSiteSupervisorAssignee
                                    ? t("scheduling.site_supervisor")
                                    : t("scheduling.guard")}
                                 <span className="text-red-600">*</span>
                              </label>
                              <Select
                                 value={getFieldProps("assigneeId").value || ""}
                                 onValueChange={handleGuardChange}
                                 disabled={
                                    shouldDisableEditStartFields ||
                                    (isSiteSupervisorAssignee ? siteSupervisorFetching : guardFetching)
                                 }
                              >
                                 <SelectTrigger className="input-class h-10 text-sm">
                                    <SelectValue
                                       placeholder={
                                          isSiteSupervisorAssignee
                                             ? t("scheduling.select_site_supervisor")
                                             : t("scheduling.select_guard")
                                       }
                                    />
                                 </SelectTrigger>
                                 <SelectContent
                                    showSearch={true}
                                    searchPlaceholder={
                                       isSiteSupervisorAssignee
                                          ? t("scheduling.search_site_supervisor")
                                          : t("guard_module.search_employee") || "Search employee..."
                                    }
                                 >
                                    <SelectGroup>
                                       {isSiteSupervisorAssignee
                                          ? (siteSupervisorData || []).map((supervisor: any) => (
                                               <SelectItem key={supervisor._id} value={supervisor._id}>
                                                  <EmployeeSelectOption
                                                     name={supervisor.name}
                                                     email={supervisor.email}
                                                  />
                                               </SelectItem>
                                            ))
                                          : (guardData || []).map((guard: any) => (
                                               <SelectItem key={guard._id} value={guard._id}>
                                                  <EmployeeSelectOption name={guard.name} email={guard.email} />
                                               </SelectItem>
                                            ))}
                                    </SelectGroup>
                                 </SelectContent>
                              </Select>
                              <ErrorMessage name="assigneeId" component="p" className="text-red-600 text-sm mt-1" />
                           </div>

                           <div>
                              <label htmlFor="siteId" className="block text-sm font-medium mb-1">
                                 {t("site.site_management") || t("shifting.site")}
                                 <span className="text-red-600">*</span>
                              </label>
                              <Select
                                 value={getFieldProps("siteId").value || ""}
                                 onValueChange={handleSiteChange}
                                 disabled={isSiteSelectDisabled || isFetching}
                              >
                                 <SelectTrigger className="input-class h-10 text-sm">
                                    <SelectValue placeholder={t("shifting.select_site")} />
                                 </SelectTrigger>
                                 <SelectContent showSearch={true} searchPlaceholder={t("shifting.search_site")}>
                                    <SelectGroup>
                                       {(availableSitesForAssignee || []).map((site: any) => (
                                          <SelectItem key={site._id} value={site._id}>
                                             {site.name}
                                          </SelectItem>
                                       ))}
                                    </SelectGroup>
                                 </SelectContent>
                              </Select>
                              <ErrorMessage name="siteId" component="p" className="text-red-600 text-sm mt-1" />
                              {isSiteSelectDisabled && (
                                 <p className="text-xs text-muted-foreground mt-1">
                                    {t("scheduling.site_locked_active_schedule")}
                                 </p>
                              )}
                           </div>

                           <div>
                              <label htmlFor="shiftId" className="block text-sm font-medium mb-1">
                                 {t("shifting.shifting")}
                                 <span className="text-red-600">*</span>
                              </label>
                              <Select
                                 value={getFieldProps("shiftId").value}
                                 onValueChange={(value) => setFieldValue("shiftId", value)}
                                 disabled={!selectedSiteId || shiftIsFetching}
                              >
                                 {shiftIsFetching ? (
                                    <div className="flex items-center justify-center">
                                       <Loader className="w-4 h-4 animate-spin" />
                                    </div>
                                 ) : (
                                    <SelectTrigger className="input-class h-10 text-sm">
                                       <SelectValue placeholder={t("scheduling.select_shift")} />
                                    </SelectTrigger>
                                 )}
                                 <SelectContent>
                                    {!selectedSiteId ? (
                                       <div className="px-3 py-2 text-sm text-muted-foreground">
                                          {t("common.select_site_first")}
                                       </div>
                                    ) : sortedShiftingData.length > 0 ? (
                                       sortedShiftingData.map((shift: any) => {
                                          const start = moment(shift.startTime, "HH:mm").format("hh:mm A");
                                          const end = moment(shift.endTime, "HH:mm").format("hh:mm A");
                                          return (
                                             <SelectItem key={shift._id} value={shift._id}>
                                                {shift.shiftName} ({start} - {end})
                                             </SelectItem>
                                          );
                                       })
                                    ) : (
                                       <div className="px-3 py-2 text-sm text-muted-foreground">
                                          {t("general_module.no_shifts_found")}
                                       </div>
                                    )}
                                 </SelectContent>
                              </Select>
                              <ErrorMessage name="shiftId" component="p" className="text-red-600 text-sm mt-1" />
                           </div>

                           <div>
                              <label htmlFor="instructions" className="block text-sm font-medium mb-1">
                                 {t("scheduling.instructions")}
                              </label>

                              <MultiSelect
                                 options={Array.isArray(instructionsData) ? instructionsData : []}
                                 value={getFieldProps("instructions").value || []}
                                 onChange={(value) => setFieldValue("instructions", value)}
                                 placeholder={t("scheduling.select_instruction")}
                                 className="input-class"
                                 instructionText={t("common.select_site_first")}
                                 showInstruction={!selectedSiteId}
                              />
                           </div>

                           <div>
                              <label htmlFor="fromDate" className="block text-sm font-medium mb-1">
                                 {t("scheduling.from_date")}
                                 <span className="text-red-600">*</span>
                              </label>
                              <SingleDatePicker
                                 date={values.fromDate}
                                 onDateChange={handleFromDateChange}
                                 placeholder={t("date_time_picker.placeholder")}
                                 disabled={shouldDisableEditStartFields}
                                 minDate={shouldDisableEditStartFields ? undefined : todayInCompanyTz}
                                 today={todayInCompanyTz}
                              />
                              <ErrorMessage name="fromDate" component="p" className="text-red-600 text-sm mt-1" />
                              {shouldDisableEditStartFields && (
                                 <p className="text-xs text-muted-foreground mt-1">
                                    {t("scheduling.from_date_locked_started_schedule")}
                                 </p>
                              )}
                           </div>

                           <div>
                              <label htmlFor="toDate" className="block text-sm font-medium mb-1">
                                 {t("scheduling.to_date")}
                                 <span className="text-red-600">*</span>
                              </label>
                              <SingleDatePicker
                                 date={values.toDate}
                                 onDateChange={handleToDateChange}
                                 placeholder={t("date_time_picker.placeholder")}
                                 // disabled={shouldDisableFields}
                                 minDate={
                                    values.fromDate
                                       ? parseYmdToLocalDate(values.fromDate) ?? undefined
                                       : undefined
                                 }
                                 today={todayInCompanyTz}
                              />
                              <ErrorMessage name="toDate" component="p" className="text-red-600 text-sm mt-1" />
                           </div>
                        </div>

                     </div><DialogFooter>
                           <Button type="submit" disabled={btnLoading} className="w-full">
                              {btnLoading ? (
                                 <Loader className="w-4 h-4 animate-spin" />
                              ) : editData ? (
                                 t("common.update")
                              ) : (
                                 t("common.submit")
                              )}
                           </Button>
                        </DialogFooter></form>
                  </FormikProvider>
               </div>
            </DialogContent>
         </Dialog>
      </>
   );
   // )
};

export default ShiftingModal;
