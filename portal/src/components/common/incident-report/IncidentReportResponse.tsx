"use client";

import { useMemo, useState } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation } from "react-query";
import { Loader } from "lucide-react";
import { toast } from "react-toastify";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
import {
    addIncidentReportResponseApi,
    updateIncidentReportResponseApi,
} from "@/actions/incidentReportAction";
import type {
    AddIncidentReportResponsePayload,
    IncidentActionStatus,
    IncidentReportPayload,
    IncidentReportResponse,
} from "@/actions/incidentReportTypes";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { IncidentReportResponseValidationSchema } from "@/validation/validations";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import { mapUploadedDocumentsWithThumbnails } from "@/helpers/s3ThumbnailHelper";
import { isIncidentResponseStatusRevertToPending } from "@/actions/incidentReportPermissions";
import {
    buildIncidentReportResponseDocumentPayload,
    formatIncidentReportResponseDocuments,
    getIncidentReportResponseTitle,
    resolveIncidentReportResponse,
    resolveAllIncidentReportResponses,
    type IncidentReportResponseOwner,
} from "@/lib/incidentReportResponseModel";
import { resolveIncidentReportMutationErrorMessage } from "./incidentReportMutationErrors";
import {
    getIncidentActionOptionsForResponse,
    getIncidentReportActionLabel,
    hasIncidentReportResponse,
    isIncidentReportClosedByCompany,
    resolveIncidentReportResponseStatusValue,
} from "./incidentReportStatus";
import {
    IncidentReportDetailRow,
    IncidentReportFormDocuments,
    IncidentReportViewAttachments,
} from "./incidentReportDocuments";

interface IncidentReportResponseProps {
    open: boolean;
    close: () => void;
    report: IncidentReportPayload | null;
    responseOwner: IncidentReportResponseOwner;
    userType?: number;
    t: (key: string) => string;
    onSuccess: () => void;
}

const ResponseReadOnlySection = ({
    response,
    t,
}: {
    response?: IncidentReportResponse;
    t: (key: string) => string;
}) => {
    const actionLabel =
        response?.action === undefined || response?.action === null || response?.action === ""
            ? "-"
            : getIncidentReportActionLabel(response.action, t);
    const responseText = response?.response?.trim() || "-";

    return (
        <>
            <IncidentReportDetailRow label={t("incident_report.action")}>{actionLabel}</IncidentReportDetailRow>
            <IncidentReportDetailRow label={t("incident_report.response")}>{responseText}</IncidentReportDetailRow>
            <div className="pt-3">
                <p className="text-sm font-medium text-muted-foreground mb-2">
                    {t("incident_report.documents_attachments")}
                </p>
                <IncidentReportViewAttachments documents={response?.document} t={t} />
            </div>
        </>
    );
};

const IncidentReportResponseFormBody = ({
    incidentReportId,
    responseData,
    responseOwner,
    t,
    onSuccess,
}: {
    incidentReportId: string;
    responseData?: IncidentReportResponse;
    responseOwner: IncidentReportResponseOwner;
    t: (key: string) => string;
    onSuccess: () => void;
}) => {
    const [btnLoading, setBtnLoading] = useState(false);
    const isEditing = hasIncidentReportResponse(responseData);

    const { mutateAsync: submitAddResponseApi } = useMutation(
        async (data: AddIncidentReportResponsePayload) =>
            addIncidentReportResponseApi(data, responseOwner)
    );

    const { mutateAsync: submitUpdateResponseApi } = useMutation(
        async (data: AddIncidentReportResponsePayload) =>
            updateIncidentReportResponseApi(data, responseOwner)
    );

    const initialValues = useMemo(
        () => ({
            // New response: leave action empty so Pending company status is not pre-filled as Under Investigation
            action: isEditing ? resolveIncidentReportResponseStatusValue(responseData) : "",
            response: isEditing ? responseData?.response || "" : "",
            document: isEditing
                ? formatIncidentReportResponseDocuments(responseData?.document)
                : [],
            removeDocument: [] as string[],
        }),
        [responseData, isEditing]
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
                const { newFiles, formattedExistingFiles } = buildIncidentReportResponseDocumentPayload(
                    values.document
                );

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
                        uploadedFileObjects = withThumbs.map((doc) => ({
                            name: doc.name,
                            description: "",
                            type: doc.type,
                            fileUrl: doc.path,
                            url: doc.path,
                            path: doc.path,
                            size: doc.size,
                            thumbnail: doc.thumbnail || "",
                        }));
                    } catch (uploadError: any) {
                        toast.error(uploadError.message || t("common.failed_to_upload"));
                        setBtnLoading(false);
                        return;
                    }
                }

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
                    const errorMessage = resolveIncidentReportMutationErrorMessage(data, t, "response");
                    // Duplicate toast prevent - same toastId as frontend check
                    toast.error(errorMessage, {
                        toastId: "incident-report-closed",
                    });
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
                    <Select
                        value={values.action || undefined}
                        onValueChange={(value) => setFieldValue("action", value)}
                    >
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
                            accept={{
                                "image/png": [".png"],
                                "image/jpeg": [".jpg", ".jpeg"],
                                "image/webp": [".webp"],
                                "application/pdf": [".pdf"],
                            }}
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

