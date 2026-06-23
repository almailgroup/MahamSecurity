"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { Loader, ChevronLeft } from "lucide-react";
import { toast } from "react-toastify";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import FileUploader from "@/components/ui/FileUploader";
import { cn } from "@/lib/utils";
import { addNoteApi } from "@/actions/authAction";
import { UserType } from "@/actions/clientCommon";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { EmployeeNoteValidationSchema } from "@/validation/validations";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import { IncidentReportFormDocuments } from "@/components/common/incident-report/incidentReportDocuments";

export const NOTE_FORM_ID = "note-form";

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
}

const FIELD_ERROR_CLASS = "text-red-600 text-md mt-1";

const getAddButtonLabelKey = (noteApiUserType: number): string => {
    if (noteApiUserType === UserType.SITES) return "notes.add_site_note";
    if (noteApiUserType === UserType.COMPANY) return "notes.add_company_note";
    if (noteApiUserType === UserType.ADMIN) return "notes.add_admin_note";
    return "notes.add_note";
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
}: NoteFormModalProps) => {
    const [btnLoading, setBtnLoading] = useState(false);
    const validationSchema = useMemo(() => EmployeeNoteValidationSchema(t), [t]);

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
                let uploadedFileObjects: any[] = [];
                const newFiles = values.document.filter((item: any) => item.file && item.file instanceof File);
                const filesToUpload = newFiles.map((item: any) => item.file);

                if (filesToUpload.length > 0) {
                    try {
                        const uploadedFiles = await uploadS3File(filesToUpload, "document");
                        uploadedFileObjects = uploadedFiles.map((uploaded: any, index: number) => ({
                            name: filesToUpload[index].name,
                            description: "",
                            type: filesToUpload[index].type,
                            fileUrl: uploaded.path,
                            url: uploaded.path,
                            size: filesToUpload[index].size,
                        }));
                    } catch (uploadError: any) {
                        toast.error(uploadError.message || t("common.failed_to_upload"));
                        setBtnLoading(false);
                        return;
                    }
                }

                const payload = {
                    title: values.title.trim(),
                    description: values.description.trim(),
                    noteType: noteApiUserType,
                    createdByType: userType ?? UserType.COMPANY,
                    createdById: userId,
                    document: uploadedFileObjects,
                    isDeleted: 0,
                    ...(siteId ? { siteId } : {}),
                    ...(companyId ? { companyId } : {}),
                };

                const response = await addNoteApi(payload);

                if (response?.status === 2) {
                    handleApiError(response);
                    setBtnLoading(false);
                    return;
                }

                toast.success(t("notes.add_success"));
                resetForm();
                onSuccess();
                close();
            } finally {
                setBtnLoading(false);
            }
        },
    });

    useEffect(() => {
        if (!open) {
            formik.resetForm();
        }
    }, [open]);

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

        const uploadedDocs = files.map((file: File) => ({
            file,
            name: file.name,
            size: file.size,
            type: file.type,
            path: URL.createObjectURL(file),
            thumbnail: null,
        }));

        formik.setFieldValue("document", [...selectedFiles, ...uploadedDocs]);
    };

    const handleRemoveImage = (removeIndex: number) => {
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

    return (
        <Dialog open={open} onOpenChange={close}>
            <DialogContent className="max-h-[100dvh] sm:max-h-[90vh] flex flex-col overflow-hidden p-0 sm:max-w-lg">
                <div className="flex items-center justify-between px-4 py-4 bg-white dark:bg-background border-b shrink-0">
                    <Button variant="ghost" size="icon-sm" onClick={close} className="-ml-1">
                        <ChevronLeft size={20} />
                    </Button>
                    <span className="font-bold text-lg">{t(getAddButtonLabelKey(noteApiUserType))}</span>
                    <div className="w-8" />
                </div>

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
                                        accept="image/*,.pdf"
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
                            t(getAddButtonLabelKey(noteApiUserType))
                        )}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
};
