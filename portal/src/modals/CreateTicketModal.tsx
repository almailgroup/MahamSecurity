"use client";
import { Button } from "@/components/ui/button";
import type React from "react";
import { Input } from "@/components/ui/input";
import { type FC, useState } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQueryClient } from "react-query";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { toast } from "react-toastify";
import { Loader, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { createZodValidator, handleApiError } from "@/lib/validation";
import "react-time-picker/dist/TimePicker.css";
import { Textarea } from "@/components/ui/textarea";
import { CreateTicketValidationSchema } from "@/validation/validations";
import { createSupportTicket, fetchSupportTicketRoles, type CreateTicketPayload } from "@/actions/supportTicketAction";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery } from "react-query";
import IconPdf from "@/components/icons/IconPdf";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import { mapUploadedDocumentsWithThumbnails } from "@/helpers/s3ThumbnailHelper";
import FileUploader from "@/components/ui/FileUploader";

interface Props {
   open: boolean;
   close: () => void;
   t: (key: string) => string;
   requireAssignTo?: boolean;
}

interface TicketMediaPreview {
   file: File;
   name: string;
   size: number;
   type: string;
   path: string;
   thumbnail: string | null;
}

const CreateTicketModal: FC<Props> = ({ open, close, t, requireAssignTo = false }) => {
   const queryClient = useQueryClient();
   const [btnLoading, setBtnLoading] = useState(false);
   const schema = CreateTicketValidationSchema(t, requireAssignTo);

   const { data: rolesResponse } = useQuery(
      ["support-ticket-create-roles"],
      async () => {
         const response = await fetchSupportTicketRoles();
         if (response?.status === 2) {
            handleApiError(response);
            return [];
         }
         return response.data ?? [];
      },
      { enabled: open && requireAssignTo, refetchOnWindowFocus: false }
   );

   const isImage = (filename: string) =>
      [".jpeg", ".jpg", ".png", ".gif", ".webp"].some((ext) => filename?.toLowerCase().endsWith(ext));
   const isPDF = (filename: string) => [".pdf"].some((ext) => filename?.toLowerCase().endsWith(ext));

   const isVideo = (filename: string) =>
      [".mp4", ".mov", ".avi", ".mkv", ".webm"].some((ext) => filename?.toLowerCase().endsWith(ext));

   const formik = useFormik({
      enableReinitialize: true,
      initialValues: {
         subject: "",
         msgType: 1,
         message: "",
         mediaMessage: [] as TicketMediaPreview[],
         assignToRoleId: "",
      },
      validateOnBlur: false,
      validate: createZodValidator(schema),
      onSubmit: async (values) => {
         setBtnLoading(true);
         try {
            let uploadedFilePaths: string[] = [];
            // Handle file uploads if any
            if (values.mediaMessage && values.mediaMessage.length > 0) {
               const filesToUpload = values.mediaMessage
                  .map((item) => item.file)
                  .filter((file): file is File => file instanceof File);
               try {
                  const uploadedFiles = await uploadS3File(filesToUpload, "support");
                  const uploadedList = Array.isArray(uploadedFiles)
                     ? uploadedFiles
                     : uploadedFiles
                       ? [{ path: String(uploadedFiles) }]
                       : [];
                  uploadedFilePaths = uploadedList.map((item) => item.path).filter(Boolean);
                  // Generate S3 thumbnails for images (best-effort; API still stores path strings)
                  try {
                     await mapUploadedDocumentsWithThumbnails(filesToUpload, uploadedList);
                  } catch (thumbError) {
                     console.warn("Ticket thumbnail generation failed:", thumbError);
                  }
               } catch (uploadError: any) {
                  toast.error(uploadError.message || t("common.failed_to_upload"));
                  setBtnLoading(false);
                  return;
               }
            }

            let msgType = 1; // Default to text
            if (uploadedFilePaths.length > 0) {
               // Check the first file to determine the message type
               const firstFile = uploadedFilePaths[0];
               if (firstFile) {
                  if (isImage(firstFile)) {
                     msgType = 2;
                  } else if (isVideo(firstFile)) {
                     msgType = 3;
                  } else if (isPDF(firstFile)) {
                     msgType = 4;
                  }
               }
            }

            // Create the final payload
            const payload: CreateTicketPayload = {
               subject: values.subject,
               msgType: msgType,
               message: values.message,
               mediaMessage: uploadedFilePaths,
               ...(requireAssignTo && values.assignToRoleId
                  ? { assignToRoleId: values.assignToRoleId }
                  : {}),
            };

            await createTicketApi(payload);
         } catch (error) {
            toast.error(t("ticket.create_error"));
            setBtnLoading(false);
         }
      },
   });

   const { mutateAsync: createTicketApi } = useMutation(
      async (data: CreateTicketPayload) => {
         const result = await createSupportTicket(data);
         return result;
      },
      {
         onSuccess: (data) => {
            const errorStatus = data?.status;
            if (errorStatus === 2) {
               handleApiError(data?.error, formik.setFieldError);
            } else {
               const message = data?.message;
               toast.success(message);
               handleClose();
               queryClient.invalidateQueries(["admin-ticket-list"]);
               queryClient.invalidateQueries(["company-site-ticket-list"]);
               queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
               queryClient.invalidateQueries(["todayAttendanceSummary"]);
            }
            setBtnLoading(false);
         },
         onError: (error) => {
            toast.error(t("ticket.create_failed"));
            setBtnLoading(false);
         },
      }
   );

   const handleClose = () => {
      close();
      formik.resetForm();
      setBtnLoading(false);
   };

   const handleFileChange = async (files: File[]) => {
      if (files.length === 0) return;
      const selectedFiles = formik.values.mediaMessage || [];
      const allowedTypes = ["application/pdf", "image/jpeg", "image/jpg", "image/png", "image/webp"];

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

      const uploadedDocs: TicketMediaPreview[] = files.map((file: File) => {
         const previewPath = URL.createObjectURL(file);
         return {
            file,
            name: file.name,
            size: file.size,
            type: file.type,
            path: previewPath,
            thumbnail: isImage(file.name) ? previewPath : null,
         };
      });

      formik.setFieldValue("mediaMessage", [...selectedFiles, ...uploadedDocs]);
   };

   const handleRemoveImage = (index: number) => {
      const updatedImages = [...formik.values.mediaMessage];
      const [removed] = updatedImages.splice(index, 1);
      if (removed?.path?.startsWith("blob:")) {
         URL.revokeObjectURL(removed.path);
      }
      formik.setFieldValue("mediaMessage", updatedImages);
   };

   const { handleSubmit, resetForm, getFieldProps, setFieldError, values } = formik;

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


            
               <DialogContent>
                  <DialogHeader><DialogTitle>
                        {t("ticket.ticket_create")}
                     </DialogTitle></DialogHeader>
                  <div className="dialog-body">
                     <FormikProvider value={formik}>
                        <form onSubmit={handleSubmit} className="flex flex-col"><div className="px-6 pt-5 pb-4 space-y-4">
                              <div>
                                 <label htmlFor="subject" className="block text-sm font-medium mb-2">
                                    {t("ticket.subject")}
                                    <span className="text-red-600">*</span>
                                 </label>
                                 <Input
                                    id="subject"
                                    type="text"
                                    placeholder={t("ticket.enter_subject")}
                                    // labelText={t("ticket.subject")}
                                    {...getFieldProps("subject")}
                                    onKeyDown={(e) => {
                                       const allowedRegex = /^[a-zA-Z0-9 ]$/;
                                       if (
                                          // allow control keys
                                          e.key.length === 1 &&
                                          !allowedRegex.test(e.key)
                                       ) {
                                          e.preventDefault();
                                       }
                                    }}
                                 />
                                 <ErrorMessage name="subject" component="span" className="pt-1 text-red-600 text-sm" />
                              </div>
                              <div>
                                 <label htmlFor="message" className="block text-sm font-medium mb-2">
                                    {t("ticket.write_msg")}
                                    <span className="text-red-600">*</span>
                                 </label>
                                 <Textarea
                                    id="message"
                                    placeholder={t("ticket.enter_msg")}
                                    rows={4}
                                    {...getFieldProps("message")}
                                    className="resize-none"
                                 />
                                 <ErrorMessage name="message" component="span" className="pt-1 text-red-600 text-sm" />
                              </div>
                              {requireAssignTo && (
                                 <div>
                                    <label htmlFor="assignToRoleId" className="block text-sm font-medium mb-2">
                                       {t("ticket.assign_to")}
                                       <span className="text-red-600">*</span>
                                    </label>
                                    {(rolesResponse ?? []).length > 0 ? (
                                       <Select
                                          value={values.assignToRoleId}
                                          onValueChange={(value) => formik.setFieldValue("assignToRoleId", value)}
                                       >
                                          <SelectTrigger id="assignToRoleId">
                                             <SelectValue placeholder={t("ticket.select_role")} />
                                          </SelectTrigger>
                                          <SelectContent>
                                             <SelectGroup>
                                                {(rolesResponse ?? []).map((role: { _id: string; roleName: string }) => (
                                                   <SelectItem key={role._id} value={role._id}>
                                                      {role.roleName}
                                                   </SelectItem>
                                                ))}
                                             </SelectGroup>
                                          </SelectContent>
                                       </Select>
                                    ) : (
                                       <div className="p-3 border border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400 rounded-md text-xs">
                                          {t("ticket.no_support_roles_available")}
                                       </div>
                                    )}
                                    <ErrorMessage name="assignToRoleId" component="span" className="pt-1 text-red-600 text-sm" />
                                 </div>
                              )}
                              <div className="mt-4">
                                 <label className="block text-sm font-medium mb-2">{t("leave.upload_file")}</label>
                                 {/* <input type="file" accept="image/*,.pdf" multiple onChange={handleFileChange} /> */}

                                 <FileUploader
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
                                    selectedFiles={values.mediaMessage
                                       .filter((file) => file?.file instanceof File)
                                       .map((doc) => doc.file)}
                                    selectFileText={t("common.select_image")}
                                    selectedFilesText={t("common.image_selected")}
                                    fileTypeText={t("common.support_img_pdf_file_types")}
                                 />

                                 <div className="flex flex-wrap mt-3 gap-2">
                                    {formik.values.mediaMessage.map((file, index) => (
                                       <div
                                          key={index}
                                          className="relative w-24 h-24 overflow-hidden border rounded-lg bg-gray-50 dark:bg-gray-800"
                                       >
                                          {isImage(file.name) ? (
                                             // eslint-disable-next-line @next/next/no-img-element
                                             <img
                                                src={file.thumbnail || file.path || ""}
                                                alt={`preview-${index}`}
                                                className="object-cover w-full h-full rounded-lg"
                                             />
                                          ) : (
                                             <div className="flex flex-col items-center justify-center h-full p-2">
                                                <IconPdf className="w-100" />
                                             </div>
                                          )}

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
                              </div>

                           </div><DialogFooter>
                              <Button
                                 type="submit"
                                 disabled={btnLoading || (requireAssignTo && (rolesResponse ?? []).length === 0)}
                                 className="w-full"
                              >
                                 {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("site.submit")}
                              </Button>
                           </DialogFooter></form>
                     </FormikProvider>
                  </div>
               </DialogContent>
            </Dialog>
      </>
   );
};

export default CreateTicketModal;
