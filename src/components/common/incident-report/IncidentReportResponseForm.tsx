"use client";

import { useMemo, useState } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation } from "react-query";
import { Loader } from "lucide-react";
import { toast } from "react-toastify";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import FileUploader from "@/components/ui/FileUploader";
import { cn } from "@/lib/utils";
import IncidentReportFormDocuments from "./IncidentReportFormDocuments";
import {
    addIncidentReportResponseApi,
    updateIncidentReportResponseApi,
} from "@/actions/incidentReportAction";
import type {
    AddIncidentReportResponsePayload,
    IncidentActionStatus,
    IncidentReportResponse,
} from "@/actions/incidentReportTypes";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { IncidentReportResponseValidationSchema } from "@/validation/validations";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import { isIncidentResponseStatusRevertToPending } from "@/actions/incidentReportPermissions";
import { resolveIncidentReportMutationErrorMessage } from "./incidentReportMutationErrors";
import {
    getIncidentActionOptionsForResponse,
    hasIncidentReportResponse,
    resolveIncidentReportResponseStatusValue,
} from "./incidentReportStatus";

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

const formatResponseDocuments = (documents?: IncidentReportResponse["document"]) => {
    if (!documents?.length) {
        return [];
    }

    return documents.map((doc: any) => {
        if (typeof doc === "string") {
            return {
                path: `${BASE_URL}/${doc}`,
                name: doc.split("/").pop() || doc,
                url: doc,
            };
        }

        const fileKey = doc.url || doc.fileUrl || doc.path;
        return {
            path: fileKey?.startsWith("http") ? fileKey : `${BASE_URL}/${fileKey}`,
            name: doc.name,
            _id: doc._id,
            url: fileKey,
            type: doc.type || doc.fileType,
        };
    });
};

interface IncidentReportResponseFormProps {
    incidentReportId: string;
    isSiteContext: boolean;
    responseData?: IncidentReportResponse;
    t: (key: string) => string;
    onSuccess: () => void;
}

