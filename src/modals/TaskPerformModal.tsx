"use client";

import React, { useRef, useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { updateGuardTaskApi } from "@/actions/taskAction";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import Swal from "sweetalert2";
import Image from "next/image";
import { X } from "lucide-react";
import FileUploader from "@/components/ui/FileUploader";
import { TaskStatus } from "@/actions/clientCommon";

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

interface Props {
   open: boolean;
   close: () => void;
   editData: any;
   t: (key: string, defaultValue?: any) => string;
   refetch: () => void;
}

export default function TaskPerformModal({ open, close, editData, t, refetch }: Props) {
   const [btnLoading, setBtnLoading] = useState(false);
   const [status, setStatus] = useState<number>(editData?.status ?? TaskStatus.PENDING);
   const [note, setNote] = useState<string>("");
   const [validationError, setValidationError] = useState<string | null>(null);

   // For new images
   const [images, setImages] = useState<any[]>([]);

   const hasInProgressNote = editData?.notes?.some((n: any) => n.type === TaskStatus.IN_PROGRESS) ?? false;

   useHeadlessDialogEscapeClose(open, close);

   const handleFileChange = (files: File[]) => {
      if (files.length === 0) return;

      const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
      const selectedFiles = images || [];

      if (files.length + selectedFiles.length > 5) {
         Swal.fire({
            icon: "error",
            title: t("common.error"),
            text: t("leave.max_file_limit") || "Max 5 files allowed",
         });
         return;
      }

      const hasInvalidType = files.some((file) => !allowedTypes.includes(file.type));
      if (hasInvalidType) {
         Swal.fire({
            icon: "error",
            title: t("common.error"),
            text: t("task.invalid_file_type") || "Invalid file type. Only images are allowed (PNG, JPG, JPEG, WEBP).",
         });
         return;
      }

      const maxFileSize = 5 * 1024 * 1024;
      const hasOversizedFile = files.some((file) => file.size > maxFileSize);
      if (hasOversizedFile) {
         Swal.fire({
            icon: "error",
            title: t("common.error"),
            text: t("common.file_too_large") || "Each file must be less than 5 MB.",
         });
         return;
      }

      const newFilesArray = files.map((file) => ({
         name: file.name,
         size: file.size,
         type: file.type,
         file,
         preview: URL.createObjectURL(file),
      }));

      setImages((prev) => [...prev, ...newFilesArray]);
      setValidationError(null);
   };

   const handleRemoveImage = (indexToRemove: number) => {
      setImages((prev) => prev.filter((_, index) => index !== indexToRemove));
   };



   const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();

      // Validate if marking as completed BEFORE new docs are uploaded
      if (status === TaskStatus.COMPLETED) {
         const hasNewNote = note && note.trim().length > 0;
         const hasNewImages = images.length > 0;

         if (!hasNewNote || !hasNewImages) {
            setValidationError(t("task.new_note_and_document_required") || "Please add a new note and upload a new image to mark the task as completed.");
            return;
         }
      }

      setBtnLoading(true);

      try {
         // If note changed or there are new images, send type: 2 FIRST
         let uploadedImages: any[] = [];
         if (note.trim().length > 0 || images.length > 0) {
            if (images.length > 0) {
               const filesToUpload = images.map((img) => img.file);
               const s3Res = await uploadS3File(filesToUpload, "document");
               uploadedImages = s3Res.map((uploaded: any, index: number) => ({
                  name: filesToUpload[index].name,
                  size: filesToUpload[index].size,
                  type: filesToUpload[index].type,
                  path: uploaded.path,
               }));
            }

            const noteRes = await updateGuardTaskApi({
               taskId: editData?._id,
               type: 2,
               note: note,
               status: status, // pass selected status so backend tags note correctly (2=in_progress, 3=completed)
               scheduleDocument: uploadedImages.length > 0 ? uploadedImages : undefined,
            });

            if (noteRes.status === 2) {
               throw noteRes.error?.error || noteRes.message || "Failed to update task details";
            }
         }

         // If status changed, we need to send type: 1 LAST
         if (status !== editData?.status) {
            const statusRes = await updateGuardTaskApi({
               taskId: editData?._id,
               type: 1,
               status: status,
            });
            if (statusRes.status === 2) {
               throw statusRes.error?.error || statusRes.message || "Failed to update status";
            }
         }

         Swal.fire({
            icon: "success",
            title: t("common.success"),
            text: t("task.Task_Status_Updated"),
            showConfirmButton: false,
            timer: 1500,
         });

         refetch();
         close();
      } catch (error: any) {
         let errorMsg = t("common.something_went_wrong");
         if (Array.isArray(error)) {
            errorMsg = error.map(e => e.message || e).join(", ");
         } else if (error?.message && Array.isArray(error.message)) {
            errorMsg = error.message.join(", ");
         } else if (typeof error === "string") {
            errorMsg = error;
         } else if (error?.message) {
            errorMsg = error.message;
         }

         Swal.fire({
            icon: "error",
            title: t("common.error"),
            text: errorMsg,
         });
      } finally {
         setBtnLoading(false);
      }
   };

   return (
      <Dialog
         open={open}
         onOpenChange={(v) => {
            if (!v) {
               close();
            }
         }}
      >
         <DialogContent
            className="max-w-2xl p-0 overflow-hidden w-full max-h-[90vh]"
            onInteractOutside={(e) => e.preventDefault()}
         >
            <div className="flex flex-col max-h-[90vh]">
               <DialogHeader className="p-4 border-b dark:border-gray-800">
                  <DialogTitle>
                     {t("task.perform_task")}
                  </DialogTitle>
               </DialogHeader>

               <div className="flex-1 overflow-y-auto custom-scrollbar">
                  <form onSubmit={handleSubmit} className="flex flex-col p-4 space-y-4">
                     <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                           {t("task.status")}
                        </label>
                        <Select
                           value={status.toString()}
                           onValueChange={(value) => {
                              setStatus(Number(value));
                              if (Number(value) !== TaskStatus.COMPLETED) setValidationError(null);
                           }}
                        >
                           <SelectTrigger className="h-10 text-sm">
                              <SelectValue placeholder={t("task.status")} />
                           </SelectTrigger>
                           <SelectContent>
                              <SelectGroup>
                                 {status === TaskStatus.PENDING && (
                                    <SelectItem value={TaskStatus.PENDING.toString()}>{t("task.pending")}</SelectItem>
                                 )}
                                 {editData?.status !== TaskStatus.COMPLETED && (
                                    <SelectItem value={TaskStatus.IN_PROGRESS.toString()}>{t("task.in_progress")}</SelectItem>
                                 )}
                                 <SelectItem value={TaskStatus.COMPLETED.toString()}>{t("task.completed")}</SelectItem>
                              </SelectGroup>
                           </SelectContent>
                        </Select>
                     </div>

                     <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                           {t("task.notes")} {status === TaskStatus.COMPLETED && <span className="text-red-500">*</span>}
                        </label>

                        {/* Previous notes history */}
                        {(() => {
                           const allNotes: { text: string; addedAt?: string; type: number }[] = [
                              ...(editData?.notes || []),
                           ];
                           return allNotes.length > 0 ? (
                              <div className="space-y-2 mb-3">
                                 {allNotes.map((n: any, idx: number) => (
                                    <div key={idx} className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                                       <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">
                                          {n.type === TaskStatus.IN_PROGRESS ? t("task.in_progress") : n.type === TaskStatus.COMPLETED ? t("task.completed") : t("task.pending")}
                                          {n.addedAt ? ` · ${new Date(n.addedAt).toLocaleString()}` : ""}
                                       </p>
                                       <p className="text-sm text-gray-700 dark:text-gray-300">{n.text}</p>
                                    </div>
                                 ))}
                              </div>
                           ) : null;
                        })()}

                        <Textarea
                           id="note"
                           value={note}
                           rows={3}
                           onChange={(e) => {
                              setNote(e.target.value);
                              setValidationError(null);
                           }}
                           placeholder={t("task.enter_notes") || "Describe the task details, findings, or obstacles..."}
                           className="resize-none"
                        />
                     </div>

                     <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                           {t("task.upload_image")} {status === TaskStatus.COMPLETED && <span className="text-red-500">*</span>}
                        </label>
                        <FileUploader
                           onChange={handleFileChange}
                           multiple
                           maxFiles={5}
                           accept="image/*"
                           selectedFiles={images.map((img) => img.file)}
                           selectFileText={t("common.select_image")}
                           selectedFilesText={t("common.image_selected")}
                           fileTypeText={t("file.supported_png_jpg")}
                        />

                        {/* Existing uploaded images (read-only) */}
                        {(() => {
                           const existingDocs = (editData?.scheduledTaskDocuments || []).map((doc: any) => ({
                              url: `${BASE_URL}/${doc.fileUrl}`,
                           }));
                           const existingImages = (editData?.images || [])
                              .filter((imgUrl: string) => !existingDocs.some((d: any) => d.url.endsWith(imgUrl)))
                              .map((imgUrl: string) => ({ url: `${BASE_URL}/${imgUrl}` }));
                           const allExisting = [...existingDocs, ...existingImages];
                           return allExisting.length > 0 ? (
                              <div className="mt-3 mb-1">
                                 <p className="text-xs text-gray-500 dark:text-gray-400 mb-1.5">
                                    {t("task.existing_images") || "Previously uploaded"}
                                 </p>
                                 <div className="flex flex-wrap gap-2">
                                    {allExisting.map((img: any, idx: number) => (
                                       <div key={idx} className="relative w-24 h-24 border border-gray-200 dark:border-gray-700 rounded overflow-hidden">
                                          <Image src={img.url} alt={`existing-${idx}`} className="object-cover" fill />
                                       </div>
                                    ))}
                                 </div>
                              </div>
                           ) : null;
                        })()}

                        {/* New Upload Previews */}
                        {images.length > 0 && (
                           <div className="flex flex-wrap mt-2 gap-2">
                              {images.map((file: any, idx: any) => (
                                 <div
                                    key={idx}
                                    className="relative w-24 h-24 border border-gray-200 dark:border-gray-800 rounded overflow-hidden"
                                 >
                                    <Image
                                       src={file.preview}
                                       alt={`preview-${idx}`}
                                       className="object-cover"
                                       fill
                                    />
                                    <button
                                       type="button"
                                       onClick={() => handleRemoveImage(idx)}
                                       className="absolute top-1 right-1 bg-white dark:bg-gray-800 rounded-full p-1 shadow"
                                    >
                                       <X className="w-4 h-4 text-red-600" />
                                    </button>
                                 </div>
                              ))}
                           </div>
                        )}
                     </div>

                     {validationError && (
                        <p className="text-red-600 text-sm mt-1">
                           {validationError}
                        </p>
                     )}

                     {status === TaskStatus.PENDING && (
                        <p className="text-orange-600 text-sm mt-1 font-medium">
                           {t("task.please_change_status_to_save", "Please change status to In Progress or Completed to save.")}
                        </p>
                     )}

                     {status === TaskStatus.IN_PROGRESS && hasInProgressNote && (
                        <p className="text-orange-600 text-sm mt-1 font-medium">
                           {t("task.in_progress_note_exists", "In Progress details are already added. Please change status to Completed to add further updates.")}
                        </p>
                     )}

                     <div className="flex justify-end gap-2 pt-4 mt-2">
                        <Button
                           type="button"
                           variant="lightDanger"
                           onClick={close}
                        >
                           {t("common.close")}
                        </Button>
                        <Button
                           type="submit"
                           variant="default"
                           disabled={btnLoading || status === TaskStatus.PENDING || (status === TaskStatus.IN_PROGRESS && hasInProgressNote)}
                        >
                           {btnLoading ? (
                              <span className="flex items-center gap-2">
                                 <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                 </svg>
                                 {t("common.saving", "Saving...")}
                              </span>
                           ) : (
                              t("common.save")
                           )}
                        </Button>
                     </div>
                  </form>
               </div>
            </div>
         </DialogContent>
      </Dialog>
   );
}
