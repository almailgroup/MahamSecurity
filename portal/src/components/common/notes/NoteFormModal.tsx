"use client";

import { useEffect, useMemo, useState, useRef, type FormEvent } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { Loader } from "lucide-react";
import { toast } from "react-toastify";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import FileUploader from "@/components/ui/FileUploader";
import { cn } from "@/lib/utils";
import { addNoteApi, type AddNotePayload } from "@/actions/authAction";
import { UserType } from "@/actions/clientCommon";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { NoteFormModalValidationSchema } from "@/validation/validations";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import { mapUploadedDocumentsWithThumbnails } from "@/helpers/s3ThumbnailHelper";
import { deleteImageS3Bucket } from "@/aws/fileUpload";
import { IncidentReportFormDocuments } from "@/components/common/incident-report/incidentReportDocuments";

export const NOTE_FORM_ID = "note-form";

interface EditNoteData {
    _id: string;
    title: string;
    description: string;
    document?: any[];
}

interface NoteFormModalProps {
    open: boolean;
    close: () => void;
    noteApiUserType: number;
    siteId?: string;
    companyId?: string;
    userId: string;
    userType?: number;
    t: (key: string) => string;
    onSuccess: () => void;
    editNote?: EditNoteData | null;
}

const FIELD_ERROR_CLASS = "text-red-600 text-md mt-1";

const getAddButtonLabelKey = (noteApiUserType: number): string => {
    if (noteApiUserType === UserType.SITE_MANAGEMENT) return "notes.add_site_note";
    if (noteApiUserType === UserType.COMPANY) return "notes.add_company_note";
    if (noteApiUserType === UserType.ADMIN) return "notes.add_admin_note";
    return "notes.add_note";
};

const getEditButtonLabelKey = (noteApiUserType: number): string => {
    if (noteApiUserType === UserType.SITE_MANAGEMENT) return "notes.edit_site_note";
    if (noteApiUserType === UserType.COMPANY) return "notes.edit_company_note";
    if (noteApiUserType === UserType.ADMIN) return "notes.edit_admin_note";
    return "notes.edit_note";
};

// normalize existing document from API into form-compatible shape
const normalizeExistingDoc = (doc: any) => {
    const fileUrl = doc.fileUrl || doc.url || "";
    const resolvedPath = doc.path?.startsWith("http")
        ? doc.path
        : fileUrl
            ? fileUrl  // keep as S3 key, displayPath in IncidentReportFormDocuments handles BASE_URL prefix
            : "";
    return {
        _id: doc._id,
        name: doc.name || "",
        size: doc.size || doc.fileSize || 0,
        type: doc.fileType || (typeof doc.type === "string" ? doc.type : "") || "",
        path: resolvedPath,
        fileUrl: doc.fileUrl || doc.url || "",
        url: doc.url || doc.fileUrl || "",
        thumbnail: doc.thumbnail || "",
        originalPath: fileUrl || resolvedPath,
    };
};

