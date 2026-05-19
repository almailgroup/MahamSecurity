"use client";

import { Button } from "@/components/ui/button";
import type React from "react";
import { Input } from "@/components/ui/input";
import { type FC, useState, useMemo, useEffect, useRef } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useQuery, useQueryClient } from "react-query";
import { X } from "lucide-react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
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
import { createZodValidator } from "@/lib/validation";
import "react-time-picker/dist/TimePicker.css";
import { taskAddValidationSchema } from "@/validation/validations";
import "react-quill/dist/quill.snow.css";
import { getGuardList } from "@/actions/authAction";
import { AdvanceDatePicker } from "@/components/ui/AdvanceDatePicker";
import Image from "next/image";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone, getTimezoneCurrentDate } from "@/helpers/timezoneHelper";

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
   task?: any;
}

interface Props {
   open: boolean;
   close: () => void;
   editData: TaskData | null;
   t: (key: string) => string;
   viewMode?: boolean;
}

const TaskDetailsModal: FC<Props> = ({ open, close, editData, t, viewMode = false }) => {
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

   const schemaAdd = taskAddValidationSchema(t, companyTimezone);
   const schema = schemaAdd;

   const isViewMode = viewMode;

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

   console.log("Edit Edit", editData);

   const formik = useFormik({
      enableReinitialize: true,
      initialValues: {
         taskId: editData?._id ?? "",
         guardId: editData?.guard?._id ?? "",
         startDate: editData?.startDate ? formatDateInTimezone(editData.startDate, companyTimezone, "YYYY-MM-DD") : "",
         note: editData?.note ?? "",
         endDate: editData?.endDate ? formatDateInTimezone(editData.endDate, companyTimezone, "YYYY-MM-DD") : "",
         type: editData?.type ? editData.type.toString() : "2",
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
      if (editData?.scheduledTaskDocuments && editData.scheduledTaskDocuments.length > 0) {
         const formattedImages = editData.scheduledTaskDocuments.map((doc: any) => {
            const imagePath = `${BASE_URL}/${doc.fileUrl}`;
            console.log("imagePath", imagePath);
            return {
               path: imagePath,
               name: doc.name,
               _id: doc._id,
            };
         });
         formik.setFieldValue("scheduledTaskDocuments", formattedImages);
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

   const getModalTitle = () => {
      return t("task.view_task_detail");
   };

   const getButtonText = () => {
      if (isViewMode) return t("task.close");
      return t("site.submit");
   };

   return (
      <>
         <Dialog open={open} as="div" className="relative z-20 focus:outline-none" onClose={() => {}}>
            <DialogBackdrop className="fixed inset-0 bg-black/60" />
            <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
               <div className="fixed inset-0 flex justify-center items-start mt-10">
                  <DialogPanel
                     transition
                     className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-xl shadow-lg dark:shadow-secondary/30 bg-white dark:bg-[#050505] backdrop-blur-2xl duration-300 ease-out data-[closed]:transform-[scale(95%)] data-[closed]:opacity-0"
                  >
                     <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                        <DialogTitle
                           as="h3"
                           className="text-lg font-semibold leading-none tracking-tight flex items-center gap-2"
                        >
                           {getModalTitle()}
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
                           {isViewMode ? (
                              <div className="space-y-4 px-6 py-4">
                                 {/* Guard and Type */}
                                 <div className="grid grid-cols-2 gap-4">
                                    <div>
                                       <label className="block text-sm font-medium mb-1 text-gray-900 dark:text-gray-100">
                                          {t("task.guard")}
                                       </label>
                                       <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-md border border-gray-200 dark:border-gray-600 text-sm text-gray-900 dark:text-gray-100">
                                          {guardData?.find((guard: any) => guard._id === values.guardId)?.name ||
                                             t("general_module.not_assigned")}
                                       </div>
                                    </div>
                                    <div>
                                       <label className="block text-sm font-medium mb-1 text-gray-900 dark:text-gray-100">
                                          {t("task.type")}
                                       </label>
                                       <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-md border border-gray-200 dark:border-gray-600 text-sm text-gray-900 dark:text-gray-100">
                                          {values.type === "1" ? t("task.daily") : t("task.weekly")}
                                       </div>
                                    </div>
                                 </div>
                                 {/* Start Date and End Date */}
                                 <div className="grid grid-cols-2 gap-4">
                                    <div>
                                       <label className="block text-sm font-medium mb-1 text-gray-900 dark:text-gray-100">
                                          {t("task.startDate")}
                                       </label>
                                       <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-md border border-gray-200 dark:border-gray-600 text-sm text-gray-900 dark:text-gray-100">
                                          {values.startDate || "-"}
                                       </div>
                                    </div>
                                    <div>
                                       <label className="block text-sm font-medium mb-1 text-gray-900 dark:text-gray-100">
                                          {t("task.endDate")}
                                       </label>
                                       <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-md border border-gray-200 dark:border-gray-600 text-sm text-gray-900 dark:text-gray-100">
                                          {values.endDate || "-"}
                                       </div>
                                    </div>
                                 </div>
                                 {/* note */}
                                 {editData?.note && (
                                    <div>
                                       <label className="block text-sm font-medium mb-1">{t("task.notes")}</label>
                                       {isViewMode ? (
                                          <div className="p-2 bg-gray-50 dark:bg-gray-800 dark:text-gray-100 rounded-md border border-gray-300 dark:border-gray-600 text-sm min-h-[40px]">
                                             {values.note || "-"}
                                          </div>
                                       ) : (
                                          <>
                                             <Input id="note" type="text" {...getFieldProps("note")} />
                                             <ErrorMessage
                                                name="title"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                             />
                                          </>
                                       )}
                                    </div>
                                 )}
                                 {/* Images */}
                                 {formik.values.scheduledTaskDocuments &&
                                    formik.values.scheduledTaskDocuments.length > 0 && (
                                       <div>
                                          <label className="block text-sm font-medium mb-1">{t("task.images")}</label>
                                          <div className="flex flex-wrap mt-2 gap-2">
                                             {formik.values.scheduledTaskDocuments.map((file: any, idx: any) => (
                                                <div
                                                   key={idx}
                                                   className="relative w-24 h-24 border rounded overflow-hidden cursor-pointer hover:opacity-80 transition-opacity"
                                                   onClick={() => handleClickImage(file.path || "/placeholder.svg")}
                                                >
                                                   <Image
                                                      src={file.path || "/placeholder.svg"}
                                                      alt={`preview-${idx}`}
                                                      className="object-cover"
                                                      fill
                                                   />
                                                </div>
                                             ))}
                                          </div>
                                       </div>
                                    )}
                              </div>
                           ) : (
                              <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
                                 {/* Guard and Type */}
                                 <div className="grid grid-cols-2 gap-4">
                                    <div>
                                       <label className="block text-sm font-medium mb-1">{t("task.guard")}</label>
                                       {isViewMode ? (
                                          <div className="p-2 bg-gray-50 rounded-md border text-sm">
                                             {guardData?.find((guard: any) => guard._id === values.guardId)?.name ||
                                                t("general_module.not_assigned")}
                                          </div>
                                       ) : (
                                          <>
                                             <Select
                                                value={getFieldProps("guardId").value}
                                                onValueChange={(value) => setFieldValue("guardId", value)}
                                                disabled={isFieldDisabled("guardId")}
                                             >
                                                <SelectTrigger className="input-class h-10 text-sm">
                                                   <SelectValue placeholder={t("task.select_guard")} />
                                                </SelectTrigger>
                                                <SelectContent>
                                                   {guardData && guardData.length > 0 ? (
                                                      guardData.map((guard: any) => (
                                                         <SelectItem
                                                            key={guard._id}
                                                            value={guard._id}
                                                            className="text-sm"
                                                         >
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
                                             <ErrorMessage
                                                name="guardId"
                                                component="p"
                                                className="text-red-600 text-sm mt-1"
                                             />
                                          </>
                                       )}
                                    </div>
                                    <div>
                                       <label className="block text-sm font-medium mb-1">{t("task.type")}</label>
                                       {isViewMode ? (
                                          <div className="p-2 bg-gray-50 rounded-md border text-sm">
                                             {values.type === "1" ? t("task.daily") : t("task.weekly")}
                                          </div>
                                       ) : (
                                          <>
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
                                                      <SelectItem value="1">{t("task.daily")}</SelectItem>
                                                      <SelectItem value="2">{t("task.weekly")}</SelectItem>
                                                   </SelectGroup>
                                                </SelectContent>
                                             </Select>
                                             <ErrorMessage
                                                name="type"
                                                component="span"
                                                className="text-red-600 text-sm mt-1"
                                             />
                                          </>
                                       )}
                                    </div>
                                 </div>
                                 {/* Start Date and End Date */}
                                 <div className="grid grid-cols-2 gap-4">
                                    <div>
                                       <label className="block text-sm font-medium mb-1">{t("task.startDate")}</label>
                                       {isViewMode ? (
                                          <div className="p-2 bg-gray-50 rounded-md border text-sm">
                                             {values.startDate || "-"}
                                          </div>
                                       ) : (
                                          <>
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
                                          </>
                                       )}
                                    </div>
                                    <div>
                                       <label className="block text-sm font-medium mb-1">{t("task.endDate")}</label>
                                       {isViewMode ? (
                                          <div className="p-2 bg-gray-50 rounded-md border text-sm">
                                             {values.endDate || "-"}
                                          </div>
                                       ) : (
                                          <>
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
                                          </>
                                       )}
                                    </div>
                                 </div>
                                 {/* note */}
                                 {editData?.note && (
                                    <div>
                                       <label className="block text-sm font-medium mb-1">{t("task.notes")}</label>
                                       {isViewMode ? (
                                          <div className="p-2 bg-gray-50 rounded-md border text-sm min-h-[40px]">
                                             {values.note || "-"}
                                          </div>
                                       ) : (
                                          <>
                                             <Input id="note" type="text" {...getFieldProps("note")} />
                                             <ErrorMessage
                                                name="title"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                             />
                                          </>
                                       )}
                                    </div>
                                 )}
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
                                    <div className="flex flex-wrap mt-2 gap-2">
                                       {(formik.values.scheduledTaskDocuments || []).map((file: any, idx: any) => (
                                          <div
                                             key={idx}
                                             className="relative w-24 h-24 border rounded overflow-hidden cursor-pointer hover:opacity-80 transition-opacity"
                                             onClick={() => handleClickImage(file.path || "/placeholder.svg")}
                                          >
                                             <Image
                                                src={file.path || "/placeholder.svg"}
                                                alt={`preview-${idx}`}
                                                className="object-cover"
                                                fill
                                             />
                                             {!isViewMode && (
                                                <button
                                                   type="button"
                                                   className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 z-10"
                                                   onClick={(e) => {
                                                      e.stopPropagation(); // Prevent triggering the image click
                                                      handleRemoveImage(idx);
                                                   }}
                                                >
                                                   <X className="h-3 w-3" />
                                                </button>
                                             )}
                                          </div>
                                       ))}
                                    </div>
                                 </div>
                              </form>
                           )}
                        </FormikProvider>
                     </div>
                  </DialogPanel>
               </div>
            </div>
         </Dialog>

         {/* Image Preview Modal */}
         <Dialog
            open={imagePreviewModal}
            as="div"
            className="relative z-50 focus:outline-none"
            onClose={() => {}}
         >
            <DialogBackdrop className="fixed inset-0 bg-black/80" />
            <div className="fixed inset-0 z-10 flex items-center justify-center p-4">
               <DialogPanel
                  transition
                  className="relative w-auto max-w-md rounded-lg bg-white dark:bg-gray-900 shadow-xl duration-300 ease-out data-[closed]:scale-95 data-[closed]:opacity-0"
               >
                  <div className="relative p-4">
                     <Button
                        onClick={handleImageModalClose}
                        variant="outline"
                        size="icon-md"
                        className="absolute top-2 right-2 z-10 bg-white/90 hover:bg-white dark:bg-gray-800/90 dark:hover:bg-gray-800"
                     >
                        <X className="h-4 w-4" />
                     </Button>
                     <div className="w-full max-h-[70vh] flex items-center justify-center overflow-auto rounded-md">
                        <Image
                           src={imagePreviewLink || "/placeholder.svg"}
                           alt="Preview"
                           width={400}
                           height={300}
                           className="object-contain max-w-full max-h-[60vh]"
                        />
                     </div>
                  </div>
               </DialogPanel>
            </div>
         </Dialog>
      </>
   );
};

export default TaskDetailsModal;
