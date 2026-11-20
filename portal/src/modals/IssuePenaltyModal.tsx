"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PenaltyAmountInput } from "@/components/common/penalty/PenaltyAmountInput";
import { FC, useState, useEffect, useRef, useMemo } from "react";
import { useFormik, FormikProvider } from "formik";
import { useMutation, useQuery } from "react-query";
import { toast } from "react-toastify";
import { Loader, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { createPenaltyApi, getPenaltySalaryLimitApi } from "@/actions/penaltyAction";
import { getActivePenaltyOptionsApi } from "@/actions/penaltyOptionAction";
import { createPenaltyValidationSchema } from "@/validation/validations";
import { getGuardList } from "@/actions/authAction";
import { sitesList } from "@/actions/siteAction";
import { siteSupervisorList } from "@/actions/siteSupervisorAction";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectGroup } from "@/components/ui/select";
import { EmployeeSelectOption } from "@/components/common/EmployeeSelectOption";
import { AdvanceDatePicker } from "@/components/ui/AdvanceDatePicker";
import { useAuthStore } from "@/hooks/useAuthStore";
import {
    formatPickerDateAsYmd,
    getTimezoneTodayLocalDate,
    getTimezoneTodayYmd,
    parseYmdToLocalDate,
} from "@/helpers/timezoneHelper";
import moment from "moment-timezone";
import FileUploader from "@/components/ui/FileUploader";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import { generateThumbnailForUploadedPath } from "@/helpers/s3ThumbnailHelper";
import {
    getPenaltySalaryValidationError,
    PenaltySalaryLimit,
    sanitizePenaltyAmountInput,
} from "@/helpers/penaltyAmountInputHelper";
import type { FileRejection } from "react-dropzone";
import { useParams } from "next/navigation";
import { getLocalizedText } from "@/utils/multiLangUtils";
import { UserType } from "@/actions/clientCommon";

interface Props {
    open: boolean;
    close: () => void;
    guardData?: {
        _id: string;
        name: string;
        assignedSite?: {
            _id: string;
            name: string;
        } | null;
        siteName?: string | null;
    } | null;
    t: (key: string, options?: any) => string;
    onSuccess?: () => void;
    /** Prefill date (YYYY-MM-DD), e.g. incomplete task date for salary-month checks */
    defaultDate?: string | null;
    /** Link penalty to one incomplete scheduled task (one penalty per task). */
    scheduledTaskId?: string | null;
    /** Prefill Assignee Type from Penalties Employees / Site Supervisors tab */
    defaultAssigneeUserType?: number;
}

const resolveDefaultAssigneeUserType = (value?: number) =>
    value === UserType.SITE_SUPERVISOR ? UserType.SITE_SUPERVISOR : UserType.GUARD;

type AttachmentItem = {
    file?: File;
    name: string;
    size?: number;
    type?: string;
    path?: string;
    preview?: string;
};

type PenaltyOptionRow = {
    _id: string;
    title: any;
    amount?: number | null;
};

const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_SIZE = 5 * 1024 * 1024; // 5 MB

const isOtherPenaltyOption = (title: any): boolean => {
    const en = typeof title === "object" && title ? String(title.en || "") : String(title || "");
    return /^others?$/i.test(en.trim());
};

