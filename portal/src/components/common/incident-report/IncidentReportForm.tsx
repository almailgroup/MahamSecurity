"use client";

import { useEffect, useMemo, useState, useRef, type FormEvent } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery } from "react-query";
import { Loader } from "lucide-react";
import { toast } from "react-toastify";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import FileUploader from "@/components/ui/FileUploader";
import { cn } from "@/lib/utils";
import { GuardSearchSelect, type GuardOption } from "@/components/common/guard/GuardSearchSelect";
import { IncidentReportFormDocuments } from "./incidentReportDocuments";
import {
    addIncidentReportApi,
    updateIncidentReportApi,
} from "@/actions/incidentReportAction";
import { getActiveIncidentTypesApi } from "@/actions/incidentTypeAction";
import type {
    AddIncidentReportPayload,
    IncidentReportPayload,
    UpdateIncidentReportPayload,
} from "@/actions/incidentReportTypes";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { IncidentReportValidationSchema } from "@/validation/validations";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import { mapUploadedDocumentsWithThumbnails } from "@/helpers/s3ThumbnailHelper";
import { deleteImageS3Bucket } from "@/aws/fileUpload";
import { UserType } from "@/actions/clientCommon";
import {
    buildIncidentReportAddressPayload,
    buildIncidentReportLocationPayload,
    resolveIncidentReportAddressCoordinates,
    resolveIncidentReportAddressText,
} from "./incidentReportAddress";
import { canSiteUserMutateIncidentReport } from "@/actions/incidentReportPermissions";
import { resolveIncidentReportMutationErrorMessage } from "./incidentReportMutationErrors";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { useParams } from "next/navigation";
import { getLocalizedText } from "@/utils/multiLangUtils";
import { useAuthStore } from "@/hooks/useAuthStore";
import moment from "moment-timezone";
import { SingleDatePicker } from "@/components/ui/CustomDatePicker";
import {
    formatPickerDateAsYmd,
    getTimezoneTodayLocalDate,
    getTimezoneTodayYmd,
} from "@/helpers/timezoneHelper";

export const INCIDENT_REPORT_FORM_ID = "incident-report-form";

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

const formatReportDocuments = (documents?: IncidentReportPayload["document"]) => {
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
            fileUrl: fileKey,
            type: doc.type || doc.fileType,
            thumbnail: doc.thumbnail || "",
            originalPath: fileKey,
        };
    });
};

interface IncidentReportFormProps {
    editData?: IncidentReportPayload | null;
    siteId: string;
    companyId: string;
    companyName: string;
    userId: string;
    guards: GuardOption[];
    guardsLoading?: boolean;
    t: (key: string) => string;
    onSuccess: () => void;
    formId?: string;
    hideSubmitButton?: boolean;
    onSubmitStateChange?: (state: {
        btnLoading: boolean;
        isSubmitDisabled: boolean;
        isEditing: boolean;
    }) => void;
}

const resolveEditGuardId = (editData?: IncidentReportPayload | null) =>
    editData?.guardId || editData?.guard?._id || editData?.user?._id || "";

const resolveCompanyZone = (timezone?: string | null) =>
    timezone && moment.tz.zone(timezone) ? timezone : moment.tz.guess();

const splitIncidentDateTime = (value: string | undefined, timezone?: string | null) => {
    const zone = resolveCompanyZone(timezone);
    const parsed = value ? moment(value) : moment();
    const zoned = (parsed.isValid() ? parsed : moment()).tz(zone);
    return {
        incidentDate: zoned.format("YYYY-MM-DD"),
        incidentTime: zoned.format("HH:mm"),
    };
};

const resolveEditIncidentTypeId = (editData?: IncidentReportPayload | null) => {
    if (!editData?.incidentTypeId) return "";
    if (typeof editData.incidentTypeId === "string") return editData.incidentTypeId;
    return editData.incidentTypeId._id || "";
};

const INCIDENT_REPORT_FIELD_ERROR_CLASS = "text-red-600 text-md mt-1";

