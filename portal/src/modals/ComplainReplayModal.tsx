"use client";
import { Button } from "@/components/ui/button";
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
import { ComplainReplyValidationSchema } from "@/validation/validations";
import { replyComplainStatus } from "@/actions/complainAction";
import { ComplainPayload, ReplyComplainPayload, ComplainStatus } from "@/actions/complainTypes";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import { mapUploadedDocumentsWithThumbnails } from "@/helpers/s3ThumbnailHelper";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useParams, usePathname, useRouter } from "next/navigation";
import FileUploader from "@/components/ui/FileUploader";

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

interface Props {
   open: boolean;
   close: () => void;
   editData: ComplainPayload | null;
   t: (key: string) => string;
}

const ComplainReplayModal: FC<Props> = ({ open, close, editData, t }) => {
   const queryClient = useQueryClient();
   const [btnLoading, setBtnLoading] = useState(false);
   const [uploadingFiles, setUploadingFiles] = useState(false);
   const pathname = usePathname();
   const router = useRouter();
   const params = useParams() as { lng: string; webUser: string };
   const { lng, webUser } = params;

   const isImage = (filename: string) =>
      [".jpeg", ".jpg", ".png", ".gif", ".webp"].some((ext) => filename?.toLowerCase().endsWith(ext));
   const isVideo = (filename: string) =>
      [".mp4", ".mov", ".avi", ".mkv", ".webm"].some((ext) => filename?.toLowerCase().endsWith(ext));

   // Function to generate video thumbnail (same as before)
   const generateVideoThumbnail = (file: File): Promise<string> => {
      return new Promise((resolve, reject) => {
         const video = document.createElement("video");
         const canvas = document.createElement("canvas");
         const ctx = canvas.getContext("2d");

         video.crossOrigin = "anonymous";
         video.currentTime = 1;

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

   const { mutateAsync: replyComplainApi } = useMutation(
      async (data: ReplyComplainPayload) => {
         return await replyComplainStatus(data);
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

               queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
               queryClient.invalidateQueries(["todayAttendanceSummary"]);
               if (pathname?.includes("/complain/details")) {
                  router.push(`/${lng}/${webUser}/complain`);
               } else {
                  queryClient.invalidateQueries(["complain-list"]);
               }
            }
            setBtnLoading(false);
         },
         onError: (error) => {
            setBtnLoading(false);
         },
      }
   );

   const schema = ComplainReplyValidationSchema(t);
   const formik = useFormik({
      enableReinitialize: true,
      initialValues: {
         complainId: editData?._id ?? "",
         status: editData?.status ? String(editData.status) : "",
         reply: editData?.reply ?? "",
         replyDocument: editData?.replyDocuments || [],
         removereplyDocument: [],
      },
      validateOnBlur: false,
      validate: createZodValidator(schema),
      onSubmit: async (values) => {
         setBtnLoading(true);

         try {
            let uploadedFileObjects: any[] = [];

            // 1. Filter out new files (File instances only)
            const newFiles = values.replyDocument.filter((item: any) => item?.file && item?.file instanceof File);
            const filesToUpload = newFiles.map((item: any) => item.file);

            // 2. Upload new files (if any)
            if (filesToUpload.length > 0) {
               try {
                  const uploadedFiles = await uploadS3File(filesToUpload, "document");
                  const uploadedList = Array.isArray(uploadedFiles)
                     ? uploadedFiles
                     : uploadedFiles
                       ? [{ path: uploadedFiles }]
                       : [];
                  const withThumbs = await mapUploadedDocumentsWithThumbnails(
                     filesToUpload,
                     uploadedList
                  );
                  uploadedFileObjects = withThumbs.map((doc) => ({
                     name: doc.name,
                     size: doc.size,
                     type: doc.type,
                     path: doc.path,
                     thumbnail: doc.thumbnail || "",
                  }));
                } catch (uploadError: any) {
                   toast.error(uploadError.message || t("common.failed_to_upload"));
                   setBtnLoading(false);
                   return;
                }
            }

            const payload: any = {
               ...values,
               replyDocument: [...uploadedFileObjects],
            };

            await replyComplainApi(payload);
         } catch (error) {
            console.error("Error during complain submission", error);
            setBtnLoading(false);
         }
      },
   });

   useEffect(() => {
      if (editData?.replyDocuments && editData?.replyDocuments.length > 0) {
         const formattedImages = editData?.replyDocuments.map((doc: any) => {
            const imagePath = `${BASE_URL}/${doc.fileUrl}`;
            const videoPath = `${BASE_URL}/${doc.thumbnail}`;
            return {
               path: imagePath,
               name: doc.name,
               _id: doc._id,
               thumbnail: videoPath || null,
            };
         });

         formik.setFieldValue("replyDocument", formattedImages);
      }
   }, [editData]);

   const handleFileUpload = async (files: File[]) => {
      if (files.length === 0) return;

      const selectedFiles = formik.values.replyDocument || [];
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
                  }
               }

               const previewPath = URL.createObjectURL(file);
               return {
                  file,
                  name: file.name,
                  size: file.size,
                  type: file.type,
                  path: previewPath,
                  thumbnail: thumbnail || (isImage(file.name) ? previewPath : null),
               };
            })
         );

         formik.setFieldValue("replyDocument", [...(formik.values.replyDocument || []), ...processedFiles]);
      } catch (error) {
         console.error("Error processing files:", error);
         toast.error(t("common.failed_to_process_files"));
      } finally {
         setUploadingFiles(false);
      }
   };

   const handleRemoveImage = (removeIndex: number) => {
      const removedItem: any = formik.values.replyDocument[removeIndex];

      if (removedItem && removedItem._id) {
         // Append the _id of removed image to removeDocument array
         const updatedRemoveDocs = [...(formik.values.removereplyDocument || []), removedItem._id];
         formik.setFieldValue("removereplyDocument", updatedRemoveDocs);
      }

      // Remove from replyDocument array
      const updatedDocs = formik.values.replyDocument.filter((_: any, i: number) => i !== removeIndex);
      formik.setFieldValue("replyDocument", updatedDocs);
   };

   const handleClose = () => {
      close();
      resetForm();
      setBtnLoading(false);
      setUploadingFiles(false);
   };

   const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values } = formik;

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
                  {t("complain.reply_complain")}
               </DialogTitle></DialogHeader>
            <div className="dialog-body">
               <FormikProvider value={formik}>
                  <form onSubmit={handleSubmit} className="flex flex-col">

                     <div className="px-6 pt-5 pb-4 space-y-4">
                        {editData?.assignmentNotes?.trim() && (
                           <div className="border-l-2 border-primary/50 pl-3 py-1.5 bg-muted/10 rounded-r-md text-sm text-foreground whitespace-pre-wrap">
                              <span className="font-semibold text-xs uppercase text-muted-foreground mb-1 block">
                                 {t("complain.assignment_notes")}
                              </span>
                              {editData.assignmentNotes.trim()}
                           </div>
                        )}
                        <div>
                           <label htmlFor="name" className="block text-sm font-medium mb-1">
                              {t("general_module.status")}
                              <span className="text-red-600">*</span>
                           </label>

                           <Select
                              value={getFieldProps("status").value}
                              onValueChange={(value) => {
                                 setFieldValue("status", value);
                              }}
                              disabled={editData?.status === ComplainStatus.RESOLVED}
                           >
                              <SelectTrigger className="input-class h-10 text-sm">
                                 <SelectValue placeholder={t("common.select_status")} />
                              </SelectTrigger>
                              <SelectContent>
                                 <SelectGroup>
                                    <SelectItem value="1">{t("complain.in_progress")}</SelectItem>
                                    <SelectItem value="2">{t("complain.resolved")}</SelectItem>
                                 </SelectGroup>
                              </SelectContent>
                           </Select>
                           <ErrorMessage name="status" component="span" className="pt-1 text-red-600 text-sm" />
                        </div>
                        <div>
                           <label htmlFor="reply" className="block text-sm font-medium mb-1">
                              {t("complain.reply")}
                           </label>
                           <Textarea
                              id="reply"
                              placeholder={t("complain.enter_reply")}
                              rows={4}
                              {...getFieldProps("reply")}
                           />
                           <ErrorMessage name="reply" component="span" className="pt-1 text-red-600 text-sm" />
                        </div>
                        {/* File Upload - Using FileUploader component */}
                        <div className="mt-4">
                           <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                              {t("leave.upload_file")}
                           </label>

                           <FileUploader
                              onChange={handleFileUpload}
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
                              selectedFiles={values.replyDocument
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
                              {formik.values.replyDocument.map((file: any, index: number) => (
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
                                          className="object-cover w-full h-full"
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
                                          <div className="absolute inset-0 flex items-center justify-center">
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
                        <Button type="submit" disabled={btnLoading || uploadingFiles} className="w-full">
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
   );
};

export default ComplainReplayModal;