const IssuePenaltyModal: FC<Props> = ({
    open,
    close,
    guardData,
    t,
    onSuccess,
    defaultDate,
    scheduledTaskId,
    defaultAssigneeUserType,
}) => {
    const params = useParams() as { lng?: string };
    const lng = params?.lng || "en";
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone || "UTC";
    const isSiteManagementUser = Number(adminData?.userType) === UserType.SITE_MANAGEMENT;
    const ownSiteId = isSiteManagementUser ? String(adminData?._id || "") : "";
    const [btnLoading, setBtnLoading] = useState(false);
    const [siteManagementId, setSiteManagementId] = useState("");
    const [assigneeUserType, setAssigneeUserType] = useState(() =>
        resolveDefaultAssigneeUserType(defaultAssigneeUserType)
    );
    const [assigneeList, setAssigneeList] = useState<any[]>([]);
    const [isFetchingAssignees, setIsFetchingAssignees] = useState(false);
    const isSsAssignee = assigneeUserType === UserType.SITE_SUPERVISOR;
    const [sitePenaltyAmountStr, setSitePenaltyAmountStr] = useState("");
    const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
    const [salaryLimit, setSalaryLimit] = useState<PenaltySalaryLimit | null>(null);
    const salaryLimitRef = useRef<PenaltySalaryLimit | null>(null);
    salaryLimitRef.current = salaryLimit;

    const todayInCompanyTz = getTimezoneTodayLocalDate(companyTimezone);
    const todayYmdInCompanyTz = getTimezoneTodayYmd(companyTimezone);
    const resolvedDefaultDate =
        defaultDate && /^\d{4}-\d{2}-\d{2}$/.test(defaultDate) ? defaultDate : todayYmdInCompanyTz;
    const minPenaltyDateInCompanyTz =
        parseYmdToLocalDate(
            moment
                .tz(
                    companyTimezone && moment.tz.zone(companyTimezone)
                        ? companyTimezone
                        : moment.tz.guess()
                )
                .subtract(1, "month")
                .startOf("month")
                .format("YYYY-MM-DD")
        ) ?? todayInCompanyTz;

    const { data: penaltyOptionsResponse, isLoading: penaltyOptionsLoading } = useQuery(
        ["penaltyOptionsActive", open],
        async () => {
            const response = await getActivePenaltyOptionsApi(true);
            if (response?.status === 2) {
                handleApiError(response);
                return [];
            }
            return Array.isArray(response?.data) ? (response.data as PenaltyOptionRow[]) : [];
        },
        { enabled: open, refetchOnWindowFocus: false }
    );

    const penaltyOptions = penaltyOptionsResponse || [];

    const { data: siteManagementList = [] } = useQuery(
        ["issuePenaltySiteManagementList", open],
        async () => {
            const response = await sitesList({ isActive: "1", isPermission: true });
            if (response?.status === 2) {
                handleApiError(response);
                return [];
            }
            return Array.isArray(response?.data) ? response.data : [];
        },
        { enabled: open && !guardData && !isSiteManagementUser, refetchOnWindowFocus: false }
    );

    useEffect(() => {
        if (!open) {
            setAssigneeUserType(resolveDefaultAssigneeUserType(defaultAssigneeUserType));
            return;
        }
        if (ownSiteId) setSiteManagementId(ownSiteId);
    }, [open, defaultAssigneeUserType, ownSiteId]);

    useEffect(() => {
        if (!open || guardData) {
            setAssigneeList([]);
            return;
        }
        if (!siteManagementId) {
            setAssigneeList([]);
            setIsFetchingAssignees(false);
            return;
        }

        let cancelled = false;
        setIsFetchingAssignees(true);
        const fetchAssignees = isSsAssignee
            ? siteSupervisorList({
                  isActive: "1",
                  siteId: siteManagementId,
                  page: 1,
                  limit: 500,
                  isPermission: true,
              })
            : getGuardList({ isActive: "1", isPermission: true, siteId: siteManagementId });

        fetchAssignees
            .then((res) => {
                if (cancelled) return;
                setAssigneeList(Array.isArray(res?.data) ? res.data : []);
            })
            .finally(() => {
                if (!cancelled) setIsFetchingAssignees(false);
            });

        return () => {
            cancelled = true;
        };
    }, [open, guardData, siteManagementId, isSsAssignee]);

    const { mutateAsync: issuePenalty } = useMutation(
        async (data: {
            guardId: string;
            assigneeUserType?: number;
            siteManagementId?: string;
            comments: string;
            penaltyAmount: number;
            penaltyOptionId: string;
            date?: string;
            scheduledTaskId?: string;
            attachments?: {
                name: string;
                path: string;
                size?: number | null;
                type?: string | null;
                thumbnail?: string | null;
            }[];
        }) => {
            return await createPenaltyApi(data);
        },
        {
            onSuccess: (data) => {
                if (data?.status === 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    toast.success(data?.message || t("penalty.success_created"));
                    handleClose();
                    if (onSuccess) onSuccess();
                }
                setBtnLoading(false);
            },
            onError: () => {
                setBtnLoading(false);
            },
        }
    );

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            guardId: guardData?._id || "",
            penaltyOptionId: "",
            comments: "",
            sitePenaltyAmount: "" as any,
            date: resolvedDefaultDate,
        },
        validateOnBlur: true,
        validateOnChange: true,
        validate: (formValues) => {
            const selected = penaltyOptions.find((opt) => opt._id === formValues.penaltyOptionId);
            const requireComments = selected ? isOtherPenaltyOption(selected.title) : false;
            const limit = salaryLimitRef.current;
            const dynamicSchema = createPenaltyValidationSchema(
                t,
                companyTimezone,
                limit?.hasSalary ? limit.maxPenaltyAmount : null,
                {
                    requireComments,
                    // Task-linked penalty: date picker is hidden and date is not sent.
                    skipDateValidation: Boolean(scheduledTaskId),
                }
            );
            return createZodValidator(dynamicSchema)(formValues);
        },
        onSubmit: async (formValues) => {
            if (!formValues.guardId || !formValues.penaltyOptionId) return;

            const salaryError = getPenaltySalaryValidationError(
                Number(formValues.sitePenaltyAmount),
                salaryLimitRef.current,
                t
            );
            if (salaryError) {
                setFieldError("sitePenaltyAmount", salaryError);
                return;
            }

            setBtnLoading(true);
            try {
                let uploadedAttachments: {
                    name: string;
                    path: string;
                    size?: number | null;
                    type?: string | null;
                    thumbnail?: string | null;
                }[] = [];

                if (!scheduledTaskId && attachments.length > 0) {
                    const filesToUpload = attachments
                        .map((item) => item.file)
                        .filter((file): file is File => file instanceof File);

                    if (filesToUpload.length > 0) {
                        try {
                            const uploadedFiles = await uploadS3File(filesToUpload, "image");
                            uploadedAttachments = await Promise.all(
                                uploadedFiles.map(async (uploaded: any, index: number) => {
                                    const file = filesToUpload[index];
                                    const thumbnail = await generateThumbnailForUploadedPath(
                                        file,
                                        uploaded.path
                                    );
                                    return {
                                        name: file.name,
                                        path: uploaded.path,
                                        size: file.size,
                                        type: file.type,
                                        thumbnail: thumbnail || "",
                                    };
                                })
                            );
                        } catch (uploadError: any) {
                            toast.error(uploadError?.message || t("common.failed_to_upload"));
                            setBtnLoading(false);
                            return;
                        }
                    }
                }

                await issuePenalty({
                    guardId: formValues.guardId,
                    assigneeUserType,
                    ...(siteManagementId ? { siteManagementId } : {}),
                    comments: formValues.comments || "",
                    penaltyOptionId: formValues.penaltyOptionId,
                    penaltyAmount: Number(formValues.sitePenaltyAmount),
                    ...(scheduledTaskId
                        ? { scheduledTaskId }
                        : {
                              date: formValues.date || undefined,
                              ...(uploadedAttachments.length > 0
                                  ? { attachments: uploadedAttachments }
                                  : {}),
                          }),
                });
            } catch {
                setBtnLoading(false);
            }
        },
    });

    const clearAttachments = (items: AttachmentItem[] = attachments) => {
        items.forEach((item) => {
            if (item.preview) URL.revokeObjectURL(item.preview);
        });
        setAttachments([]);
    };

    const handleClose = () => {
        close();
        resetForm();
        setSiteManagementId("");
        setAssigneeList([]);
        setAssigneeUserType(resolveDefaultAssigneeUserType(defaultAssigneeUserType));
        setSitePenaltyAmountStr("");
        setSalaryLimit(null);
        clearAttachments();
        setBtnLoading(false);
    };

    const getGuardSiteManagementName = (person: any): string =>
        person?.siteDetails?.name ||
        person?.assignedSite?.name ||
        person?.siteName ||
        (Array.isArray(person?.sites)
            ? person.sites
                  .map((site: { name?: string }) => site?.name)
                  .filter(Boolean)
                  .join(", ")
            : "") ||
        "";

    const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values, validateField } = formik;

    const selectedPenaltyOption = useMemo(
        () => penaltyOptions.find((opt) => opt._id === values.penaltyOptionId) || null,
        [penaltyOptions, values.penaltyOptionId]
    );
    const commentsRequired = selectedPenaltyOption
        ? isOtherPenaltyOption(selectedPenaltyOption.title)
        : false;

    useEffect(() => {
        if (!open) return;
        setFieldValue("date", resolvedDefaultDate);
        setFieldValue("penaltyOptionId", "");
        setFieldValue("comments", "");
        setFieldValue("sitePenaltyAmount", "");
        setSitePenaltyAmountStr("");
        setSalaryLimit(null);
        clearAttachments();
    }, [open, resolvedDefaultDate, setFieldValue]);

    useEffect(() => {
        if (!open) return;
        const guardId = values.guardId;
        const date = values.date;
        if (!guardId) {
            setSalaryLimit(null);
            return;
        }

        let cancelled = false;
        getPenaltySalaryLimitApi(guardId, date || undefined).then((res) => {
            if (cancelled) return;
            if (res?.status === 2 || !res?.data) {
                setSalaryLimit(null);
                return;
            }
            setSalaryLimit(res.data as PenaltySalaryLimit);
        });

        return () => {
            cancelled = true;
        };
    }, [open, values.guardId, values.date]);

    useEffect(() => {
        if (!open || !salaryLimit) return;
        if (values.sitePenaltyAmount !== "" && values.sitePenaltyAmount != null) {
            validateField("sitePenaltyAmount");
        }
    }, [open, salaryLimit, validateField, values.sitePenaltyAmount]);

    useHeadlessDialogEscapeClose(open, handleClose);

    const handlePenaltyOptionChange = async (optionId: string) => {
        const selected = penaltyOptions.find((opt) => opt._id === optionId);
        const hasPresetAmount =
            !!(selected && selected.amount != null && Number(selected.amount) > 0);
        const nextAmount = hasPresetAmount ? Number(selected!.amount) : "";
        const nextAmountStr = hasPresetAmount ? Number(selected!.amount).toFixed(2) : "";

        setSitePenaltyAmountStr(nextAmountStr);
        await formik.setValues(
            {
                ...formik.values,
                penaltyOptionId: optionId,
                sitePenaltyAmount: nextAmount,
            },
            false
        );
        formik.setFieldTouched("penaltyOptionId", true, false);
        formik.setFieldTouched("sitePenaltyAmount", hasPresetAmount, false);
        formik.setFieldError("penaltyOptionId", undefined as any);
        await formik.validateForm();
    };

    const handleAttachmentChange = (files: File[]) => {
        if (!files?.length) return;
        const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
        if (attachments.length + files.length > MAX_ATTACHMENTS) {
            toast.error(t("penalty.attachments_max") || `You can upload up to ${MAX_ATTACHMENTS} images.`);
            return;
        }
        const invalidType = files.find((file) => !allowedTypes.includes(file.type));
        if (invalidType) {
            toast.error(t("penalty.attachments_invalid_type") || "Only image files (PNG, JPG, WEBP) are allowed.");
            return;
        }
        const oversized = files.find((file) => file.size > MAX_ATTACHMENT_SIZE);
        if (oversized) {
            toast.error(t("common.image_too_large") || "Each file must be under 5 MB.");
            return;
        }
        setAttachments((prev) => [
            ...prev,
            ...files.map((file) => ({
                file,
                name: file.name,
                size: file.size,
                type: file.type,
                preview: URL.createObjectURL(file),
            })),
        ]);
    };

    const handleAttachmentReject = (fileRejections: FileRejection[]) => {
        const codes = new Set(fileRejections.flatMap((rejection) => rejection.errors.map((error) => error.code)));
        if (codes.has("file-invalid-type")) {
            toast.error(t("penalty.attachments_invalid_type") || "Only image files (PNG, JPG, WEBP) are allowed.");
            return;
        }
        if (codes.has("file-too-large")) {
            toast.error(t("common.image_too_large") || "Each file must be under 5 MB.");
            return;
        }
        if (codes.has("too-many-files")) {
            toast.error(t("penalty.attachments_max") || `You can upload up to ${MAX_ATTACHMENTS} images.`);
        }
    };

    const handleRemoveAttachment = (index: number) => {
        setAttachments((prev) => {
            const removed = prev[index];
            if (removed?.preview) URL.revokeObjectURL(removed.preview);
            return prev.filter((_, i) => i !== index);
        });
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(v) => {
                if (!v) handleClose();
            }}
        >
            <DialogContent className="max-w-lg overflow-hidden">
                <DialogHeader>
                    <DialogTitle>
                        {scheduledTaskId
                            ? t("task.add_penalty") || "Add Task Penalty"
                            : t("penalty.issue_penalty")}
                    </DialogTitle>
                </DialogHeader>
                <FormikProvider value={formik}>
                    <form onSubmit={handleSubmit} className="flex min-h-0 flex-col">
                        <div className="dialog-body min-h-0 max-h-[70vh] overflow-y-auto">
                            <div className="px-6 pt-4 pb-4 space-y-4">
                                {guardData?._id ? (
                                    <div className="space-y-3">
                                        <div>
                                            <label className="block text-sm font-medium text-muted-foreground mb-1">
                                                {isSsAssignee
                                                    ? t("penalty.supervisor_name") ||
                                                      t("scheduling.supervisor_name") ||
                                                      "Supervisor Name"
                                                    : t("penalty.guard_name")}
                                            </label>
                                            <Input
                                                type="text"
                                                value={(guardData.name || "").trim() || "-"}
                                                disabled
                                                className="bg-muted text-foreground cursor-not-allowed"
                                            />
                                        </div>
                                        {(guardData.assignedSite?.name || guardData.siteName) && (
                                            <div>
                                                <label className="block text-sm font-medium text-muted-foreground mb-1">
                                                    {t("penalty.site_name") || "Site Management Name"}
                                                </label>
                                                <Input
                                                    type="text"
                                                    value={
                                                        (guardData.assignedSite?.name ||
                                                            guardData.siteName ||
                                                            "").trim() || "-"
                                                    }
                                                    disabled
                                                    className="bg-muted text-foreground cursor-not-allowed"
                                                />
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        <div>
                                            <label
                                                htmlFor="assigneeUserType"
                                                className="block text-sm font-medium text-foreground mb-1"
                                            >
                                                {t("scheduling.select_assignee_type") || "Assignee Type"}
                                            </label>
                                            <Select
                                                value={String(assigneeUserType)}
                                                onValueChange={(val) => {
                                                    setAssigneeUserType(Number(val) || UserType.GUARD);
                                                    setSiteManagementId(ownSiteId);
                                                    setFieldValue("guardId", "");
                                                    setAssigneeList([]);
                                                }}
                                            >
                                                <SelectTrigger id="assigneeUserType" className="w-full h-10">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectGroup>
                                                        <SelectItem value={String(UserType.GUARD)}>
                                                            {t("scheduling.assignee_guard") || "Employee"}
                                                        </SelectItem>
                                                        <SelectItem value={String(UserType.SITE_SUPERVISOR)}>
                                                            {t("scheduling.assignee_site_supervisor") ||
                                                                "Site Supervisor"}
                                                        </SelectItem>
                                                    </SelectGroup>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        {!isSiteManagementUser && (
                                        <div>
                                            <label
                                                htmlFor="siteManagementId"
                                                className="block text-sm font-medium text-foreground mb-1"
                                            >
                                                {t("penalty.select_site") || "Select Site Management"}
                                                <span className="text-red-500 ms-1">*</span>
                                            </label>
                                            <Select
                                                value={siteManagementId}
                                                onValueChange={(val) => {
                                                    setSiteManagementId(val === " " ? "" : val);
                                                    setFieldValue("guardId", "");
                                                }}
                                            >
                                                <SelectTrigger id="siteManagementId" className="w-full h-10">
                                                    <SelectValue
                                                        placeholder={
                                                            t("penalty.select_site") || "Select Site Management"
                                                        }
                                                    />
                                                </SelectTrigger>
                                                <SelectContent
                                                    showSearch={true}
                                                    searchPlaceholder={
                                                        t("penalty.search_site") || "Search Site Management"
                                                    }
                                                >
                                                    <SelectGroup>
                                                        {(siteManagementList || []).map((site: any) => (
                                                            <SelectItem key={site._id} value={site._id}>
                                                                {site.name}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectGroup>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        )}
                                        <div>
                                            <label htmlFor="guardId" className="block text-sm font-medium text-foreground mb-1">
                                                {isSsAssignee
                                                    ? t("scheduling.assignee_site_supervisor") ||
                                                      "Select Site Supervisor"
                                                    : t("penalty.select_guard") || "Select Employee"}
                                                <span className="text-red-500 ms-1">*</span>
                                            </label>
                                            <Select
                                                value={formik.values.guardId}
                                                onValueChange={(val) => {
                                                    setFieldValue("guardId", val);
                                                }}
                                                disabled={!siteManagementId || isFetchingAssignees}
                                            >
                                                <SelectTrigger className="w-full h-10">
                                                    <SelectValue
                                                        placeholder={
                                                            !siteManagementId
                                                                ? t("penalty.select_site") ||
                                                                  "Select Site Management first"
                                                                : isFetchingAssignees
                                                                  ? t("common.loading") || "Loading..."
                                                                  : isSsAssignee
                                                                    ? t("site.select_site_supervisor") ||
                                                                      "Select Site Supervisor..."
                                                                    : t("penalty.select_guard_placeholder") ||
                                                                      "Select Employee..."
                                                        }
                                                    />
                                                </SelectTrigger>
                                                <SelectContent
                                                    showSearch={true}
                                                    searchPlaceholder={
                                                        isSsAssignee
                                                            ? t("site.search_site_supervisor") ||
                                                              "Search Site Supervisor..."
                                                            : t("guard_module.search_employee") ||
                                                              "Search employee..."
                                                    }
                                                >
                                                    <SelectGroup>
                                                        {assigneeList.map((person: any) => (
                                                            <SelectItem key={person._id} value={person._id}>
                                                                <EmployeeSelectOption
                                                                    name={person.name}
                                                                    detail={getGuardSiteManagementName(person)}
                                                                />
                                                            </SelectItem>
                                                        ))}
                                                    </SelectGroup>
                                                </SelectContent>
                                            </Select>
                                            {formik.touched.guardId && formik.errors.guardId && (
                                                <span className="pt-1 text-red-600 text-sm block">
                                                    {formik.errors.guardId}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {!scheduledTaskId && (
                                    <div>
                                        <label htmlFor="date" className="block text-sm font-medium text-foreground mb-1">
                                            {t("penalty.date") || "Date"}
                                        </label>
                                        <AdvanceDatePicker
                                            date={formik.values.date || undefined}
                                            onDateChange={(val) => {
                                                const formatted = val ? formatPickerDateAsYmd(val) ?? "" : "";
                                                setFieldValue("date", formatted);
                                                formik.setFieldTouched("date", true, false);
                                            }}
                                            placeholder={t("date_time_picker.placeholder") || "DD/MM/YYYY"}
                                            today={todayInCompanyTz}
                                            minDate={minPenaltyDateInCompanyTz}
                                            maxDate={todayInCompanyTz}
                                        />
                                        {formik.touched.date && formik.errors.date && (
                                            <span className="pt-1 text-red-600 text-sm block">
                                                {formik.errors.date as string}
                                            </span>
                                        )}
                                    </div>
                                )}

                                <div>
                                    <label
                                        htmlFor="penaltyOptionId"
                                        className="block text-sm font-medium text-foreground mb-1"
                                    >
                                        {t("penalty.penalty_option") || "Penalty Option"}
                                        <span className="text-red-500 ms-1">*</span>
                                    </label>
                                    <Select
                                        value={formik.values.penaltyOptionId || undefined}
                                        onValueChange={handlePenaltyOptionChange}
                                        disabled={penaltyOptionsLoading}
                                    >
                                        <SelectTrigger id="penaltyOptionId" className="w-full h-10">
                                            <SelectValue
                                                placeholder={
                                                    penaltyOptionsLoading
                                                        ? t("common.loading") || "Loading..."
                                                        : t("penalty.select_penalty_option") ||
                                                          "Select penalty option"
                                                }
                                            />
                                        </SelectTrigger>
                                        <SelectContent showSearch searchPlaceholder={t("common.search") || "Search"}>
                                            <SelectGroup>
                                                {penaltyOptions.map((option) => (
                                                    <SelectItem key={option._id} value={option._id}>
                                                        {getLocalizedText(option.title, lng)}
                                                        {option.amount != null && Number(option.amount) > 0
                                                            ? ` (${Number(option.amount).toFixed(2)})`
                                                            : ""}
                                                    </SelectItem>
                                                ))}
                                            </SelectGroup>
                                        </SelectContent>
                                    </Select>
                                    {formik.touched.penaltyOptionId && formik.errors.penaltyOptionId && (
                                        <span className="pt-1 text-red-600 text-sm block">
                                            {formik.errors.penaltyOptionId as string}
                                        </span>
                                    )}
                                </div>

                                <div>
                                    <label
                                        htmlFor="sitePenaltyAmount"
                                        className="block text-sm font-medium text-foreground mb-1"
                                    >
                                        {t("penalty.penalty_amount")}
                                        <span className="text-red-500 ms-1">*</span>
                                    </label>
                                    <PenaltyAmountInput
                                        id="sitePenaltyAmount"
                                        name="sitePenaltyAmount"
                                        placeholder="0.00"
                                        value={sitePenaltyAmountStr}
                                        disabled={!formik.values.penaltyOptionId}
                                        className={
                                            !formik.values.penaltyOptionId
                                                ? "cursor-not-allowed"
                                                : undefined
                                        }
                                        onChange={(e) => {
                                            const val = sanitizePenaltyAmountInput(e.target.value);
                                            setSitePenaltyAmountStr(val);
                                            setFieldValue(
                                                "sitePenaltyAmount",
                                                val === "" || val === "." ? "" : Number(val)
                                            );
                                            if (!formik.touched.sitePenaltyAmount) {
                                                formik.setFieldTouched("sitePenaltyAmount", true, false);
                                            }
                                        }}
                                        onBlur={formik.handleBlur}
                                    />
                                    {salaryLimit?.hasSalary && salaryLimit.maxPenaltyAmount > 0 && (
                                        <p className="pt-1 text-xs text-muted-foreground">
                                            {isSsAssignee
                                                ? t("penalty.max_one_day_salary_supervisor", {
                                                      max: Number(salaryLimit.maxPenaltyAmount).toFixed(2),
                                                  }) ||
                                                  `Max: ${Number(salaryLimit.maxPenaltyAmount).toFixed(2)} (supervisor monthly salary)`
                                                : t("penalty.max_one_day_salary", {
                                                      max: Number(salaryLimit.maxPenaltyAmount).toFixed(2),
                                                  }) ||
                                                  `Max: ${Number(salaryLimit.maxPenaltyAmount).toFixed(2)} (employee monthly salary)`}
                                        </p>
                                    )}
                                    {formik.touched.sitePenaltyAmount && formik.errors.sitePenaltyAmount && (
                                        <span className="pt-1 text-red-600 text-sm block">
                                            {formik.errors.sitePenaltyAmount as string}
                                        </span>
                                    )}
                                </div>

                                <div>
                                    <label htmlFor="comments" className="block text-sm font-medium text-foreground mb-1">
                                        {t("penalty.comments")}
                                        {commentsRequired && <span className="text-red-500 ms-1">*</span>}
                                    </label>
                                    <Textarea
                                        id="comments"
                                        placeholder={
                                            commentsRequired
                                                ? t("penalty.comments_required")
                                                : t("penalty.enter_comments") || t("penalty.comments")
                                        }
                                        {...getFieldProps("comments")}
                                        rows={3}
                                    />
                                    {formik.touched.comments && formik.errors.comments && (
                                        <span className="pt-1 text-red-600 text-sm block">
                                            {formik.errors.comments}
                                        </span>
                                    )}
                                </div>

                                {!scheduledTaskId && (
                                    <div>
                                        <label className="block text-sm font-medium text-foreground mb-1">
                                            {t("penalty.image") || "Image"}
                                            <span className="ms-1 text-xs text-muted-foreground font-normal">
                                                ({t("common.optional") || "Optional"})
                                            </span>
                                        </label>
                                        <FileUploader
                                            onChange={handleAttachmentChange}
                                            onReject={handleAttachmentReject}
                                            selectedFiles={attachments}
                                            multiple
                                            maxFiles={MAX_ATTACHMENTS}
                                            maxSize={MAX_ATTACHMENT_SIZE}
                                            accept={{
                                                "image/png": [".png"],
                                                "image/jpeg": [".jpg", ".jpeg"],
                                                "image/webp": [".webp"],
                                            }}
                                            selectFileText={t("common.select_file") || "Select file"}
                                            fileTypeText={
                                                t("penalty.attachments_hint") ||
                                                "PNG, JPG, WEBP (max 5 images, 5 MB each)"
                                            }
                                            disabled={btnLoading || attachments.length >= MAX_ATTACHMENTS}
                                        />
                                        {attachments.length > 0 && (
                                            <div className="mt-3 flex flex-wrap gap-2">
                                                {attachments.map((file, index) => (
                                                    <div
                                                        key={`${file.name}-${index}`}
                                                        className="relative h-20 w-20 overflow-hidden rounded-lg border border-border bg-muted/30"
                                                    >
                                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                                        <img
                                                            src={file.preview || ""}
                                                            alt={file.name}
                                                            title={file.name}
                                                            className="h-full w-full object-cover"
                                                        />
                                                        <button
                                                            type="button"
                                                            className="absolute top-1 right-1 rounded-full bg-red-500 p-1 text-white shadow-md hover:bg-red-600"
                                                            onClick={() => handleRemoveAttachment(index)}
                                                            aria-label={t("common.remove") || "Remove"}
                                                        >
                                                            <X className="h-3 w-3" />
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                        <DialogFooter className="px-6 pb-4">
                            <Button type="submit" disabled={btnLoading} className="w-full">
                                {btnLoading ? (
                                    <Loader className="w-4 h-4 animate-spin" />
                                ) : (
                                    t("penalty.submit")
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                </FormikProvider>
            </DialogContent>
        </Dialog>
    );
};

export default IssuePenaltyModal;