export const NoteFormModal = ({
    open,
    close,
    noteApiUserType,
    siteId,
    companyId,
    userId,
    userType,
    t,
    onSuccess,
    editNote,
}: NoteFormModalProps) => {
    const [btnLoading, setBtnLoading] = useState(false);
    const isEditMode = Boolean(editNote?._id);
    const validationSchema = useMemo(() => NoteFormModalValidationSchema(t), [t]);
    const pendingDeletionsRef = useRef<string[]>([]);
    const newlyUploadedFilesRef = useRef<string[]>([]);

    useEffect(() => {
        if (!open) {
            pendingDeletionsRef.current = [];
            newlyUploadedFilesRef.current = [];
        }
    }, [open]);

    const formik = useFormik({
        initialValues: {
            title: "",
            description: "",
            document: [] as any[],
        },
        validate: createZodValidator(validationSchema),
        onSubmit: async (values, { resetForm }) => {
            setBtnLoading(true);

            try {
                // separate new files from already-uploaded ones
                const existingDocs = values.document.filter(
                    (item: any) => !(item.file instanceof File)
                );
                const newFiles = values.document
                    .filter((item: any) => item.file instanceof File)
                    .map((item: any) => item.file);

                let uploadedFileObjects: any[] = [];

                if (newFiles.length > 0) {
                    try {
                        const uploadedFiles = await uploadS3File(newFiles, "document");
                        const uploadedList = Array.isArray(uploadedFiles)
                            ? uploadedFiles
                            : uploadedFiles
                              ? [{ path: uploadedFiles }]
                              : [];
                        const withThumbs = await mapUploadedDocumentsWithThumbnails(
                            newFiles,
                            uploadedList
                        );
                        uploadedFileObjects = withThumbs.map((doc) => {
                            newlyUploadedFilesRef.current.push(doc.path);
                            return {
                                name: doc.name,
                                description: "",
                                type: doc.type,
                                fileUrl: doc.path,
                                url: doc.path,
                                path: doc.path,
                                size: doc.size,
                                thumbnail: doc.thumbnail || "",
                            };
                        });
                    } catch (uploadError: any) {
                        toast.error(uploadError.message || t("common.failed_to_upload"));
                        setBtnLoading(false);
                        return;
                    }
                }

                // merge existing + newly uploaded docs
                const allDocuments = [
                    ...existingDocs.map((d: any) => ({
                        _id: d._id,
                        name: d.name,
                        description: "",
                        type: d.type,
                        fileUrl: d.fileUrl || d.url || d.path,
                        url: d.url || d.fileUrl || d.path,
                        path: d.path || d.fileUrl || d.url,
                        size: d.size,
                        thumbnail: d.thumbnail || "",
                    })),
                    ...uploadedFileObjects,
                ];

                const payload: AddNotePayload = {
                    title: values.title.trim(),
                    description: values.description.trim(),
                    noteType: noteApiUserType,
                    createdByType: userType ?? UserType.COMPANY,
                    createdById: userId,
                    document: allDocuments,
                    isDeleted: 0,
                    ...(siteId ? { siteId } : {}),
                    ...(companyId ? { companyId } : {}),
                    // noteId pass only for edit - server updates existing record
                    ...(isEditMode && editNote?._id ? { noteId: editNote._id } : {}),
                };

                const response = await addNoteApi(payload);

                if (response?.status === 2) {
                    handleApiError(response);
                    setBtnLoading(false);
                    if (newlyUploadedFilesRef.current.length > 0) {
                        await Promise.all(
                            newlyUploadedFilesRef.current.map(async (fileKey) => {
                                try {
                                    await deleteImageS3Bucket({ fileKey });
                                } catch (e) {
                                    console.error("Failed to delete orphaned file from S3:", e);
                                }
                            })
                        );
                        newlyUploadedFilesRef.current = [];
                    }
                    return;
                }

                if (pendingDeletionsRef.current.length > 0) {
                    await Promise.all(
                        pendingDeletionsRef.current.map(async (fileKey) => {
                            try {
                                await deleteImageS3Bucket({ fileKey });
                            } catch (e) {
                                console.error("Failed to delete from S3:", e);
                            }
                        })
                    );
                    pendingDeletionsRef.current = [];
                }

                toast.success(isEditMode ? t("notes.edit_success") : t("notes.add_success"));
                resetForm();
                onSuccess();
                close();
            } finally {
                setBtnLoading(false);
            }
        },
    });

    // populate form when editNote changes
    useEffect(() => {
        if (open && editNote) {
            formik.setValues({
                title: editNote.title || "",
                description: editNote.description || "",
                document: (editNote.document || []).map(normalizeExistingDoc),
            });
        } else if (!open) {
            formik.resetForm();
        }
    }, [open, editNote]);

    const handleFileChange = (files: File[]) => {
        if (files.length === 0) return;

        const selectedFiles = formik.values.document || [];
        const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp", "application/pdf"];

        if (files.length + selectedFiles.length > 5) {
            toast.error(t("leave.max_file_limit"));
            return;
        }

        const hasInvalidType = files.some((file) => !allowedTypes.includes(file.type));
        if (hasInvalidType) {
            toast.error(t("guard_module.invalid_file_type"));
            return;
        }

        const maxFileSize = 5 * 1024 * 1024;
        const hasOversizedFile = files.some((file) => file.size > maxFileSize);
        if (hasOversizedFile) {
            toast.error(t("common.file_too_large"));
            return;
        }

        const uploadedDocs = files.map((file: File) => {
            const previewPath = URL.createObjectURL(file);
            const isImage =
                file.type.startsWith("image/") || /\.(png|jpe?g|webp)$/i.test(file.name);
            return {
                file,
                name: file.name,
                size: file.size,
                type: file.type,
                path: previewPath,
                thumbnail: isImage ? previewPath : null,
            };
        });

        formik.setFieldValue("document", [...selectedFiles, ...uploadedDocs]);
    };

    const handleRemoveImage = (removeIndex: number) => {
        const removedItem = formik.values.document[removeIndex];
        if (removedItem && (removedItem.fileUrl || removedItem.url)) {
            const fileKey = removedItem.fileUrl || removedItem.url;
            if (fileKey && !fileKey.startsWith("blob:")) {
                pendingDeletionsRef.current.push(fileKey);
            }
        }
        const updatedDocs = formik.values.document.filter((_: any, index: number) => index !== removeIndex);
        formik.setFieldValue("document", updatedDocs);
    };

    const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        formik.handleSubmit();
    };

    if (!open) {
        return null;
    }

    const titleKey = isEditMode
        ? getEditButtonLabelKey(noteApiUserType)
        : getAddButtonLabelKey(noteApiUserType);

    return (
        <Dialog open={open} onOpenChange={close}>
            <DialogContent className="max-h-[100dvh] sm:max-h-[90vh] flex flex-col overflow-hidden p-0 sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>{t(titleKey)}</DialogTitle>
                </DialogHeader>

                <div className="overflow-y-auto flex-1 px-4 pb-4 pt-3 custom-scrollbar">
                    <FormikProvider value={formik}>
                        <form id={NOTE_FORM_ID} onSubmit={handleFormSubmit} className="space-y-4">
                            <div>
                                <label className="text-sm font-medium text-foreground">
                                    {t("notes.title")}{" "}
                                    <span className="text-red-600">*</span>
                                </label>
                                <Input
                                    name="title"
                                    value={formik.values.title}
                                    onChange={formik.handleChange}
                                    onBlur={formik.handleBlur}
                                    placeholder={t("notes.enter_title")}
                                    className="mt-1"
                                />
                                <ErrorMessage name="title" component="div" className={FIELD_ERROR_CLASS} />
                            </div>

                            <div>
                                <label className="text-sm font-medium text-foreground">
                                    {t("notes.description")}{" "}
                                    <span className="text-red-600">*</span>
                                </label>
                                <Textarea
                                    name="description"
                                    value={formik.values.description}
                                    onChange={formik.handleChange}
                                    onBlur={formik.handleBlur}
                                    placeholder={t("notes.enter_description")}
                                    className="mt-1 min-h-[120px]"
                                />
                                <ErrorMessage name="description" component="div" className={FIELD_ERROR_CLASS} />
                            </div>

                            <div>
                                <label className="block text-sm font-medium mb-2">
                                    {t("incident_report.documents_attachments")}
                                </label>
                                <div className={cn(formik.values.document.length > 0 && "border rounded-md")}>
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
                                        className={cn("my-custom", formik.values.document.length > 0 && "border-none")}
                                        selectedFiles={formik.values.document}
                                        selectFileText={t("common.select_image")}
                                        selectedFilesText={t("common.image_selected")}
                                        fileTypeText={t("common.supported_guard_file_types")}
                                    />

                                    <IncidentReportFormDocuments
                                        documents={formik.values.document}
                                        onRemove={handleRemoveImage}
                                        t={t}
                                    />
                                </div>
                            </div>
                        </form>
                    </FormikProvider>
                </div>

                <div className="shrink-0 border-t bg-white dark:bg-background px-4 py-4">
                    <Button
                        type="submit"
                        form={NOTE_FORM_ID}
                        disabled={btnLoading || formik.isSubmitting}
                        className="w-full font-bold bg-zinc-800 hover:bg-zinc-800/90 text-white dark:bg-zinc-700 dark:hover:bg-zinc-700/90"
                    >
                        {btnLoading || formik.isSubmitting ? (
                            <>
                                <Loader className="w-4 h-4 animate-spin mr-2" />
                                {t("common.submit")}
                            </>
                        ) : (
                            t(titleKey)
                        )}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
};
