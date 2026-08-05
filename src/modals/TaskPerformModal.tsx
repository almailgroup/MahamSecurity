"use client";

import React, { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { updateGuardTaskApi } from "@/actions/taskAction";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import Swal from "sweetalert2";
import Image from "next/image";
import { Loader, X } from "lucide-react";
import FileUploader from "@/components/ui/FileUploader";
import { TaskStatus, GuardTaskUpdateType } from "@/actions/clientCommon";
import { performTaskSchema, performTaskOptionalNoteSchema } from "@/validation/validations";
import { getAttemptDocuments, normalizeScheduledTaskAttempts } from "@/helpers/taskAttemptHelper";
import { useQueryClient } from "react-query";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";
import { isPastTaskDeadline } from "@/helpers/taskIncompleteHelper";

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

interface Props {
   open: boolean;
   close: () => void;
   editData: any;
   t: (key: string, defaultValue?: any) => string;
   refetch: () => void;
}

export default function TaskPerformModal({ open, close, editData, t, refetch }: Props) {
   const queryClient = useQueryClient();
   const attempts = normalizeScheduledTaskAttempts(editData);
   const currentAttempt = attempts[attempts.length - 1];
   const currentAttemptDocuments = getAttemptDocuments(currentAttempt);
   const inProgressDocuments = Array.from(
      new Set(
         (currentAttempt?.statusHistory || [])
            .filter((entry) => entry.status === TaskStatus.IN_PROGRESS)
            .flatMap((entry) => (Array.isArray(entry.documents) ? entry.documents : []))
      )
   );
   // After reschedule, top-level status stays RESCHEDULED while the new attempt is PENDING.
   // Show RESCHEDULED in the modal so it matches the task list.
   const initialStatus =
      editData?.status === TaskStatus.RESCHEDULED &&
      (currentAttempt?.status ?? TaskStatus.PENDING) === TaskStatus.PENDING
         ? TaskStatus.RESCHEDULED
         : (currentAttempt?.status ?? TaskStatus.PENDING);
   const [btnLoading, setBtnLoading] = useState(false);
   const [status, setStatus] = useState<number>(initialStatus);
   const initialNote =
      currentAttempt?.statusHistory
         ?.filter((entry) => entry.status === TaskStatus.IN_PROGRESS && entry.note)
         .at(-1)?.note || "";
   const [note, setNote] = useState<string>(initialNote);
   const [noteError, setNoteError] = useState<string | null>(null);
   const [imageError, setImageError] = useState<string | null>(null);
   const [images, setImages] = useState<any[]>([]);
   const [removedDocuments, setRemovedDocuments] = useState<string[]>([]);
   const [removedImages, setRemovedImages] = useState<string[]>([]);
   const isNonActionableStatus =
      status === TaskStatus.PENDING || status === TaskStatus.RESCHEDULED;
   // While editing In Progress, only manage that status's images (not completed ones).
   const editableDocuments =
      status === TaskStatus.COMPLETED
         ? []
         : status === TaskStatus.IN_PROGRESS || currentAttempt?.status === TaskStatus.IN_PROGRESS
            ? inProgressDocuments
            : currentAttemptDocuments;
   const MAX_TASK_IMAGES = 5;
   const existingImageCount = editableDocuments.filter((img) => !removedImages.includes(img)).length;
   const remainingUploadSlots = Math.max(0, MAX_TASK_IMAGES - existingImageCount);
   const isPastDeadline = isPastTaskDeadline(editData?.deadlineAt);
   const cannotCompletePastDeadline = isPastDeadline && currentAttempt?.status !== TaskStatus.COMPLETED;

   // Disable save if nothing has changed
   const hasChanges =
      status !== initialStatus ||
      note.trim() !== initialNote.trim() ||
      images.length > 0 ||
      removedDocuments.length > 0 ||
      removedImages.length > 0;

   useHeadlessDialogEscapeClose(open, close);

   useEffect(() => {
      if (!open) return;
      setStatus(initialStatus);
      setNote(initialNote);
      setImages([]);
      setRemovedDocuments([]);
      setRemovedImages([]);
      setNoteError(null);
      setImageError(null);
   }, [open, editData?._id, currentAttempt?.attemptNumber, initialStatus]);

   useEffect(() => {
      if (status === TaskStatus.COMPLETED && currentAttempt?.status === TaskStatus.IN_PROGRESS) {
         setNote("");
         setImages([]);
         setRemovedDocuments([]);
         setRemovedImages([]);
      } else if (status === TaskStatus.IN_PROGRESS && currentAttempt?.status === TaskStatus.IN_PROGRESS) {
         setNote(initialNote);
         setImages([]);
      }
   }, [status, currentAttempt?.status, initialNote]);

   const handleFileChange = (files: File[]) => {
      if (files.length === 0) return;

      const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
      const selectedFiles = images || [];
      const currentExistingCount = editableDocuments.filter((img) => !removedImages.includes(img)).length;

      if (files.length + selectedFiles.length + currentExistingCount > MAX_TASK_IMAGES) {
         Swal.fire({ icon: "error", title: t("common.error"), text: t("leave.max_file_limit") });
         return;
      }
      if (files.some((file) => !allowedTypes.includes(file.type))) {
         Swal.fire({ icon: "error", title: t("common.error"), text: t("task.invalid_file_type") });
         return;
      }
      if (files.some((file) => file.size > 5 * 1024 * 1024)) {
         Swal.fire({ icon: "error", title: t("common.error"), text: t("common.file_too_large") });
         return;
      }

      setImages((prev) => [
         ...prev,
         ...files.map((file) => ({
            name: file.name,
            size: file.size,
            type: file.type,
            file,
            preview: URL.createObjectURL(file),
         })),
      ]);
      setImageError(null);
   };

   const handleRemoveImage = (index: number) => {
      setImages(prev => prev.filter((_, i) => i !== index));
   };

   const handleRemoveExisting = (item: any) => {
      if (item.id) {
         setRemovedDocuments(prev => [...prev, item.id]);
      } else if (item.imgUrl) {
         setRemovedImages(prev => [...prev, item.imgUrl]);
      }
   };

   const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();

      if (status === TaskStatus.COMPLETED && cannotCompletePastDeadline) {
         Swal.fire({
            icon: "error",
            title: t("common.error"),
            text:
               t("task.cannot_complete_past_deadline") ||
               "This task is past its deadline and can no longer be completed.",
         });
         return;
      }

      let hasError = false;
      if (status === TaskStatus.COMPLETED || status === TaskStatus.RESCHEDULED) {
         const trimmedNote = note.trim();
         const validationResult = performTaskSchema(t).safeParse({ note: trimmedNote });
         if (!validationResult.success) {
            setNoteError(validationResult.error.errors[0].message);
            hasError = true;
         }
      } else {
         const trimmedNote = note.trim();
         const validationResult = performTaskOptionalNoteSchema(t).safeParse({ note: trimmedNote });
         if (!validationResult.success) {
            setNoteError(validationResult.error.errors[0].message);
            hasError = true;
         }
      }

      if (status === TaskStatus.COMPLETED) {
         if (images.length === 0 && editableDocuments.filter((img) => !removedImages.includes(img)).length === 0) {
            setImageError(t("task.document_is_required"));
            hasError = true;
         }
      }
      if (hasError) return;

      setBtnLoading(true);
      try {
         let uploadedImages: any[] = [];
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

         const remainingImages = editableDocuments.filter((img: string) => !removedImages.includes(img));
         const hasDetailsUpdate =
            note.trim().length > 0 ||
            uploadedImages.length > 0 ||
            removedDocuments.length > 0 ||
            removedImages.length > 0;

         const updateResponse = await updateGuardTaskApi({
            taskId: editData?._id,
            type: hasDetailsUpdate
               ? GuardTaskUpdateType.STATUS_AND_NOTE_UPDATE
               : GuardTaskUpdateType.STATUS_UPDATE,
            status,
            note: note.trim() || undefined,
            scheduleDocument: uploadedImages.length > 0 ? uploadedImages : undefined,
            scheduleremoveDocument: removedDocuments.length > 0 ? removedDocuments : undefined,
            images: remainingImages,
         });

         if (updateResponse.status === 2) {
            throw updateResponse.error?.error || updateResponse.message || "Failed to update task";
         }

         Swal.fire({
            icon: "success",
            title: t("common.success"),
            text: t("task.Task_Status_Updated"),
            showConfirmButton: false,
            timer: 1500,
         });

         refetch();
         queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
         queryClient.invalidateQueries(["todayAttendanceSummary"]);
         close();
      } catch (error: any) {
         let errorMsg = t("common.something_went_wrong");
         if (Array.isArray(error)) {
            errorMsg = error.map((e) => e.message || e).join(", ");
         } else if (error?.message && Array.isArray(error.message)) {
            errorMsg = error.message.join(", ");
         } else if (typeof error === "string") {
            errorMsg = error;
         } else if (error?.message) {
            errorMsg = error.message;
         } else if (error && typeof error === "object" && Object.keys(error).length > 0) {
            errorMsg = Object.values(error)[0] as string;
         }
         Swal.fire({ icon: "error", title: t("common.error"), text: errorMsg });
      } finally {
         setBtnLoading(false);
      }
   };

   return (
      <Dialog
         open={open}
         onOpenChange={(v) => {
            if (!v) close();
         }}
      >
         <DialogContent
            className="max-h-[90vh] overflow-y-auto custom-scrollbar p-0"
            onInteractOutside={(e) => e.preventDefault()}
         >
            <DialogHeader className="px-6 py-4 border-b">
               <DialogTitle>{t("task.perform_task")}</DialogTitle>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="flex flex-col">
               <div className="px-6 pt-5 pb-4 space-y-4">

                   {/* Status */}
                   <div>
                      <label className="block text-sm font-medium mb-1">
                         {t("task.status")}
                      </label>
                        <Select
                          value={status.toString()}
                          onValueChange={(value) => {
                             setStatus(Number(value));
                             if (Number(value) !== TaskStatus.COMPLETED) {
                                setNoteError(null);
                                setImageError(null);
                             }
                          }}
                       >
                          <SelectTrigger className="input-class h-10 text-sm">
                             <SelectValue placeholder={t("task.status")} />
                          </SelectTrigger>
                          <SelectContent>
                             <SelectGroup>
                                {status === TaskStatus.PENDING && (
                                   <SelectItem value={TaskStatus.PENDING.toString()}>{t("task.pending")}</SelectItem>
                                )}
                                {status === TaskStatus.RESCHEDULED && (
                                   <SelectItem value={TaskStatus.RESCHEDULED.toString()}>{t("task.rescheduled")}</SelectItem>
                                )}
                                {currentAttempt?.status !== TaskStatus.COMPLETED && (
                                   <SelectItem value={TaskStatus.IN_PROGRESS.toString()}>{t("task.in_progress")}</SelectItem>
                                )}
                                {!cannotCompletePastDeadline && (
                                   <SelectItem value={TaskStatus.COMPLETED.toString()}>{t("task.completed")}</SelectItem>
                                )}
                             </SelectGroup>
                          </SelectContent>
                       </Select>
                       {isNonActionableStatus && (
                          <p className="mt-1.5 text-xs text-muted-foreground">
                             {t("task.please_change_status_to_save")}
                          </p>
                       )}
                       {cannotCompletePastDeadline && (
                          <p className="mt-1.5 text-xs text-red-600">
                             {t("task.cannot_complete_past_deadline") ||
                                "This task is past its deadline and can no longer be completed."}
                          </p>
                       )}
                  </div>

                  {/* Notes */}
                  <div>
                      <label className="block text-sm font-medium mb-1">
                         {t("task.notes")}
                         {(status === TaskStatus.COMPLETED || status === TaskStatus.RESCHEDULED) && <span className="text-red-600">*</span>}
                      </label>

                     {/* Previous notes history */}
                     {(() => {
                        const allNotes = (currentAttempt?.statusHistory || [])
                           .filter((entry) => entry.note)
                           .map((entry) => ({
                              text: entry.note || "",
                              addedAt: entry.changedAt,
                              type: entry.status,
                           }))
                           .filter((entry) => entry.type !== TaskStatus.IN_PROGRESS);
                        return allNotes.length > 0 ? (
                           <div className="space-y-2 mb-3">
                              {allNotes.map((n: any, idx: number) => (
                                 <div key={idx} className="p-3 rounded-lg border bg-muted/40">
                                    <p className="text-xs text-muted-foreground mb-1">
                                       {n.type === TaskStatus.IN_PROGRESS
                                          ? t("task.in_progress")
                                          : n.type === TaskStatus.COMPLETED
                                             ? t("task.completed")
                                             : n.type === TaskStatus.RESCHEDULED
                                                ? t("task.rescheduled")
                                                : t("task.pending")}
                                       {n.addedAt ? ` • ${new Date(n.addedAt).toLocaleString()}` : ""}
                                    </p>
                                    <p className="text-sm text-foreground">{n.text}</p>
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
                           setNoteError(null);
                        }}
                        placeholder={t("task.enter_notes")}
                        className={`resize-none ${noteError ? 'border-red-500' : ''}`}
                     />
                     {noteError && <p className="text-red-600 text-sm mt-1">{noteError}</p>}
                  </div>

                  {/* Upload Images */}
                  <div>
                     <label className="block text-sm font-medium mb-1">
                        {t("task.upload_image")}
                        {status === TaskStatus.COMPLETED && <span className="text-red-600">*</span>}
                     </label>
                     <FileUploader
                        onChange={handleFileChange}
                        multiple
                        maxFiles={remainingUploadSlots}
                        accept="image/*"
                        selectedFiles={images.map((img) => img.file)}
                        selectFileText={t("common.select_image")}
                        selectedFilesText={t("common.image_selected")}
                        fileTypeText={t("file.supported_png_jpg")}
                        disabled={existingImageCount + images.length >= MAX_TASK_IMAGES}
                     />
                     {imageError && <p className="text-red-600 text-sm mt-1">{imageError}</p>}
                     <p className="mt-1.5 text-xs text-muted-foreground">
                        {existingImageCount + images.length}/{MAX_TASK_IMAGES}
                     </p>

                     {/* Existing uploaded images (hidden when completing task) */}
                     {status !== TaskStatus.COMPLETED && (() => {
                        const existingImages = editableDocuments
                           .filter((imgUrl: string) => !removedImages.includes(imgUrl))
                           .map((imgUrl: string) => ({ url: `${BASE_URL}/${imgUrl}`, imgUrl }));
                        return existingImages.length > 0 ? (
                           <div className="mt-3">
                              <p className="text-xs font-medium text-muted-foreground mb-2">
                                 {t("task.existing_images")}
                              </p>
                              <div className="flex flex-wrap gap-2">
                                 {existingImages.map((img: any, idx: number) => (
                                    <div
                                       key={idx}
                                       className="relative w-24 h-24 border rounded overflow-hidden"
                                    >
                                       <Image src={img.url} alt={`existing-${idx}`} className="object-cover" fill />
                                       <button
                                          type="button"
                                          onClick={() => handleRemoveExisting(img)}
                                          className="absolute top-1 right-1 bg-white dark:bg-gray-800 rounded-full p-0.5 shadow z-10"
                                       >
                                          <X className="w-4 h-4 text-gray-700 dark:text-gray-200" />
                                       </button>
                                    </div>
                                 ))}
                              </div>
                           </div>
                        ) : null;
                     })()}

                     {/* New upload previews */}
                     {images.length > 0 && (
                        <div className="mt-3">
                           <p className="text-xs font-medium text-muted-foreground mb-2">
                              {t("task.new_images")}
                           </p>
                           <div className="flex flex-wrap gap-2">
                              {images.map((file: any, idx: number) => (
                                 <div
                                    key={idx}
                                    className="relative w-24 h-24 border border-dashed border-primary/40 rounded overflow-hidden"
                                 >
                                    <Image src={file.preview} alt={`preview-${idx}`} className="object-cover" fill />
                                    <button
                                       type="button"
                                       onClick={() => handleRemoveImage(idx)}
                                       className="absolute top-1 right-1 bg-white dark:bg-gray-800 rounded-full p-0.5 shadow"
                                    >
                                       <X className="w-3.5 h-3.5 text-red-600" />
                                    </button>
                                 </div>
                              ))}
                           </div>
                        </div>
                     )}
                  </div>
               </div>

               <div className="flex justify-end gap-2 px-6 py-4">
                  <Button type="button" variant="outline" onClick={close}>
                     {t("common.close")}
                  </Button>
                  <Button
                     type="submit"
                     disabled={btnLoading || !hasChanges || isNonActionableStatus}
                     title={isNonActionableStatus ? t("task.please_change_status_to_save") : undefined}
                  >
                     {btnLoading ? (
                        <Loader className="w-4 h-4 animate-spin" />
                     ) : (
                        t("common.save")
                     )}
                  </Button>
               </div>
            </form>
         </DialogContent>
      </Dialog>
   );
}
