"use client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { InputPassWord } from "@/components/ui/input-password";
import { FC, useMemo, useRef, useState } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { useQuery, useMutation, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader, Mail, X } from "lucide-react";
import { AdvanceDatePicker } from "@/components/ui/AdvanceDatePicker";
import { InputIcon } from "@/components/ui/input-icon";
import { addCompanyApi, editCompanyApi, getPackageApi } from "@/actions/authAction";
import PhoneInput from "@/components/ui/phone-input";
import { useRouter } from "next/navigation";
import { companyValidationSchema } from "@/validation/validations";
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
import {
   filterTimezoneOptions,
   formatDateInTimezone,
   getTimezoneTodayLocalDate,
   getTimezonesList,
   mergeTimezoneSelectedIfMissing,
} from "@/helpers/timezoneHelper";
import moment from "moment";

interface CompanyData {
   _id: string;
   name?: string;
   cmpName?: string;
   email: string;
   password?: string;
   mobile?: string;
   package?: string;
   packageId?: {
      _id: string;
      name?: string; // Optional: if you are also using package name
   };
   expiryDate?: string;
   attendanceTimezone?: string;
}

interface Props {
   open: boolean;
   close: () => void;
   editDeviceData: CompanyData | null;
   t: (key: string) => string;
}