const IncidentReportResponse = ({
    open,
    close,
    report,
    responseOwner,
    userType,
    t,
    onSuccess,
}: IncidentReportResponseProps) => {
    if (!open || !report) return null;

    // Strictly this owner's responses only — company modal never loads siteResponse.
    const allResponses = resolveAllIncidentReportResponses(report, responseOwner).filter((item) =>
        hasIncidentReportResponse(item)
    );
    const responseData = allResponses.length > 0 ? allResponses[allResponses.length - 1] : undefined;
    const previousResponses = allResponses.length > 1 ? allResponses.slice(0, -1) : [];
    const isClosedByCompany = isIncidentReportClosedByCompany(report);
    const hasResponse = hasIncidentReportResponse(responseData);
    const modalTitle = getIncidentReportResponseTitle(t, responseOwner, userType);

    const handleSuccess = () => {
        onSuccess();
        close();
    };

    return (
        <Dialog open={open} onOpenChange={close}>
            <DialogContent className="max-h-[100dvh] sm:max-h-[90vh] flex flex-col overflow-hidden p-0 sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>{modalTitle || t("incident_report.response_details")}</DialogTitle>
                </DialogHeader>

                <div className="overflow-y-auto flex-1 px-4 pb-4 pt-3 custom-scrollbar">
                    {/* Previous responses history */}
                    {previousResponses.length > 0 && (
                        <div className="mb-4 space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                {t("incident_report.previous_responses") || "Previous Responses"}
                            </p>
                            {previousResponses.map((resp, idx) => (
                                <div key={resp._id || idx} className="flex items-center gap-3 py-2 px-3 rounded-lg bg-muted/40 border border-border/50">
                                    <span className="flex-shrink-0 text-xs font-medium text-muted-foreground w-4 text-center">{idx + 1}</span>
                                    <span className="text-xs font-semibold text-foreground">
                                        {resp.action
                                            ? getIncidentReportActionLabel(resp.action, t)
                                            : t("incident_report.status_pending")}
                                    </span>
                                    {resp.response?.trim() && (
                                        <>
                                            <span className="text-muted-foreground">·</span>
                                            <span className="text-xs text-muted-foreground truncate flex-1">{resp.response.trim()}</span>
                                        </>
                                    )}
                                </div>
                            ))}
                            <div className="border-t border-border/50 mt-3" />
                        </div>
                    )}

                    {isClosedByCompany ? (
                        <>
                            <p className="text-sm text-muted-foreground mb-4">
                                {t("incident_report.closed_by_company_no_response")}
                            </p>
                            {hasResponse ? (
                                <div className="pt-4 mt-2 border-t border-border/50">
                                    <ResponseReadOnlySection response={responseData} t={t} />
                                </div>
                            ) : null}
                        </>
                    ) : (
                        <IncidentReportResponseFormBody
                            key={`${report._id}-${responseOwner}`}
                            incidentReportId={report._id}
                            responseData={responseData}
                            responseOwner={responseOwner}
                            t={t}
                            onSuccess={handleSuccess}
                        />
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default IncidentReportResponse;
