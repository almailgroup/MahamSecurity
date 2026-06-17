"use client";

import { useEffect, useState } from "react";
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
import {
    ALLOWED_INCIDENT_REPORT_DOCUMENT_TYPES,
    MAX_INCIDENT_REPORT_DOCUMENTS,
    MAX_INCIDENT_REPORT_FILE_SIZE,
    buildIncidentReportDocumentPayload,
    createIncidentReportDocumentPreviewItems,
    formatIncidentReportEditDocuments,
} from "./incidentReportDocuments";
import { getIncidentActionOptions, hasIncidentReportResponse } from "./incidentReportStatus";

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
    const actionOptions = getIncidentActionOptions(t);
    const isEditing = hasIncidentReportResponse(responseData);

    const { mutateAsync: submitAddResponseApi } = useMutation(
        async (data: AddIncidentReportResponsePayload) => addIncidentReportResponseApi(data, isSiteContext)
    );

    const { mutateAsync: submitUpdateResponseApi } = useMutation(
        async (data: AddIncidentReportResponsePayload) => updateIncidentReportResponseApi(data, isSiteContext)
    );

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            action: responseData?.action ? String(responseData.action) : "",
            response: responseData?.response || "",
            document: [] as any[],
            removeDocument: [] as string[],
        },
        validateOnBlur: false,
        validate: createZodValidator(IncidentReportResponseValidationSchema(t)),
        onSubmit: async (values) => {
            setBtnLoading(true);

            try {
                const { combinedDocuments, error: uploadError } = await buildIncidentReportDocumentPayload(
                    values.document,
                    t
                );

                if (uploadError) {
                    toast.error(uploadError);
                    setBtnLoading(false);
                    return;
                }

                const payload: AddIncidentReportResponsePayload = {
                    incidentReportId,
                    action: values.action as IncidentActionStatus,
                    response: values.response.trim(),
                    document: combinedDocuments as AddIncidentReportResponsePayload["document"],
                    removeDocument: values.removeDocument,
                };

                const data = isEditing
                    ? await submitUpdateResponseApi(payload)
                    : await submitAddResponseApi(payload);

                if (data?.status === 2) {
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

    useEffect(() => {
        if (responseData?.document && responseData.document.length > 0) {
            formik.setFieldValue("document", formatIncidentReportEditDocuments(responseData.document));
        }
    }, [responseData]);

    const handleFileChange = async (files: File[]) => {
        if (files.length === 0) return;

        const selectedFiles = formik.values.document || [];

        if (files.length + selectedFiles.length > MAX_INCIDENT_REPORT_DOCUMENTS) {
            toast.error(t("leave.max_file_limit"));
            return;
        }

        const hasInvalidType = files.some((file) => !ALLOWED_INCIDENT_REPORT_DOCUMENT_TYPES.includes(file.type));
        if (hasInvalidType) {
            toast.error(t("guard_module.invalid_file_type"));
            return;
        }

        const hasOversizedFile = files.some((file) => file.size > MAX_INCIDENT_REPORT_FILE_SIZE);
        if (hasOversizedFile) {
            toast.error(t("common.file_too_large"));
            return;
        }

        const uploadedDocs = createIncidentReportDocumentPreviewItems(files);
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
                                    <SelectItem key={option.value} value={option.value}>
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
                        t("incident_report.edit_response")
                    ) : (
                        t("incident_report.add_response")
                    )}
                </Button>
            </form>
        </FormikProvider>
    );
};

export default IncidentReportResponseForm;