const IncidentReportForm = ({
    editData,
    siteId,
    companyId,
    companyName,
    userId,
    guards,
    guardsLoading = false,
    t,
    onSuccess,
    formId = INCIDENT_REPORT_FORM_ID,
    hideSubmitButton = false,
    onSubmitStateChange,
}: IncidentReportFormProps) => {
    const params = useParams() as { lng?: string };
    const lng = params?.lng || "en";
    const useStore = useAuthStore();
    const companyTimezone = useStore((state) => state.adminData?.attendanceTimezone) || "";
    const companyZone = resolveCompanyZone(companyTimezone);
    const [btnLoading, setBtnLoading] = useState(false);
    const [submitAttempted, setSubmitAttempted] = useState(false);
    const isEditing = Boolean(editData?._id);
    // Guard picker is optional/hidden — don't block submit on guardsLoading.
    const isSubmitDisabled = btnLoading || !companyId;
    const pendingDeletionsRef = useRef<string[]>([]);
    const newlyUploadedFilesRef = useRef<string[]>([]);

    useEffect(() => {
        onSubmitStateChange?.({
            btnLoading,
            isSubmitDisabled,
            isEditing,
        });
    }, [btnLoading, companyId, isEditing, isSubmitDisabled, onSubmitStateChange]);

    const editCoordinates = resolveIncidentReportAddressCoordinates(
        editData?.address,
        editData?.latitude,
        editData?.longitude
    );

    const { mutateAsync: submitAddReportApi } = useMutation(
        async (data: AddIncidentReportPayload) => addIncidentReportApi(data)
    );

    const { mutateAsync: submitUpdateReportApi } = useMutation(
        async (data: UpdateIncidentReportPayload) => updateIncidentReportApi(data)
    );

    const { data: incidentTypesResponse, isLoading: incidentTypesLoading } = useQuery(
        ["incidentTypesActive"],
        async () => {
            const response = await getActiveIncidentTypesApi();
            if (response?.status === 2) handleApiError(response);
            return response;
        },
        { refetchOnWindowFocus: false }
    );

    const incidentTypes = useMemo(() => {
        const rows = Array.isArray(incidentTypesResponse?.data) ? incidentTypesResponse.data : [];
        const editType = editData?.incidentTypeId;
        if (editType && typeof editType === "object" && editType._id) {
            const exists = rows.some((row: { _id: string }) => row._id === editType._id);
            if (!exists) {
                return [...rows, { _id: editType._id, title: editType.title || editType._id }];
            }
        }
        return rows;
    }, [incidentTypesResponse, editData]);

    const initialValues = useMemo(
        () => ({
            guardId: resolveEditGuardId(editData),
            incidentTypeId: resolveEditIncidentTypeId(editData),
            ...splitIncidentDateTime(editData?.incidentDate || editData?.createdAt, companyTimezone),
            subject: editData?.subject || editData?.title || "",
            description: editData?.description || "",
            address: resolveIncidentReportAddressText(editData?.address),
            latitude: editCoordinates.latitude,
            longitude: editCoordinates.longitude,
            document: formatReportDocuments(editData?.document),
            removeDocument: [] as string[],
        }),
        [editData, editCoordinates.latitude, editCoordinates.longitude, companyTimezone]
    );

    const formik = useFormik({
        enableReinitialize: true,
        initialValues,
        validateOnBlur: true,
        validateOnChange: submitAttempted,
        validate: createZodValidator(IncidentReportValidationSchema(t, companyTimezone)),
        onSubmit: async (values :any) => {
            if (!companyId) {
                toast.error(t("incident_report.missing_context"));
                return;
            }

            if (isEditing && editData && !canSiteUserMutateIncidentReport(editData)) {
                toast.error(t("incident_report.edit_delete_blocked_company_action"));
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
                        const uploadedList = Array.isArray(uploadedFiles)
                            ? uploadedFiles
                            : uploadedFiles
                              ? [{ path: uploadedFiles }]
                              : [];
                        const withThumbs = await mapUploadedDocumentsWithThumbnails(
                            filesToUpload,
                            uploadedList
                        );
                        uploadedFileObjects = withThumbs.map((doc) => {
                            newlyUploadedFilesRef.current.push(doc.path);
                            return {
                                name: doc.name,
                                description: "",
                                type: doc.type || "",
                                fileUrl: doc.path,
                                url: doc.path,
                                path: doc.path,
                                size: String(doc.size ?? ""),
                                thumbnail: doc.thumbnail || "",
                            };
                        });
                    } catch (uploadError: any) {
                        toast.error(uploadError.message || t("common.failed_to_upload"));
                        setBtnLoading(false);
                        return;
                    }
                }

                const formattedExistingFiles = existingFiles
                    .map((file: any) => {
                        const rawUrl =
                            file.fileUrl ||
                            file.url ||
                            (file.path && !file.path.startsWith("blob:")
                                ? file.path.replace(`${BASE_URL}/`, "")
                                : "");

                        return {
                            name: file.name || "",
                            description: file.description || "",
                            type:
                                (typeof file.fileType === "string" && file.fileType) ||
                                (typeof file.type === "string" && file.type) ||
                                "",
                            fileUrl: rawUrl,
                            url: rawUrl,
                            size: file.size != null ? String(file.size) : undefined,
                            thumbnail: file.thumbnail || "",
                            ...(file._id ? { _id: file._id } : {}),
                        };
                    })
                    .filter((file: any) => Boolean(file.fileUrl));

                const latitude = values.latitude.trim();
                const longitude = values.longitude.trim();
                const combinedDocuments = [...formattedExistingFiles, ...uploadedFileObjects];
                const addressPayload = buildIncidentReportAddressPayload({
                    fullAddress: values.address,
                    latitude,
                    longitude,
                    existingAddress: editData?.address,
                });
                const locationPayload = buildIncidentReportLocationPayload(latitude, longitude);
                const resolvedGuardId = values.guardId?.trim() || null;
                const incidentMoment = moment.tz(
                    `${values.incidentDate} ${values.incidentTime}`,
                    "YYYY-MM-DD HH:mm",
                    true,
                    companyZone
                );
                if (!incidentMoment.isValid()) {
                    toast.error(t("incident_report.date_time_invalid"));
                    setBtnLoading(false);
                    return;
                }
                if (incidentMoment.isAfter(moment.tz(companyZone))) {
                    toast.error(t("incident_report.date_time_future"));
                    setBtnLoading(false);
                    return;
                }
                const incidentDate = incidentMoment.toISOString();

                if (isEditing && editData?._id) {
                    const payload: UpdateIncidentReportPayload = {
                        incidentReportId: editData._id,
                        companyId,
                        guardId: resolvedGuardId,
                        createdByType: UserType.SITE_MANAGEMENT,
                        createdById: userId,
                        subject: values.subject.trim(),
                        description: values.description.trim(),
                        incidentTypeId: values.incidentTypeId.trim(),
                        incidentDate,
                        address: addressPayload,
                        location: locationPayload,
                        document: combinedDocuments,
                        removeDocument: values.removeDocument,
                        isDeleted: 0,
                    };

                    const data = await submitUpdateReportApi(payload);

                    if (data?.status === 2) {
                        handleApiError(data?.error, setFieldError);
                        const message = resolveIncidentReportMutationErrorMessage(data, t);
                        if (message && message !== t("common.failedToUpdate")) {
                            toast.error(message);
                        }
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

                    toast.success(data?.message || t("incident_report.update_success"));
                } else {
                    const payload: AddIncidentReportPayload = {
                        guardId: resolvedGuardId,
                        createdByType: UserType.SITE_MANAGEMENT,
                        createdById: userId,
                        subject: values.subject.trim(),
                        description: values.description.trim(),
                        incidentTypeId: values.incidentTypeId.trim(),
                        incidentDate,
                        address: addressPayload,
                        location: locationPayload,
                        siteId,
                        companyId,
                        document: combinedDocuments,
                        isDeleted: 0,
                    };

                    const data = await submitAddReportApi(payload);

                    if (data?.status === 2) {
                        handleApiError(data?.error, setFieldError);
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

                    toast.success(data?.message || t("incident_report.add_success"));
                }

                onSuccess();
            } catch (error) {
                console.error("Error submitting incident report", error);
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

        if (removedItem && (removedItem.fileUrl || removedItem.url)) {
            const fileKey = removedItem.fileUrl || removedItem.url;
            if (fileKey && !fileKey.startsWith("blob:")) {
                pendingDeletionsRef.current.push(fileKey);
            }
        }

        const updatedDocs = formik.values.document.filter((_: any, index: number) => index !== removeIndex);
        formik.setFieldValue("document", updatedDocs);
    };

    const { handleSubmit, getFieldProps, setFieldError, setFieldValue, setFieldTouched, setErrors, validateForm, values } =
        formik;

    const handleFormSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSubmitAttempted(true);

        const validationErrors = await validateForm();
        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            Object.keys(validationErrors).forEach((field) => {
                setFieldTouched(field, true, false);
            });
            return;
        }

        setSubmitAttempted(false);
        handleSubmit(event);
    };

    return (
        <FormikProvider value={formik}>
            <form id={formId} onSubmit={handleFormSubmit} className="space-y-5">
                {/* <div>
                    <label htmlFor="guardId" className="block text-sm font-medium mb-1">
                        {t("guard_module.guard_name")}
                        <span className="text-muted-foreground font-normal">
                            {" "}
                            ({t("incident_report.guard_optional")})
                        </span>
                    </label>
                    <GuardSearchSelect
                        guards={guards}
                        value={values.guardId}
                        onChange={(value) => setFieldValue("guardId", value)}
                        placeholder={t("scheduling.select_guard")}
                        searchPlaceholder={t("guard_module.search_site_here")}
                        noResultsText={t("general_module.no_guards_found")}
                        isLoading={guardsLoading}
                        triggerClassName="input-class h-10 text-sm"
                    />
                    <ErrorMessage name="guardId" component="p" className={INCIDENT_REPORT_FIELD_ERROR_CLASS} />
                </div> */}

                <div>
                    <label htmlFor="incidentTypeId" className="block text-sm font-medium mb-1">
                        {t("incident_report.incident_type")}
                        <span className="text-red-600">*</span>
                    </label>
                    <Select
                        value={values.incidentTypeId || undefined}
                        onValueChange={(value) => {
                            setFieldValue("incidentTypeId", value);
                            setFieldTouched("incidentTypeId", true, false);
                        }}
                        disabled={incidentTypesLoading}
                    >
                        <SelectTrigger id="incidentTypeId" className="input-class h-10 text-sm">
                            <SelectValue placeholder={t("incident_report.select_incident_type")} />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                {incidentTypes.map((type: { _id: string; title: any }) => (
                                    <SelectItem key={type._id} value={type._id}>
                                        {getLocalizedText(type.title, lng)}
                                    </SelectItem>
                                ))}
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                    <ErrorMessage name="incidentTypeId" component="p" className={INCIDENT_REPORT_FIELD_ERROR_CLASS} />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                        <label htmlFor="incidentDate" className="block text-sm font-medium mb-1">
                            {t("incident_report.date")}
                            <span className="text-red-600">*</span>
                        </label>
                        <SingleDatePicker
                            date={values.incidentDate || undefined}
                            onDateChange={(date) => {
                                setFieldValue("incidentDate", date ? formatPickerDateAsYmd(date) ?? "" : "");
                                setFieldTouched("incidentDate", true, false);
                            }}
                            placeholder={t("incident_report.select_date")}
                            maxDate={getTimezoneTodayLocalDate(companyZone)}
                            today={getTimezoneTodayLocalDate(companyZone)}
                        />
                        <ErrorMessage name="incidentDate" component="p" className={INCIDENT_REPORT_FIELD_ERROR_CLASS} />
                    </div>
                    <div>
                        <label htmlFor="incidentTime" className="block text-sm font-medium mb-1">
                            {t("incident_report.time")}
                            <span className="text-red-600">*</span>
                        </label>
                        <Input
                            id="incidentTime"
                            type="time"
                            max={
                                values.incidentDate === getTimezoneTodayYmd(companyZone)
                                    ? moment.tz(companyZone).format("HH:mm")
                                    : undefined
                            }
                            {...getFieldProps("incidentTime")}
                        />
                        <ErrorMessage name="incidentTime" component="p" className={INCIDENT_REPORT_FIELD_ERROR_CLASS} />
                    </div>
                </div>

                <div>
                    <label htmlFor="subject" className="block text-sm font-medium mb-1">
                        {t("ticket.subject")}
                        <span className="text-red-600">*</span>
                    </label>
                    <Input
                        id="subject"
                        placeholder={t("ticket.subject")}
                        {...getFieldProps("subject")}
                    />
                    <ErrorMessage name="subject" component="p" className={INCIDENT_REPORT_FIELD_ERROR_CLASS} />
                </div>

                <div>
                    <label htmlFor="description" className="block text-sm font-medium mb-1">
                        {t("shifting.description")}
                        <span className="text-red-600">*</span>
                    </label>
                    <Textarea
                        id="description"
                        placeholder={t("shifting.description")}
                        rows={4}
                        {...getFieldProps("description")}
                    />
                    <ErrorMessage name="description" component="p" className={INCIDENT_REPORT_FIELD_ERROR_CLASS} />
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

                {/* <div>
                    <label htmlFor="address" className="block text-sm font-medium mb-1">
                        {t("site.full_address")}
                        <span className="text-red-600">*</span>
                    </label>
                    <Textarea
                        id="address"
                        placeholder={t("guard_module.enter_full_address")}
                        rows={2}
                        {...getFieldProps("address")}
                    />
                    <ErrorMessage name="address" component="p" className={INCIDENT_REPORT_FIELD_ERROR_CLASS} />
                </div> */}

                {/* <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                        <label htmlFor="latitude" className="block text-sm font-medium mb-1">
                            {t("site.latitude")}
                        </label>
                        <Input
                            id="latitude"
                            placeholder={t("site.enter_latitude")}
                            {...getFieldProps("latitude")}
                        />
                        <ErrorMessage name="latitude" component="p" className={INCIDENT_REPORT_FIELD_ERROR_CLASS} />
                    </div>
                    <div>
                        <label htmlFor="longitude" className="block text-sm font-medium mb-1">
                            {t("site.longitude")}
                        </label>
                        <Input
                            id="longitude"
                            placeholder={t("site.enter_longitude")}
                            {...getFieldProps("longitude")}
                        />
                        <ErrorMessage name="longitude" component="p" className={INCIDENT_REPORT_FIELD_ERROR_CLASS} />
                    </div>
                </div> */}

                {!hideSubmitButton && (
                    <Button
                        type="submit"
                        disabled={isSubmitDisabled}
                        className="w-full"
                    >
                        {btnLoading ? (
                            <>
                                <Loader className="w-4 h-4 animate-spin mr-2" />
                                {isEditing ? t("common.update") : t("common.submit")}
                            </>
                        ) : isEditing ? (
                            t("incident_report.update_report")
                        ) : (
                            t("common.submit")
                        )}
                    </Button>
                )}
            </form>
        </FormikProvider>
    );
};

interface IncidentReportFormModalProps {
    open: boolean;
    close: () => void;
    editData?: IncidentReportPayload | null;
    siteId: string;
    companyId: string;
    companyName: string;
    userId: string;
    guards: GuardOption[];
    guardsLoading?: boolean;
    t: (key: string) => string;
    onSuccess: () => void;
}

export const IncidentReportFormModal = ({
    open,
    close,
    editData,
    siteId,
    companyId,
    companyName,
    userId,
    guards,
    guardsLoading = false,
    t,
    onSuccess,
}: IncidentReportFormModalProps) => {
    const [submitState, setSubmitState] = useState({
        btnLoading: false,
        isSubmitDisabled: true,
        isEditing: Boolean(editData?._id),
    });

    if (!open) return null;

    const isEditing = Boolean(editData?._id);

    const handleSuccess = () => {
        onSuccess();
        close();
    };

    return (
        <Dialog open={open} onOpenChange={close}>
            <DialogContent className="max-h-[100dvh] sm:max-h-[90vh] flex flex-col overflow-hidden p-0 sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>
                        {isEditing ? t("incident_report.edit_report") : t("incident_report.add_report")}
                    </DialogTitle>
                </DialogHeader>

                <div className="overflow-y-auto flex-1 px-4 pb-4 pt-3 custom-scrollbar">
                    <IncidentReportForm
                        key={editData?._id || "new-incident-report"}
                        editData={editData}
                        siteId={siteId}
                        companyId={companyId}
                        companyName={companyName}
                        userId={userId}
                        guards={guards}
                        guardsLoading={guardsLoading}
                        t={t}
                        onSuccess={handleSuccess}
                        hideSubmitButton
                        onSubmitStateChange={setSubmitState}
                    />
                </div>

                <div className="shrink-0 border-t bg-white dark:bg-background px-4 py-4">
                    <Button
                        type="submit"
                        form={INCIDENT_REPORT_FORM_ID}
                        disabled={submitState.isSubmitDisabled || submitState.btnLoading}
                        className="w-full font-bold bg-zinc-800 hover:bg-zinc-800/90 text-white dark:bg-zinc-700 dark:hover:bg-zinc-700/90"
                    >
                        {submitState.btnLoading ? (
                            <>
                                <Loader className="w-4 h-4 animate-spin mr-2" />
                                {submitState.isEditing ? t("common.update") : t("common.submit")}
                            </>
                        ) : submitState.isEditing ? (
                            t("incident_report.update_report")
                        ) : (
                            t("incident_report.add_report")
                        )}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default IncidentReportForm;
