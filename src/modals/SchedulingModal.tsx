"use client";
import { Button } from "@/components/ui/button";
import { type FC, useState, useMemo, useEffect } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { toast } from "react-toastify";
import { Loader, X } from "lucide-react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { sitesList } from "@/actions/siteAction";
import "react-time-picker/dist/TimePicker.css";
import { shiftingList } from "@/actions/shiftingAction";
import { schedulingEditValidationSchema, schedulingValidationSchema } from "@/validation/validations";
import {
   addScheduling,
   type AddSchedulingPayload,
   editScheduling,
   type EditSchedulingPayload,
   type SchedulingPayload,
} from "@/actions/schedulingAction";
import { getGuardList } from "@/actions/authAction";
// import { getInstructionList } from "@/actions/instruction";
// import { MultiSelect } from "@/components/ui/multi-select";
import moment from "moment";
import { SingleDatePicker } from "@/components/ui/CustomDatePicker";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone, getTimezoneCurrentDate } from "@/helpers/timezoneHelper";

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
}

const ShiftingModal: FC<Props> = ({ open, close, editData, t }) => {
   const queryClient = useQueryClient();
   const [btnLoading, setBtnLoading] = useState(false);
   const [listSiteData, setListSiteData] = useState<any>([]);
   const [selectedSiteId, setSelectedSiteId] = useState<string>("");
   // Add state to track if form has been initialized
   const [formInitialized, setFormInitialized] = useState(false);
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

   const todayInCompanyTz = (() => {
      const ymd = formatDateInTimezone(getTimezoneCurrentDate(companyTimezone), companyTimezone, "YYYY-MM-DD");
      const d = new Date(ymd + "T00:00:00");
      return isNaN(d.getTime()) ? new Date() : d;
   })();

   const todayYmd = formatDateInTimezone(getTimezoneCurrentDate(companyTimezone), companyTimezone, "YYYY-MM-DD");

   // Check if fields should be disabled (when editing and fromDate is before today in company timezone)
   const shouldDisableFields = useMemo(() => {
      if (!editData?.fromDate) return false;
      const fromDate = formatDateInTimezone(editData.fromDate, companyTimezone, "YYYY-MM-DD");
      return fromDate < todayYmd;
   }, [editData?.fromDate, companyTimezone, todayYmd]);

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

   // Instructions field hidden on frontend — instruction list fetch commented out
   // const { data: instructionsData, isFetching: instructionFetching } = useQuery(
   //    useMemo(() => ["instruction-list", selectedSiteId], [selectedSiteId]),
   //    async () => {
   //       if (selectedSiteId) {
   //          const isPermission = true;
   //          const response = await getInstructionList({ siteId: selectedSiteId, isPermission: isPermission });
   //          return response?.data;
   //       }
   //       return null;
   //    },
   //    {
   //       enabled: !!selectedSiteId,
   //       refetchOnWindowFocus: false,
   //    }
   // );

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
         guardId: editData?.guard?._id ?? "",
         siteId: editData?.site?._id ?? "",
         shiftId: editData?.shift?._id ?? "",
         fromDate: editData?.fromDate ? formatDateInTimezone(editData.fromDate, companyTimezone, "YYYY-MM-DD") : formatDateInTimezone(getTimezoneCurrentDate(companyTimezone), companyTimezone, "YYYY-MM-DD"),
         toDate: editData?.toDate ? formatDateInTimezone(editData.toDate, companyTimezone, "YYYY-MM-DD") : "",
         instructions: Array.isArray(editData?.instructions)
            ? editData.instructions.map((instruction: any) =>
               typeof instruction === "string" ? instruction : instruction._id
            )
            : [],
      },
      validateOnBlur: false,
      validate: createZodValidator(schema),
      onSubmit: async (values) => {
         console.log("Form values:", values);

         // Fix: Create a copy of values and handle empty strings for dates
         // Convert Arabic numerals to English numerals for API submission
         const submitValues = {
            ...values,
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
   };

   // Handle site selection change
   const handleSiteChange = (siteId: string) => {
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
      // Fix: Handle undefined/cleared dates properly
      const dateString = date ? dateToYYYYMMDD(date) : "";
      setFieldValue("fromDate", dateString);
      setFieldError("fromDate", ""); // Clear error when date is selected or cleared

      // Clear toDate when it falls before the new from date or before today
      if (values.toDate && date) {
         const toDate = parseLocalYYYYMMDD(values.toDate);
         if (toDate && (date > toDate || toDate < todayInCompanyTz)) {
            setFieldValue("toDate", "");
            setFieldError("toDate", "");
         }
      }
   };

   const handleToDateChange = (date: Date | undefined) => {
      // Fix: Handle undefined/cleared dates properly
      const dateString = date ? dateToYYYYMMDD(date) : "";
      setFieldValue("toDate", dateString);
      setFieldError("toDate", ""); // Clear error when date is selected or cleared
   };

   const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values, setFieldTouched } = formik;

   const toDateMin = useMemo(() => {
      const from = parseLocalYYYYMMDD(values.fromDate);
      if (from && from >= todayInCompanyTz) return from;
      return todayInCompanyTz;
   }, [values.fromDate, todayInCompanyTz]);

   useHeadlessDialogEscapeClose(open, handleClose);

   return (
      // isFetching || shiftIsFetching || guardFetching || instructionFetching ? (
      //     <Loading2 />
      // ) : (

      <>
         <Dialog open={open} as="div" className="relative z-20 focus:outline-none" onClose={() => {}}>
            <DialogBackdrop className="fixed inset-0 bg-black/60" />
            <div className="fixed inset-0 z-10 w-screen">
               <div className="fixed inset-0 flex justify-center items-center overflow-y-auto pt-10 pb-2">
                  <DialogPanel
                     transition
                     className="w-full max-w-md rounded-xl shadow-lg dark:shadow-secondary/30 bg-white dark:bg-[#050505] backdrop-blur-2xl duration-300 ease-out data-[closed]:transform-[scale(95%)] data-[closed]:opacity-0"
                  >
                     <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                        <DialogTitle
                           as="h3"
                           className="text-lg font-semibold leading-none tracking-tight rtl:text-right"
                        >
                           {editData ? t("scheduling.edit_scheduling") : t("scheduling.add_scheduling")}
                        </DialogTitle>
                        <Button
                           onClick={close}
                           variant={"outline"}
                           className="absolute end-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg"
                        >
                           <X className="h-3 w-3" />
                        </Button>
                     </div>
                     <div className="dialog-body">
                        <FormikProvider value={formik}>
                           <form onSubmit={handleSubmit} className="px-6 py-4">
                              <div className="space-y-4">
                                 <div>
                                    <label htmlFor="guardId" className="block text-sm font-medium mb-1">
                                       {t("scheduling.guard")}
                                       <span className="text-red-600">*</span>
                                    </label>
                                    <Select
                                       value={getFieldProps("guardId").value}
                                       onValueChange={(value) => setFieldValue("guardId", value)}
                                       disabled={shouldDisableFields}
                                    >
                                       <SelectTrigger className="input-class h-10 text-sm">
                                          <SelectValue placeholder={t("scheduling.select_guard")} />
                                       </SelectTrigger>
                                       <SelectContent>
                                          {guardData && guardData.length > 0 ? (
                                             guardData.map((guard: any) => (
                                                <SelectItem key={guard._id} value={guard._id} className="text-sm">
                                                   {guard.name}
                                                </SelectItem>
                                             ))
                                          ) : (
                                             <div className="px-3 py-2 text-sm text-muted-foreground">
                                                {t("general_module.no_guards_found")}
                                             </div>
                                          )}
                                       </SelectContent>
                                    </Select>
                                    <ErrorMessage name="guardId" component="p" className="text-red-600 text-sm mt-1" />
                                 </div>

                                 <div>
                                    <label htmlFor="siteId" className="block text-sm font-medium mb-1">
                                       {t("shifting.site")}
                                       <span className="text-red-600">*</span>
                                    </label>
                                    <Select
                                       value={getFieldProps("siteId").value}
                                       onValueChange={handleSiteChange}
                                       disabled={shouldDisableFields}
                                    >
                                       <SelectTrigger className="input-class h-10 text-sm">
                                          <SelectValue placeholder={t("shifting.select_site")} />
                                       </SelectTrigger>
                                       <SelectContent>
                                          {siteData && siteData.length > 0 ? (
                                             siteData.map((site: any) => (
                                                <SelectItem key={site._id} value={site._id} className="text-sm">
                                                   {site.name}
                                                </SelectItem>
                                             ))
                                          ) : (
                                             <div className="px-3 py-2 text-sm text-muted-foreground">
                                                {t("general_module.no_sites_found")}
                                             </div>
                                          )}
                                       </SelectContent>
                                    </Select>
                                    <ErrorMessage name="siteId" component="p" className="text-red-600 text-sm mt-1" />
                                 </div>

                                 <div>
                                    <label htmlFor="shiftId" className="block text-sm font-medium mb-1">
                                       {t("shifting.shifting")}
                                       <span className="text-red-600">*</span>
                                    </label>
                                    <Select
                                       value={getFieldProps("shiftId").value}
                                       onValueChange={(value) => setFieldValue("shiftId", value)}
                                       disabled={shouldDisableFields || !selectedSiteId || shiftIsFetching}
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
                                          ) : shiftingData && shiftingData.length > 0 ? (
                                             shiftingData.map((shift: any) => {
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

                                 {/* Instructions field hidden (frontend only) */}
                                 {/* <div>
                                    <label htmlFor="instructions" className="block text-sm font-medium mb-1">
                                       {t("scheduling.instructions")}
                                       <span className="text-red-600">*</span>
                                    </label>

                                    <MultiSelect
                                       options={instructionsData || []}
                                       value={getFieldProps("instructions").value || []}
                                       onChange={(value) => setFieldValue("instructions", value)}
                                       placeholder={t("scheduling.select_instruction")}
                                       className="input-class"
                                       instructionText={t("common.select_site_first")}
                                       showInstruction={!selectedSiteId}
                                    />
                                 </div> */}

                                 <div>
                                    <label htmlFor="fromDate" className="block text-sm font-medium mb-1">
                                       {t("scheduling.from_date")}
                                       <span className="text-red-600">*</span>
                                    </label>
                                    <SingleDatePicker
                                       date={values.fromDate}
                                       onDateChange={handleFromDateChange}
                                       placeholder={t("date_time_picker.placeholder")}
                                       disabled={shouldDisableFields}
                                       minDate={todayInCompanyTz}
                                       today={todayInCompanyTz}
                                    />
                                    <ErrorMessage name="fromDate" component="p" className="text-red-600 text-sm mt-1" />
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
                                       minDate={toDateMin}
                                       today={todayInCompanyTz}
                                    />
                                    <ErrorMessage name="toDate" component="p" className="text-red-600 text-sm mt-1" />
                                 </div>
                              </div>
                              <div className="border-t border-border pt-4 mt-4">
                                 <Button type="submit" disabled={btnLoading} className="w-full">
                                    {btnLoading ? (
                                       <Loader className="w-4 h-4 animate-spin" />
                                    ) : editData ? (
                                       t("common.update")
                                    ) : (
                                       t("common.submit")
                                    )}
                                 </Button>
                              </div>
                           </form>
                        </FormikProvider>
                     </div>
                  </DialogPanel>
               </div>
            </div>
         </Dialog>
      </>
   );
   // )
};

export default ShiftingModal;