const CompanyModal: FC<Props> = ({ open, close, editDeviceData, t }) => {
   const queryClient = useQueryClient();
   const [btnLoading, setBtnLoading] = useState(false);
   const router = useRouter();

   const companySchema = companyValidationSchema(t);
   const [searchText, setSearchText] = useState("");
   const [currentPage, setCurrentPage] = useState(1);
   const [limit, setLimit] = useState(10);
   const [total, setTotal] = useState(0);
   const [statusFilter, setStatusFilter] = useState<string>("all");

   const {
      data: packageData,
      isFetching: isLoading,
      refetch,
   } = useQuery(
      useMemo(() => ["packageList", searchText], [searchText]),
      async () => {
         const ispermission = true;
         const response = await getPackageApi(ispermission);
         if (response?.status == 2) {
            handleApiError(response);
         }
         return response.data;
      },
      {
         enabled: true,
         refetchOnWindowFocus: false,
      }
   );
   const timezoneData = useMemo(() => getTimezonesList(), []);
   const [timezoneSearch, setTimezoneSearch] = useState("");
   const timezoneSearchInputRef = useRef<HTMLInputElement>(null);

   const formik = useFormik({
      enableReinitialize: true,
      initialValues: {
         userId: editDeviceData?._id ?? "",
         name: editDeviceData?.name ?? "",
         cmpName: editDeviceData?.cmpName ?? "",
         email: editDeviceData?.email ?? "",
         password: editDeviceData?.password ?? "",
         mobile: editDeviceData?.mobile ?? "",
         package: editDeviceData?.package ?? "",
         // packageId: editDeviceData?.packageId ?? "",
         packageId: editDeviceData?.packageId?._id ?? "",

         expiryDate: editDeviceData?.expiryDate ? new Date(editDeviceData.expiryDate) : null,
         attendanceTimezone: editDeviceData?.attendanceTimezone ?? "",
      },
      validateOnBlur: false,
      // validate: createZodValidator(companySchema),
      validate: createZodValidator(companyValidationSchema(t, !!editDeviceData?._id)),
      onSubmit: async (values) => {
         const payload = {
            ...values,
            expiryDate: values.expiryDate ? new Date(values.expiryDate).toISOString() : "",
            userId: editDeviceData?._id ?? undefined,
            packageId: values.packageId,
         };
         setBtnLoading(true);

         if (editDeviceData) {
            await editCompanyApiData(payload);
         } else {
            await addCompanyApiData(payload);
         }
      },
   });

   const { mutateAsync: addCompanyApiData } = useMutation(
      async (data: any) => {
         return await addCompanyApi(data);
      },
      {
         onSuccess: async (data) => {
            const errorStatus = data?.status;
            if (errorStatus == 2) {
               handleApiError(data?.error, setFieldError);
            } else {
               const message = data?.message;
               toast.success(message);
               setBtnLoading(false);
               handleClose();
               queryClient.invalidateQueries(["companyList"]);
            }
            setBtnLoading(false);
         },
         onError: (error: any) => {
            setBtnLoading(false);
         },
      }
   );

   const { mutateAsync: editCompanyApiData } = useMutation(
      async (data: any) => {
         return await editCompanyApi(data);
      },
      {
         onSuccess: async (data) => {
            const errorStatus = data?.status;
            if (errorStatus == 2) {
               handleApiError(data?.error, setFieldError);
            } else {
               const message = data?.message;
               toast.success(message);
               setBtnLoading(false);
               handleClose();
               queryClient.invalidateQueries(["companyList"]);
            }
            setBtnLoading(false);
         },
         onError: (error: any) => {
            setBtnLoading(false);
         },
      }
   );

   const handleClose = () => {
      close();
      resetForm();
      setBtnLoading(false);
   };

   const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values, setFieldTouched } = formik;

   const filteredTimezones = useMemo(
      () =>
         mergeTimezoneSelectedIfMissing(
            filterTimezoneOptions(timezoneData, timezoneSearch),
            timezoneData,
            values.attendanceTimezone
         ),
      [timezoneData, timezoneSearch, values.attendanceTimezone]
   );

   const isPackageNotExpired = !!(
      editDeviceData?.expiryDate && moment().startOf("day").isBefore(moment(editDeviceData.expiryDate).startOf("day"))
   );
   const isEditMode = !!editDeviceData?._id;

   const todayInCompanyTz = useMemo(
      () => (values.attendanceTimezone ? getTimezoneTodayLocalDate(values.attendanceTimezone) : undefined),
      [values.attendanceTimezone]
   );

   const todayLabelInTimezone = useMemo(() => {
      if (!values.attendanceTimezone) return "";
      return formatDateInTimezone(new Date(), values.attendanceTimezone, "DD-MM-YYYY");
   }, [values.attendanceTimezone]);

   const isExpiryPickerDisabled = isPackageNotExpired || !values.attendanceTimezone;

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
            <DialogHeader><DialogTitle>
                  {editDeviceData ? t("company_module.edit_company") : t("company_module.add_company")}
               </DialogTitle></DialogHeader>
            <div className="px-6 py-4 overflow-y-auto" style={{ maxHeight: "calc(90vh - 80px)" }}>
               <div className="dialog-body">
                  <FormikProvider value={formik}>
                     <form onSubmit={handleSubmit} className="flex flex-col"><div className="px-6 pt-5 pb-4 space-y-4">
                           <label htmlFor="name" className="block text-sm font-medium">
                              {t("company_module.name")}
                              <span className="text-red-600">*</span>
                           </label>
                           <div>
                              <Input
                                 id="name"
                                 type="text"
                                 placeholder={t("company_module.enterName")}
                                 {...getFieldProps("name")}
                              />
                              <ErrorMessage name="name" component="span" className="pt-1 text-red-600 text-sm" />
                           </div>
                           <label htmlFor="cmpName" className="block text-sm font-medium">
                              {t("company_module.company_name")}
                              <span className="text-red-600">*</span>
                           </label>
                           <div>
                              <Input
                                 id="cmpName"
                                 type="text"
                                 placeholder={t("company_module.enterCmpName")}
                                 {...getFieldProps("cmpName")}
                              />
                              <ErrorMessage name="cmpName" component="span" className="pt-1 text-red-600 text-sm" />
                           </div>
                           <label htmlFor="email" className="block text-sm font-medium">
                              {t("company_module.email")}
                              <span className="text-red-600">*</span>
                           </label>
                           <div>
                              <InputIcon
                                 type="email"
                                 prefixIcon={<Mail className="text-primary" />}
                                 placeholder={t("company_module.enterEmail")}
                                 {...getFieldProps("email")}
                              />
                              <ErrorMessage name="email" component="span" className="pt-1 text-red-600 text-sm" />
                           </div>
                           {!editDeviceData && (
                              <>
                                 <label htmlFor="password" className="block text-sm font-medium">
                                    {t("company_module.password")}
                                    <span className="text-red-600">*</span>
                                 </label>
                                 <div>
                                    <InputPassWord
                                       id="password"
                                       type="password"
                                       placeholder={t("company_module.enterPassword")}
                                       {...getFieldProps("password")}
                                       autoComplete="new-password"
                                    />
                                    <ErrorMessage
                                       name="password"
                                       component="span"
                                       className="pt-1 text-red-600 text-sm"
                                    />
                                 </div>
                              </>
                           )}
                           <label htmlFor="number" className="block text-sm font-medium">
                              {t("company_module.phone_number")}
                              <span className="text-red-600">*</span>
                           </label>
                           <div>
                              <PhoneInput
                                 field={{
                                    name: "mobile",
                                    value: formik.values.mobile,
                                    onChange: (value: string) => setFieldValue("mobile", value),
                                    onBlur: () => setFieldTouched("mobile", true),
                                 }}
                              />
                              <ErrorMessage name="mobile" component="span" className="pt-1 text-red-600 text-sm" />
                           </div>
                           <label htmlFor="package" className="block text-sm font-medium">
                              {t("company_module.select_package")}
                              <span className="text-red-600">*</span>
                           </label>
                           <div className="flex flex-col gap-1 min-w-[130px]">
                              <Select
                                 value={values.packageId}
                                 disabled={isPackageNotExpired}
                                 onValueChange={(value) => {
                                    setFieldValue("packageId", value);
                                 }}
                              >
                                 <SelectTrigger className="input-class text-muted">
                                    <SelectValue placeholder={t("company_module.select_package_type")} />
                                 </SelectTrigger>
                                 <SelectContent>
                                    {packageData && packageData.length > 0 ? (
                                       <SelectGroup>
                                          <SelectLabel>{t("company_module.selectPackage")}</SelectLabel>
                                          {isLoading && <SelectItem value="loading">Loading...</SelectItem>}
                                          {packageData?.map((pkg: any) => (
                                             <SelectItem key={pkg._id} value={pkg._id}>
                                                {`${pkg.title} - $${pkg.amount} | Site: ${pkg.siteLimit} | Guards: ${pkg.guardLimit}`}
                                             </SelectItem>
                                          ))}
                                       </SelectGroup>
                                    ) : (
                                       <div className="px-3 py-2 text-sm text-muted-foreground">
                                          {t("general_module.no_packages_found")}
                                       </div>
                                    )}
                                 </SelectContent>
                              </Select>
                              <ErrorMessage name="packageId" component="span" className="text-red-600 text-sm" />
                           </div>
                           <div>
                              <label htmlFor="attendanceTimezone" className="block text-sm font-medium">
                                 Attendance Timezone
                                 <span className="text-red-600">*</span>
                              </label>
                              <div className="flex flex-col gap-1 min-w-[130px]">
                                 <Select
                                    value={values.attendanceTimezone || ""}
                                    disabled={isEditMode}
                                    onOpenChange={(open) => {
                                       if (!open) {
                                          setFieldTouched("attendanceTimezone", true);
                                          setTimezoneSearch("");
                                       } else {
                                          setTimeout(() => timezoneSearchInputRef.current?.focus(), 0);
                                       }
                                    }}
                                    onValueChange={(value) => {
                                       setFieldValue("attendanceTimezone", value);
                                       setFieldTouched("attendanceTimezone", true);
                                       setTimezoneSearch("");
                                       if (!isEditMode && values.expiryDate) {
                                          const minDate = getTimezoneTodayLocalDate(value);
                                          if (values.expiryDate < minDate) {
                                             setFieldValue("expiryDate", null);
                                          }
                                       }
                                    }}
                                 >
                                    <SelectTrigger className="input-class text-muted">
                                       <SelectValue placeholder="Select attendance timezone" />
                                    </SelectTrigger>
                                    <SelectContent>
                                       <div
                                          className="sticky top-0 z-10 border-b border-border bg-card p-2"
                                          onPointerDown={(e) => e.stopPropagation()}
                                       >
                                          <Input
                                             ref={timezoneSearchInputRef}
                                             type="search"
                                             autoComplete="off"
                                             placeholder="Search timezones…"
                                             value={timezoneSearch}
                                             onChange={(e) => setTimezoneSearch(e.target.value)}
                                             onPointerDown={(e) => e.stopPropagation()}
                                             onKeyDown={(e) => e.stopPropagation()}
                                             onKeyUp={(e) => e.stopPropagation()}
                                             className="h-8 text-sm"
                                          />
                                       </div>
                                       {timezoneData?.length > 0 ? (
                                          filteredTimezones.length > 0 ? (
                                             <SelectGroup>
                                                <SelectLabel>Timezones</SelectLabel>
                                                {filteredTimezones.map((timezone: any) => (
                                                   <SelectItem
                                                      key={timezone.value || timezone.name}
                                                      value={timezone.value}
                                                   >
                                                      {timezone.name}
                                                   </SelectItem>
                                                ))}
                                             </SelectGroup>
                                          ) : (
                                             <div className="px-3 py-2 text-sm text-muted-foreground">
                                                No timezone found
                                             </div>
                                          )
                                       ) : (
                                          <div className="px-3 py-2 text-sm text-muted-foreground">
                                             No timezone found
                                          </div>
                                       )}
                                    </SelectContent>
                                 </Select>
                                 <ErrorMessage
                                    name="attendanceTimezone"
                                    component="span"
                                    className="text-red-600 text-sm"
                                 />
                                 {values.attendanceTimezone && (
                                    <p className="text-xs text-muted-foreground">
                                       {t("company_module.today_in_timezone").replace("{{date}}", todayLabelInTimezone)}
                                    </p>
                                 )}
                                 {isEditMode && (
                                    <p className="text-xs text-muted-foreground">
                                       {t("company_module.timezone_locked_message")}
                                    </p>
                                 )}
                              </div>
                           </div>
                           <div>
                              <label htmlFor="expiryDate" className="block text-sm font-medium">
                                 {t("company_module.expiry_date")}
                                 <span className="text-red-600">*</span>
                              </label>
                              {!values.attendanceTimezone && (
                                 <p className="text-xs text-muted-foreground mb-1">
                                    {t("company_module.select_timezone_before_expiry")}
                                 </p>
                              )}
                              <AdvanceDatePicker
                                 date={values.expiryDate || undefined}
                                 onDateChange={(date) => {
                                    setFieldValue("expiryDate", date ?? null);
                                    setFieldTouched("expiryDate", true);
                                 }}
                                 placeholder={t("date_time_picker.placeholder")}
                                 minDate={todayInCompanyTz}
                                 today={todayInCompanyTz}
                                 disabled={isExpiryPickerDisabled}
                              />

                              <ErrorMessage
                                 name="expiryDate"
                                 component="div"
                                 className="text-red-500 text-sm mt-1"
                              />
                           </div>

                        </div><DialogFooter>
                           <Button type="submit" disabled={btnLoading} className="w-full">
                              {/* {btnLoading ? <Loader /> : t("company_module.submit")}*/}
                              {btnLoading ? <Loader /> : editDeviceData ? t("common.update") : t("common.submit")}
                           </Button>
                        </DialogFooter></form>
                  </FormikProvider>
               </div>
               <div style={{ height: "65px" }} />
            </div>
         </DialogContent>
      </Dialog>
   );
};

export default CompanyModal;
