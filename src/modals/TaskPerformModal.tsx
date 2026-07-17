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
import { TaskStatus, GuardTaskUpdateType, TaskApprovedStatus } from "@/actions/clientCommon";
import { performTaskSchema, performTaskOptionalNoteSchema } from "@/validation/validations";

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
   const isRescheduled = editData?.status === TaskStatus.RESCHEDULED || editData?.isApproved === TaskApprovedStatus.RESCHEDULED;
   const initialNote = isRescheduled ? "" : editData?.notes?.find((n: any) => n.type === TaskStatus.IN_PROGRESS)?.text || "";
   const [note, setNote] = useState<string>(initialNote);
   const [noteError, setNoteError] = useState<string | null>(null);
   const [imageError, setImageError] = useState<string | null>(null);
   const [images, setImages] = useState<any[]>([]);
   const [removedDocuments, setRemovedDocuments] = useState<string[]>([]);
   const [removedImages, setRemovedImages] = useState<string[]>([]);

   // Disable save if nothing has changed
   const hasChanges =
      status !== editData?.status ||
      note.trim() !== initialNote.trim() ||
      images.length > 0 ||
      removedDocuments.length > 0 ||
      removedImages.length > 0;

   useHeadlessDialogEscapeClose(open, close);

   useEffect(() => {
      if (status === TaskStatus.COMPLETED && editData?.status === TaskStatus.IN_PROGRESS) {
         setNote("");
         setImages([]);
         setRemovedDocuments([]);
         setRemovedImages([]);
      } else if (status === TaskStatus.IN_PROGRESS && editData?.status === TaskStatus.IN_PROGRESS) {
         const inProgressNote = editData?.notes?.find((n: any) => n.type === TaskStatus.IN_PROGRESS);
         setNote(inProgressNote?.text || "");
         setImages([]);
         setRemovedDocuments([]);
         setRemovedImages([]);
      }
   }, [status, editData]);

   const handleFileChange = (files: File[]) => {
      if (files.length === 0) return;

      const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
      const selectedFiles = images || [];

      if (files.length + selectedFiles.length > 5) {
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
         if (images.length === 0) {
            setImageError(t("task.document_is_required"));
            hasError = true;
         }
      }
      if (hasError) return;

      setBtnLoading(true);
      try {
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

            const remainingImages = (editData?.images || []).filter((img: string) => !removedImages.includes(img));

            const noteRes = await updateGuardTaskApi({
               taskId: editData?._id,
               type: GuardTaskUpdateType.NOTE_UPDATE,
               note,
               status: isRescheduled ? TaskStatus.RESCHEDULED : status,
               scheduleDocument: uploadedImages.length > 0 ? uploadedImages : undefined,
               scheduleremoveDocument: removedDocuments.length > 0 ? removedDocuments : undefined,
               images: remainingImages,
            });

            if (noteRes.status === 2) {
               throw noteRes.error?.error || noteRes.message || "Failed to update task details";
            }
         }

         if (status !== editData?.status) {
            const statusRes = await updateGuardTaskApi({
               taskId: editData?._id,
               type: GuardTaskUpdateType.STATUS_UPDATE,
               status,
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
                                {editData?.status === TaskStatus.RESCHEDULED || editData?.isApproved === TaskApprovedStatus.RESCHEDULED ? (
                                   <>
                                      {status === TaskStatus.RESCHEDULED && (
                                         <SelectItem value={TaskStatus.RESCHEDULED.toString()}>{t("task.rescheduled")}</SelectItem>
                                      )}
                                      <SelectItem value={TaskStatus.COMPLETED.toString()}>{t("task.completed")}</SelectItem>
                                   </>
                                ) : (
                                   <>
                                      {status === TaskStatus.PENDING && (
                                         <SelectItem value={TaskStatus.PENDING.toString()}>{t("task.pending")}</SelectItem>
                                      )}
                                      {editData?.status !== TaskStatus.COMPLETED && (
                                         <SelectItem value={TaskStatus.IN_PROGRESS.toString()}>{t("task.in_progress")}</SelectItem>
                                      )}
                                      <SelectItem value={TaskStatus.COMPLETED.toString()}>{t("task.completed")}</SelectItem>
                                   </>
                                )}
                             </SelectGroup>
                          </SelectContent>
                       </Select>
                  </div>

                  {/* Notes */}
                  <div>
                      <label className="block text-sm font-medium mb-1">
                         {t("task.notes")}
                         {(status === TaskStatus.COMPLETED || status === TaskStatus.RESCHEDULED) && <span className="text-red-600">*</span>}
                      </label>

                     {/* Previous notes history */}
                     {(() => {
                        if (editData?.status === TaskStatus.RESCHEDULED || editData?.isApproved === TaskApprovedStatus.RESCHEDULED) return null;
                        const allNotes: { text: string; addedAt?: string; type: number }[] = [
                           ...(editData?.notes || []),
                        ].filter(n => n.type !== TaskStatus.IN_PROGRESS);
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
                        maxFiles={5}
                        accept="image/*"
                        selectedFiles={images.map((img) => img.file)}
                        selectFileText={t("common.select_image")}
                        selectedFilesText={t("common.image_selected")}
                        fileTypeText={t("file.supported_png_jpg")}
                     />
                     {imageError && <p className="text-red-600 text-sm mt-1">{imageError}</p>}

                     {/* Existing uploaded images (hidden when completing task) */}
                     {status !== TaskStatus.COMPLETED && (() => {
                        if (editData?.status === TaskStatus.RESCHEDULED || editData?.isApproved === TaskApprovedStatus.RESCHEDULED) return null;
                        const existingDocs = (editData?.scheduledTaskDocuments || [])
                           .filter((doc: any) => !removedDocuments.includes(doc._id))
                           .map((doc: any) => ({
                              url: `${BASE_URL}/${doc.fileUrl}`,
                              id: doc._id
                           }));
                        const existingImages = (editData?.images || [])
                           .filter((imgUrl: string) => !removedImages.includes(imgUrl) && !existingDocs.some((d: any) => d.url.endsWith(imgUrl)))
                           .map((imgUrl: string) => ({ url: `${BASE_URL}/${imgUrl}`, imgUrl }));
                        const allExisting = [...existingDocs, ...existingImages];
                        return allExisting.length > 0 ? (
                           <div className="mt-3">
                              <p className="text-xs text-muted-foreground mb-2">
                                 {t("task.existing_images")}
                              </p>
                              <div className="flex flex-wrap gap-2">
                                 {allExisting.map((img: any, idx: number) => (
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
                        <div className="flex flex-wrap mt-2 gap-2">
                           {images.map((file: any, idx: number) => (
                              <div
                                 key={idx}
                                 className="relative w-24 h-24 border rounded overflow-hidden"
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
                     )}
                  </div>

                  {/* Hint messages */}
                  {status === TaskStatus.PENDING && (
                     <p className="text-yellow-600 text-sm font-medium">
                        {t("task.please_change_status_to_save")}
                     </p>
                  )}
               </div>

               <div className="flex justify-end gap-2 px-6 py-4">
                  <Button type="button" variant="outline" onClick={close}>
                     {t("common.close")}
                  </Button>
                  <Button
                     type="submit"
                     disabled={btnLoading || !hasChanges || status === TaskStatus.PENDING}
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
