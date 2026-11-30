"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FC, useState, useEffect } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQueryClient } from "react-query";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { toast } from "react-toastify";
import { Loader, Play, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { createZodValidator, handleApiError } from "@/lib/validation";
import "react-time-picker/dist/TimePicker.css";
import { Textarea } from "@/components/ui/textarea";
import { ComplainValidationSchema } from "@/validation/validations";
import { addComplain, editComplain, fetchComplainTargetRoles } from "@/actions/complainAction";
import type { AddComplainPayload, ComplainPayload, ComplainRoleOption, EditComplainPayload } from "@/actions/complainTypes";
import { ComplainPriority, ComplainStatus } from "@/actions/complainTypes";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import { mapUploadedDocumentsWithThumbnails } from "@/helpers/s3ThumbnailHelper";
import FileUploader from "@/components/ui/FileUploader";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import VideoPreviewModal from "@/components/common/VideoPreviewModal";
import { useQuery } from "react-query";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

interface Props {
   open: boolean;
   close: () => void;
   editData: ComplainPayload | null;
   t: (key: string) => string;
}

/** Resolved complaints cannot be updated (site list edit flow). */
const RESOLVED_STATUS = ComplainStatus.RESOLVED;

const ComplainModal: FC<Props> = ({ open, close, editData, t }) => {
   const queryClient = useQueryClient();
   const useStore = useAuthStore();
   const { adminData } = useStore();
   const [btnLoading, setBtnLoading] = useState(false);
   const isResolvedEdit = Boolean(editData && Number(editData.status) === RESOLVED_STATUS);
   const [uploadingFiles, setUploadingFiles] = useState(false);
   const schema = ComplainValidationSchema(t);
   const isCreateMode = !editData;
   // Site Management does not select company role at create; Guard / Site Supervisor do.
   const requireAssignTo =
      adminData?.userType === UserType.GUARD ||
      adminData?.userType === UserType.SITE_SUPERVISOR;

   const { data: rolesResponse } = useQuery(
      ["complain-roles-create"],
      async () => {
         const response = await fetchComplainTargetRoles();
         if (response?.status === 2) {
            handleApiError(response);
            return [];
         }
         return response.data ?? [];
      },
      { enabled: open && requireAssignTo, refetchOnWindowFocus: false }
   );
   const roles = (rolesResponse ?? []) as ComplainRoleOption[];
   const [imagePreviewModal, setImagePreviewModal] = useState(false);
   const [imagePreviewLink, setImagePreviewLink] = useState<string>("");
   const [videoPreviewModal, setVideoPreviewModal] = useState(false);
   const [videoPreviewLink, setVideoPreviewLink] = useState<string>("");

   const isImage = (filename: string) =>
      [".jpeg", ".jpg", ".png", ".webp"].some((ext) => filename?.toLowerCase().endsWith(ext));
   const isVideo = (filename: string) =>
      [".mp4", ".mov", ".avi", ".mkv", ".webm"].some((ext) => filename?.toLowerCase().endsWith(ext));

   // Function to generate video thumbnail
   const generateVideoThumbnail = (file: File): Promise<string> => {
      return new Promise((resolve, reject) => {
         const video = document.createElement("video");
         const canvas = document.createElement("canvas");
         const ctx = canvas.getContext("2d");

         video.crossOrigin = "anonymous";
         video.currentTime = 1; // Capture frame at 1 second

         video.onloadedmetadata = () => {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
         };

         video.onseeked = () => {
            if (ctx) {
               ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
               const thumbnailDataUrl = canvas.toDataURL("image/jpeg", 0.8);
               resolve(thumbnailDataUrl);
            }
         };

         video.onerror = () => {
            reject(new Error("Failed to generate video thumbnail"));
         };

         video.src = URL.createObjectURL(file);
      });
   };

   const { mutateAsync: addComplainApi } = useMutation(
      async (data: AddComplainPayload) => {
         return await addComplain(data);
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
               queryClient.invalidateQueries(["complain-list"]);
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

   const { mutateAsync: editComplainApi } = useMutation(
      async (data: EditComplainPayload) => {
         return await editComplain(data);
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
               queryClient.invalidateQueries(["complain-list"]);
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
         complainId: editData?._id ?? "",
         subject: editData?.subject ?? "",
         description: editData?.description ?? "",
         assignToRoleId: editData?.assignToRoleId?.toString() ?? "",
         priority: editData?.priority ?? ComplainPriority.MEDIUM,
         complainDocument: editData?.documents || [],
         removecomplainDocument: [],
      },
      validateOnBlur: false,
      validate: createZodValidator(schema),
      onSubmit: async (values) => {
         if (editData && Number(editData.status) === RESOLVED_STATUS) {
            return;
         }
         setBtnLoading(true);
         try {
            let uploadedFileObjects: any = [];

            // Filter new files - strictly ensure file is a File instance
            const newFiles = values.complainDocument.filter((item: any) => item.file && item.file instanceof File);

            // Filter existing files (those without File instance but with _id)
            const existingFiles = values.complainDocument.filter(
               (item: any) => (!item.file || !(item.file instanceof File)) && item._id
            );

            const filesToUpload = newFiles.map((item: any) => item.file);

            if (filesToUpload.length > 0) {
               try {
                  const uploadedFiles = await uploadS3File(filesToUpload, "document");
                  const uploadedList = Array.isArray(uploadedFiles)
                     ? uploadedFiles
                     : uploadedFiles
                       ? [{ path: uploadedFiles }]
                       : [];
                  const uploadedFileData = await mapUploadedDocumentsWithThumbnails(
                     filesToUpload,
                     uploadedList
                  );
                  uploadedFileObjects = [...uploadedFileObjects, ...uploadedFileData];
               } catch (uploadError: any) {
                  toast.error(uploadError.message || t("common.failed_to_upload"));
                  setBtnLoading(false);
                  return;
               }
            }

            // Format existing files for the payload - preserve original structure
            const formattedExistingFiles = existingFiles.map((file: any) => {
               const rawPath = String(file.path || file.fileUrl || "");
               const rawThumb = file.thumbnail ? String(file.thumbnail) : "";
               return {
                  name: file.name,
                  size: file.size,
                  type: file.type,
                  path: rawPath.startsWith("http")
                     ? rawPath.replace(`${BASE_URL}/`, "")
                     : rawPath,
                  thumbnail: rawThumb.startsWith("http")
                     ? rawThumb.replace(`${BASE_URL}/`, "")
                     : rawThumb || "",
                  _id: file._id,
               };
            });

            const payload: any = {
               ...values,
               // Combine existing files with newly uploaded files
               complainDocument: [...formattedExistingFiles, ...uploadedFileObjects],
            };

            if (requireAssignTo && !values.assignToRoleId) {
               setFieldError(
                  "assignToRoleId",
                  t("complain.assign_role_required") !== "complain.assign_role_required"
                     ? t("complain.assign_role_required")
                     : t("complain.target_role_required")
               );
               setBtnLoading(false);
               return;
            }

            if (!requireAssignTo) {
               delete payload.assignToRoleId;
            }

            if (editData) {
               await editComplainApi(payload as EditComplainPayload);
            } else {
               await addComplainApi(payload as AddComplainPayload);
            }
         } catch (error) {
            setBtnLoading(false);
         }
      },
   });

   useEffect(() => {
      if (editData?.documents && editData?.documents.length > 0) {
         const formattedImages = editData?.documents.map((doc: any) => {
            const imagePath = `${BASE_URL}/${doc.fileUrl}`;
            const videoPath = `${BASE_URL}/${doc.thumbnail}`;
            return {
               path: imagePath,
               name: doc.name,
               _id: doc._id,
               thumbnail: videoPath || null,
            };
         });

         formik.setFieldValue("complainDocument", formattedImages);
      }
   }, [editData]);

   const handleFileChange = async (files: File[]) => {
      if (files.length === 0) return;
      const selectedFiles = formik.values.complainDocument || [];
      const allowedMimeTypes = new Set([
         "image/jpeg",
         "image/jpg",
         "image/png",
         "image/webp",
         "video/mp4",
         "video/quicktime",
         "video/x-msvideo",
         "video/avi",
         "video/x-matroska",
         "video/mkv",
         "video/webm",
      ]);
      const allowedExtensions = [".png", ".jpg", ".jpeg", ".webp", ".mp4", ".mov", ".avi", ".mkv", ".webm"];
      const isAllowedFile = (file: File) => {
         const ext = `.${file.name.split(".").pop()?.toLowerCase() || ""}`;
         return allowedMimeTypes.has(file.type) || allowedExtensions.includes(ext);
      };
      // File validation logic
      if (files.length + selectedFiles.length > 5) {
         toast.error(t("leave.max_file_limit"));
         return;
      }

      const hasInvalidType = files.some((file) => !isAllowedFile(file));
      if (hasInvalidType) {
         toast.error(t("complain.invalid_file_type"));
         return;
      }

      const maxImageSize = 5 * 1024 * 1024; // 5 MB
      const maxVideoSize = 30 * 1024 * 1024; // 30 MB

      const oversizedImage = files.find((file) => file.type.startsWith("image/") && file.size > maxImageSize);
      if (oversizedImage) {
         toast.error(t("common.image_too_large")); // "Each image must be under 5 MB."
         return;
      }
      const oversizedVideo = files.find((file) => file.type.startsWith("video/") && file.size > maxVideoSize);
      if (oversizedVideo) {
         toast.error(t("common.video_too_large")); // "Each video must be under 30 MB."
         return;
      }

      // Show loading state for video processing
      setUploadingFiles(true);

      try {
         const processedFiles = await Promise.all(
            files.map(async (file: File) => {
               let thumbnail = null;

               // Generate thumbnail for video files
               if (isVideo(file.name)) {
                  try {
                     thumbnail = await generateVideoThumbnail(file);
                  } catch (error) {
                     console.error("Failed to generate video thumbnail:", error);
                     // Continue without thumbnail if generation fails
                  }
               }

               // Local image preview uses blob path; video uses generated frame thumbnail.
               const previewPath = URL.createObjectURL(file);
               return {
                  file,
                  name: file.name,
                  size: file.size,
                  type: file.type,
                  path: previewPath,
                  thumbnail: thumbnail || (isImage(file.name) ? previewPath : null),
                  isProcessing: false,
               };
            })
         );

         formik.setFieldValue("complainDocument", [...(formik.values.complainDocument || []), ...processedFiles]);
      } catch (error) {
         console.error("Error processing files:", error);
         toast.error(t("common.failed_to_process_files"));
      } finally {
         setUploadingFiles(false);
      }

      // Clear the input value to allow re-selecting the same file
      // e.target.value = '';
   };

   const handleRemoveImage = (removeIndex: number) => {
      const removedItem: any = formik.values.complainDocument[removeIndex];

      if (removedItem && removedItem._id) {
         // Append the _id of removed image to removeDocument array
         const updatedRemoveDocs = [...(formik.values.removecomplainDocument || []), removedItem._id];
         formik.setFieldValue("removecomplainDocument", updatedRemoveDocs);
      }

      // Remove from complainDocument array
      const updatedDocs = formik.values.complainDocument.filter((_: any, i: number) => i !== removeIndex);

      formik.setFieldValue("complainDocument", updatedDocs);
   };

   const handleClose = () => {
      close();
      resetForm();
      setBtnLoading(false);
      setUploadingFiles(false);
   };

   const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values } = formik;

   const handleClickImage = (imagePath: string) => {
      setImagePreviewLink(imagePath);
      setImagePreviewModal(true);
   };

   const handleImageModalClose = () => {
      setImagePreviewLink("");
      setImagePreviewModal(false);
   };

   const handleClickVideo = (videoPath: any) => {
      setVideoPreviewLink(videoPath);
      setVideoPreviewModal(true);
   };

   const handleVideoModalClose = () => {
      setVideoPreviewLink("");
      setVideoPreviewModal(false);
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


            
               <DialogContent>
                  <DialogHeader><DialogTitle>
                        {editData ? t("complain.edit_complain") : t("complain.add_complain")}
                     </DialogTitle></DialogHeader>
                  <div className="dialog-body">
                     <FormikProvider value={formik}>
                        <form onSubmit={handleSubmit} className="flex flex-col">
                           <div className="px-6 pt-5 pb-4 space-y-4">
                              <div>
                                 <label htmlFor="subject" className="block text-sm font-medium mb-2">
                                    {t("ticket.subject")}
                                    <span className="text-red-600">*</span>
                                 </label>
                                 <Input
                                    id="subject"
                                    type="text"
                                    placeholder={t("ticket.enter_subject")}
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
                                 <label htmlFor="description" className="block text-sm font-medium mb-2">
                                    {t("shifting.description")}
                                    <span className="text-red-600">*</span>
                                 </label>
                                 <Textarea
                                    id="description"
                                    placeholder={t("shifting.enter_description")}
                                    rows={4}
                                    {...getFieldProps("description")}
                                    className="w-full p-2 border border-border rounded-md"
                                 />
                                 <ErrorMessage
                                    name="description"
                                    component="span"
                                    className="pt-1 text-red-600 text-sm"
                                 />
                              </div>
                              {requireAssignTo && (
                              <div>
                                 <label htmlFor="assignToRoleId" className="block text-sm font-medium mb-2">
                                    {t("ticket.assign_to")}
                                    <span className="text-red-600">*</span>
                                 </label>
                                 {roles.length > 0 ? (
                                    <Select
                                       value={values.assignToRoleId}
                                       onValueChange={(value) => setFieldValue("assignToRoleId", value)}
                                    >
                                       <SelectTrigger id="assignToRoleId">
                                          <SelectValue placeholder={t("ticket.select_role")} />
                                       </SelectTrigger>
                                       <SelectContent>
                                          <SelectGroup>
                                             {roles.map((role) => (
                                                <SelectItem key={role._id} value={role._id}>
                                                   {role.roleName}
                                                </SelectItem>
                                             ))}
                                          </SelectGroup>
                                       </SelectContent>
                                    </Select>
                                 ) : (
                                    <div className="p-3 border border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400 rounded-md text-xs">
                                       {t("complain.no_roles_found")}
                                    </div>
                                 )}
                                 <ErrorMessage name="assignToRoleId" component="span" className="pt-1 text-red-600 text-sm" />
                              </div>
                              )}
                              <div>
                                 <label htmlFor="priority" className="block text-sm font-medium mb-2">
                                    {t("complain.priority") || "Priority"}
                                    <span className="text-red-600">*</span>
                                 </label>
                                 <Select
                                    value={String(values.priority ?? ComplainPriority.MEDIUM)}
                                    onValueChange={(value) => setFieldValue("priority", Number(value))}
                                 >
                                    <SelectTrigger id="priority">
                                       <SelectValue placeholder={t("complain.priority") || "Priority"} />
                                    </SelectTrigger>
                                    <SelectContent>
                                       <SelectGroup>
                                          <SelectItem value={String(ComplainPriority.LOW)}>
                                             {t("complain.priority_low") || t("task.low") || "Low"}
                                          </SelectItem>
                                          <SelectItem value={String(ComplainPriority.MEDIUM)}>
                                             {t("complain.priority_medium") || t("task.medium") || "Medium"}
                                          </SelectItem>
                                          <SelectItem value={String(ComplainPriority.HIGH)}>
                                             {t("complain.priority_high") || t("task.high") || "High"}
                                          </SelectItem>
                                          <SelectItem value={String(ComplainPriority.URGENT)}>
                                             {t("complain.priority_urgent") || t("task.urgent") || "Urgent"}
                                          </SelectItem>
                                       </SelectGroup>
                                    </SelectContent>
                                 </Select>
                                 <ErrorMessage name="priority" component="span" className="pt-1 text-red-600 text-sm" />
                              </div>
                              {/* File Upload */}
                              <div className="mt-4">
                                 <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">
                                    {t("leave.upload_file")}
                                 </label>

                                 <FileUploader
                                    onChange={handleFileChange}
                                    multiple
                                    maxFiles={5}
                                    accept={{
                                       "image/png": [".png"],
                                       "image/jpeg": [".jpg", ".jpeg"],
                                       "image/webp": [".webp"],
                                       "video/mp4": [".mp4"],
                                       "video/quicktime": [".mov"],
                                       "video/x-msvideo": [".avi"],
                                       "video/avi": [".avi"],
                                       "video/x-matroska": [".mkv"],
                                       "video/webm": [".webm"],
                                    }}
                                    disabled={uploadingFiles}
                                    className="my-custom-class"
                                    selectedFiles={values.complainDocument
                                       .filter((file: any) => file?.file instanceof File)
                                       .map((doc: any) => doc.file)} // Extract the File objects
                                    selectFileText={t("common.select_image")}
                                    selectedFilesText={t("common.image_selected")}
                                    fileTypeText={t("common.support_img_video_file_types")}
                                 />

                                 {/* Show loading message when processing files */}
                                 {uploadingFiles && (
                                    <div className="flex items-center gap-2 mt-2 text-sm text-blue-600 dark:text-blue-400">
                                       <Loader className="w-4 h-4 animate-spin" />
                                       <span>Processing video files...</span>
                                    </div>
                                 )}

                                 <div className="flex flex-wrap gap-2 mt-3">
                                    {formik.values.complainDocument.map((file: any, index: number) => (
                                       <div
                                          key={index}
                                          className="relative w-24 h-24 border rounded-lg bg-gray-50 dark:bg-gray-800 overflow-hidden"
                                       >
                                          {/* Image Preview */}
                                          {isImage(file.name) ? (
                                             // eslint-disable-next-line @next/next/no-img-element
                                             <img
                                                src={file.thumbnail || file.path || ""}
                                                alt={`preview-${index}`}
                                                className="object-cover w-full h-full cursor-pointer"
                                                onClick={() => handleClickImage(file.path)}
                                             />
                                          ) : isVideo(file.name) ? (
                                             <div className="relative w-full h-full">
                                                {file.thumbnail ? (
                                                   // eslint-disable-next-line @next/next/no-img-element
                                                   <img
                                                      src={file.thumbnail}
                                                      alt={`video-thumbnail-${index}`}
                                                      className="object-cover w-full h-full"
                                                   />
                                                ) : (
                                                   <div className="flex items-center justify-center w-full h-full bg-gray-200 dark:bg-gray-700">
                                                      <Play className="w-8 h-8 text-gray-500" />
                                                   </div>
                                                )}

                                                {/* Centered Video Play Icon Overlay */}
                                                <div
                                                   className="absolute inset-0 flex items-center justify-center"
                                                   onClick={() => handleClickVideo(file?.path)}
                                                >
                                                   <div className="bg-black bg-opacity-60 rounded-full p-2 hover:bg-opacity-80 transition-all duration-200">
                                                      <Play className="w-6 h-6 text-white fill-white" />
                                                   </div>
                                                </div>
                                             </div>
                                          ) : null}

                                          {/* Remove Button */}
                                          <button
                                             type="button"
                                             onClick={() => handleRemoveImage(index)}
                                             className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 shadow-md hover:bg-red-600 transition-colors z-10"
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
                                 disabled={
                                    btnLoading ||
                                    uploadingFiles ||
                                    isResolvedEdit ||
                                    (requireAssignTo && roles.length === 0)
                                 }
                                 className="w-full"
                              >
                                 {btnLoading ? (
                                    <>
                                       <Loader className="w-4 h-4 animate-spin mr-2" />{" "}
                                       {editData ? t("common.update") : t("common.submit")}
                                    </>
                                 ) : uploadingFiles ? (
                                    <>
                                       <Loader className="w-4 h-4 animate-spin mr-2" /> {t("ticket.processing")}
                                    </>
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
         {imagePreviewModal && (
            <ImagePreviewModal
               modalOpen={imagePreviewModal}
               modelClose={handleImageModalClose}
               imagePreview={imagePreviewLink}
            />
         )}
         {videoPreviewModal && (
            <VideoPreviewModal
               modalOpen={videoPreviewModal}
               modelClose={handleVideoModalClose}
               videoPreview={videoPreviewLink}
            />
         )}
      </>
   );
};
export default ComplainModal;