const IncidentReportResponseForm = ({
    incidentReportId,
    isSiteContext,
    responseData,
    t,
    onSuccess,
}: IncidentReportResponseFormProps) => {
    const [btnLoading, setBtnLoading] = useState(false);
    const isEditing = hasIncidentReportResponse(responseData);

    const { mutateAsync: submitAddResponseApi } = useMutation(
        async (data: AddIncidentReportResponsePayload) => addIncidentReportResponseApi(data, isSiteContext)
    );

    const { mutateAsync: submitUpdateResponseApi } = useMutation(
        async (data: AddIncidentReportResponsePayload) => updateIncidentReportResponseApi(data, isSiteContext)
    );

    const initialValues = useMemo(
        () => ({
            action: resolveIncidentReportResponseStatusValue(responseData),
            response: responseData?.response || "",
            document: formatResponseDocuments(responseData?.document),
            removeDocument: [] as string[],
        }),
        [responseData]
    );

    const formik = useFormik({
        enableReinitialize: true,
        initialValues,
        validateOnBlur: false,
        validate: createZodValidator(IncidentReportResponseValidationSchema(t)),
        onSubmit: async (values) => {
            if (
                isEditing &&
                isIncidentResponseStatusRevertToPending(responseData?.action, values.action)
            ) {
                toast.error(t("incident_report.status_revert_blocked"));
                return;
            }

            setBtnLoading(true);

            try {
                let uploadedFileObjects: any[] = [];
                const newFiles = values.document.filter((item: any) => item.file && item.file instanceof File);
                const existingFiles = values.document.filter(
                    (item: any) => !(item.file && item.file instanceof File)
                );
                const filesToUpload = newFiles.map((item: any) => item.file);

                if (filesToUpload.length > 0) {
                    try {
                        const uploadedFiles = await uploadS3File(filesToUpload, "document");

                        uploadedFileObjects = uploadedFiles.map((uploaded: any, index: number) => ({
                            name: filesToUpload[index].name,
                            size: filesToUpload[index].size,
                            type: filesToUpload[index].type,
                            url: uploaded.path,
                        }));
                    } catch (uploadError: any) {
                        toast.error(uploadError.message || t("common.failed_to_upload"));
                        setBtnLoading(false);
                        return;
                    }
                }

                const formattedExistingFiles = existingFiles
                    .map((file: any) => {
                        const rawUrl =
                            file.url ||
                            file.fileUrl ||
                            (file.path && !file.path.startsWith("blob:")
                                ? file.path.replace(`${BASE_URL}/`, "")
                                : "");

                        return {
                            name: file.name,
                            size: file.size,
                            type: file.type,
                            url: rawUrl,
                            ...(file._id ? { _id: file._id } : {}),
                        };
                    })
                    .filter((file) => Boolean(file.url));

                const combinedDocuments = [...formattedExistingFiles, ...uploadedFileObjects];

                const payload: AddIncidentReportResponsePayload = {
                    incidentReportId,
                    action: values.action as IncidentActionStatus,
                    response: values.response.trim(),
                    document: combinedDocuments,
                    removeDocument: values.removeDocument,
                };

                const data = isEditing
                    ? await submitUpdateResponseApi(payload)
                    : await submitAddResponseApi(payload);

                if (data?.status === 2) {
                    toast.error(resolveIncidentReportMutationErrorMessage(data, t, "response"));
                    handleApiError(data?.error, setFieldError);
                    setBtnLoading(false);
                    return;
                }

                toast.success(
                    data?.message ||
                        (isEditing
                            ? t("incident_report.response_updated_success")
                            : t("incident_report.response_added_success"))
                );
                onSuccess();
            } catch (error) {
                console.error("Error submitting incident report response", error);
            } finally {
                setBtnLoading(false);
            }
        },
    });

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

        formik.setFieldValue("document", [...(formik.values.document || []), ...uploadedDocs]);
    };

    const handleRemoveImage = (removeIndex: number) => {
        const removedItem = formik.values.document[removeIndex];

        if (removedItem?._id) {
            formik.setFieldValue("removeDocument", [
                ...(formik.values.removeDocument || []),
                removedItem._id,
            ]);
        }

        const updatedDocs = formik.values.document.filter((_: any, index: number) => index !== removeIndex);
        formik.setFieldValue("document", updatedDocs);
    };

    const { handleSubmit, getFieldProps, setFieldError, setFieldValue, values } = formik;
    const actionOptions = getIncidentActionOptionsForResponse(t, responseData, values.action);

    return (
        <FormikProvider value={formik}>
            <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                    <label htmlFor="action" className="block text-sm font-medium mb-1">
                        {t("incident_report.action")}
                        <span className="text-red-600">*</span>
                    </label>
                    <Select value={values.action} onValueChange={(value) => setFieldValue("action", value)}>
                        <SelectTrigger className="input-class h-10 text-sm">
                            <SelectValue placeholder={t("incident_report.select_action")} />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                {actionOptions.map((option) => (
                                    <SelectItem
                                        key={option.value}
                                        value={option.value}
                                        disabled={option.disabled}
                                    >
                                        {option.label}
                                    </SelectItem>
                                ))}
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                    <ErrorMessage name="action" component="span" className="pt-1 text-red-600 text-sm" />
                </div>

                <div>
                    <label htmlFor="response" className="block text-sm font-medium mb-1">
                        {t("incident_report.response")}
                        <span className="text-red-600">*</span>
                    </label>
                    <Textarea
                        id="response"
                        placeholder={t("incident_report.enter_response")}
                        rows={4}
                        {...getFieldProps("response")}
                    />
                    <ErrorMessage name="response" component="span" className="pt-1 text-red-600 text-sm" />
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
                            selectedFiles={values.document}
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

                <Button type="submit" disabled={btnLoading} className="w-full">
                    {btnLoading ? (
                        <>
                            <Loader className="w-4 h-4 animate-spin mr-2" />
                            {isEditing ? t("common.update") : t("common.submit")}
                        </>
                    ) : isEditing ? (
                        t("incident_report.update_response")
                    ) : (
                        t("incident_report.add_response")
                    )}
                </Button>
            </form>
        </FormikProvider>
    );
};

export default IncidentReportResponseForm;
