"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import AttendanceApprovalExistingActionsSection from "@/components/common/attendance-approval/AttendanceApprovalExistingActionsSection";
import { PenaltyAmountInput } from "@/components/common/penalty/PenaltyAmountInput";
import { getApprovalActorStatus } from "@/helpers/attendanceApprovalStatusHelper";
import { sanitizePenaltyAmountInput } from "@/helpers/penaltyAmountInputHelper";
import { cn } from "@/lib/utils";
import { FC, useMemo, useState } from "react";
import { useQuery } from "react-query";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { CalendarClock, Banknote, Info, Loader, UserX, Image as ImageIcon } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import SelfiePreviewModal from "@/components/common/attendance/SelfiePreviewModal";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import {
    AttendanceApprovalPayload,
    rejectAttendanceApproval,
    RejectAttendanceApprovalPayload,
    getAttendanceApprovalDetail,
} from "@/actions/attendanceApprovalAction";
import { getActivePenaltyOptionsApi } from "@/actions/penaltyOptionAction";
import { loadApprovalShiftContext } from "@/helpers/attendanceApprovalActionUiHelper";
import { AttendanceApprovalStatus, AttendanceRejectionActionType } from "@/actions/clientCommon";
import { attendanceApprovalRejectValidationSchema } from "@/validation/validations";
import { getAttendanceApprovalTypeLabel, getAttendanceApprovalActualTimeLabel, getAttendanceApprovalTypeBadgeVariant } from "@/helpers/attendanceApprovalTypeHelper";
import { formatAttendanceCheckInOutDateTime } from "@/helpers/timezoneHelper";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";
import { getLocalizedText } from "@/utils/multiLangUtils";
import { useParams } from "next/navigation";

function isValidRejectionActionType(actionType?: number | null): boolean {
    return (
        actionType === AttendanceRejectionActionType.FULL_DAY_ABSENT ||
        actionType === AttendanceRejectionActionType.HALF_DAY_LEAVE ||
        actionType === AttendanceRejectionActionType.PENALTY_DEDUCTION
    );
}

interface Props {
    open: boolean;
    close: () => void;
    onCompleted?: () => void;
    editData: AttendanceApprovalPayload | null;
    companyTimezone?: string;
    t: (key: string) => string;
}

const approvalDialogContentClass =
    "flex w-[calc(100vw-1.5rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0 max-h-[min(92dvh,100%)] sm:w-full top-[max(1rem,50%-46dvh)] translate-y-0 sm:top-[50%] sm:translate-y-[-50%]";

const rejectionActionOptions = [
    {
        value: AttendanceRejectionActionType.PENALTY_DEDUCTION,
        id: "reject-penalty",
        labelKey: "attendance.approval_reject_penalty_deduction",
        Icon: Banknote,
    },
    {
        value: AttendanceRejectionActionType.HALF_DAY_LEAVE,
        id: "reject-half-day",
        labelKey: "attendance.approval_reject_half_day_leave",
        Icon: CalendarClock,
    },
    {
        value: AttendanceRejectionActionType.FULL_DAY_ABSENT,
        id: "reject-absent",
        labelKey: "attendance.approval_reject_full_day_absent",
        Icon: UserX,
    },
] as const;

type PenaltyOptionRow = {
    _id: string;
    title?: any;
    amount?: number | null;
};

const AttendanceApprovalRejectModal: FC<Props> = ({
    open,
    close,
    onCompleted,
    editData,
    companyTimezone = "",
    t,
}) => {
    const queryClient = useQueryClient();
    const params = useParams() as { lng?: string };
    const lng = params?.lng || "en";
    const [btnLoading, setBtnLoading] = useState(false);
    const [selfieModalImage, setSelfieModalImage] = useState("");

    const { data: shiftContext, isLoading: isShiftContextLoading } = useQuery(
        ["approval-shift-context-reject", editData?._id],
        async () => {
            if (!editData?._id) return null;
            return loadApprovalShiftContext(editData._id);
        },
        { enabled: open && !!editData?._id, refetchOnWindowFocus: false, staleTime: 30_000 }
    );

    const { data: fullApprovalDetail, isLoading: isDetailLoading } = useQuery(
        ["attendance-approval-detail-modal-reject", editData?._id],
        async () => {
            if (!editData?._id) return null;
            const res = await getAttendanceApprovalDetail(editData._id);
            return res.data as AttendanceApprovalPayload;
        },
        { enabled: open && !!editData?._id, refetchOnWindowFocus: false, staleTime: 30_000 }
    );

    const resolvedEditData = fullApprovalDetail || editData;
    const actorStatuses = resolvedEditData ? getApprovalActorStatus(resolvedEditData) : null;
    const showSiteRejectionProposal =
        actorStatuses?.siteStatus === AttendanceApprovalStatus.REJECTED &&
        actorStatuses?.companyStatus === AttendanceApprovalStatus.PENDING &&
        resolvedEditData?.rejectionActionType != null;

    const { data: penaltyOptions = [], isLoading: penaltyOptionsLoading } = useQuery(
        ["activePenaltyOptionsForAttendanceReject", open],
        async () => {
            const response = await getActivePenaltyOptionsApi();
            if (response?.status === 2) {
                handleApiError(response);
                return [];
            }
            return Array.isArray(response?.data)
                ? (response.data as PenaltyOptionRow[])
                : [];
        },
        {
            enabled: open,
            staleTime: 60_000,
        }
    );

    const getSiteRejectionActionLabel = () => {
        if (!resolvedEditData?.rejectionActionType) return null;
        if (resolvedEditData.rejectionActionType === AttendanceRejectionActionType.FULL_DAY_ABSENT) {
            return t("attendance.approval_reject_full_day_absent");
        }
        if (resolvedEditData.rejectionActionType === AttendanceRejectionActionType.HALF_DAY_LEAVE) {
            return t("attendance.approval_reject_half_day_leave");
        }
        if (resolvedEditData.rejectionActionType === AttendanceRejectionActionType.PENALTY_DEDUCTION) {
            return resolvedEditData.penaltyAmount
                ? `${t("attendance.approval_reject_penalty_deduction")} (KWD ${resolvedEditData.penaltyAmount})`
                : t("attendance.approval_reject_penalty_deduction");
        }
        return null;
    };

    const shiftRequestCount =
        shiftContext?.existingRequestActions?.length ??
        resolvedEditData?.shiftContext?.existingRequestActions?.length ??
        0;
    const schema = attendanceApprovalRejectValidationSchema(t);

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            approvalRequestId: resolvedEditData?._id ?? "",
            rejectionReason: resolvedEditData?.rejectionReason ?? "",
            rejectionActionType: isValidRejectionActionType(resolvedEditData?.rejectionActionType)
                ? resolvedEditData!.rejectionActionType!
                : AttendanceRejectionActionType.PENALTY_DEDUCTION,
            penaltyOptionId:
                typeof resolvedEditData?.penaltyOptionId === "string"
                    ? resolvedEditData.penaltyOptionId
                    : resolvedEditData?.penaltyOptionId?._id
                      ? String(resolvedEditData.penaltyOptionId._id)
                      : "",
            penaltyAmount: resolvedEditData?.penaltyAmount
                ? String(resolvedEditData.penaltyAmount)
                : "",
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            try {
                const payload: RejectAttendanceApprovalPayload = {
                    approvalRequestId: values.approvalRequestId,
                    rejectionReason: values.rejectionReason,
                    rejectionActionType: values.rejectionActionType,
                };

                if (values.rejectionActionType === AttendanceRejectionActionType.PENALTY_DEDUCTION) {
                    payload.penaltyAmount = Number(values.penaltyAmount);
                    payload.penaltyOptionId = values.penaltyOptionId;
                }

                const response = await rejectAttendanceApproval(payload);
                if (response?.status == 2) {
                    handleApiError(response?.error, setFieldError);
                } else {
                    toast.success(response?.message);
                    queryClient.invalidateQueries(["attendance-approval-list"]);
                    queryClient.invalidateQueries(["attendance-approval-detail"]);
                    queryClient.invalidateQueries(["attendance-list"]);
                    queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
                    queryClient.invalidateQueries(["todayAttendanceSummary"]);
                    queryClient.invalidateQueries(["attendance-approval-tabs-pending-counts"]);
                    onCompleted?.();
                    handleClose();
                }
            } catch {
                // handled above
            } finally {
                setBtnLoading(false);
            }
        },
    });

    const handleClose = () => {
        close();
        resetForm();
        setBtnLoading(false);
    };

    const { handleSubmit, resetForm, getFieldProps, setFieldError, values, setFieldValue } = formik;

    useHeadlessDialogEscapeClose(open, handleClose);

    const handleRejectionActionChange = (value: string) => {
        const nextType = Number(value);
        setFieldValue("rejectionActionType", nextType);
        if (nextType !== AttendanceRejectionActionType.PENALTY_DEDUCTION) {
            setFieldValue("penaltyOptionId", "");
            setFieldValue("penaltyAmount", "");
        }
    };

    const handlePenaltyOptionChange = (optionId: string) => {
        const selected = penaltyOptions.find((opt) => String(opt._id) === String(optionId));
        const hasPresetAmount =
            !!(selected && selected.amount != null && Number(selected.amount) > 0);
        setFieldValue("penaltyOptionId", optionId);
        if (hasPresetAmount) {
            setFieldValue("penaltyAmount", String(Number(selected!.amount)));
        }
    };

    const penaltyOptionSelectItems = useMemo(
        () =>
            penaltyOptions.map((option) => {
                const label = getLocalizedText(option.title, lng) || "-";
                const amountSuffix =
                    option.amount != null && Number(option.amount) > 0
                        ? ` (${Number(option.amount).toFixed(2)})`
                        : "";
                return {
                    value: String(option._id),
                    label: `${label}${amountSuffix}`,
                };
            }),
        [penaltyOptions, lng]
    );

    const getSelfieUrl = (data: AttendanceApprovalPayload | null) => {
        if (!data) return "";
        const selfie = data.type === 1
            ? data.attendance?.selfieVerifications?.imageUrl
            : data.attendance?.checkOutSelfieVerifications?.imageUrl;
        if (!selfie) return "";
        if (/^https?:\/\//i.test(selfie)) return selfie;
        const baseUrl = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL || "";
        if (!baseUrl) return selfie;
        return `${baseUrl.replace(/\/$/, "")}/${selfie.replace(/^\//, "")}`;
    };

    const isCascadeRejectionAction = (actionType: number) =>
        actionType === AttendanceRejectionActionType.PENALTY_DEDUCTION ||
        actionType === AttendanceRejectionActionType.HALF_DAY_LEAVE ||
        actionType === AttendanceRejectionActionType.FULL_DAY_ABSENT;

    const showCascadeActionNote =
        isCascadeRejectionAction(values.rejectionActionType) && shiftRequestCount > 1;

    return (
        <>
        <Dialog
            open={open}
            onOpenChange={(v) => {
                if (!v) handleClose();
            }}
        >
            <DialogContent className={approvalDialogContentClass}>
                <DialogHeader className="shrink-0">
                    <DialogTitle className="pr-8 text-left break-words">
                        {t("attendance.approval_reject_reason")}
                    </DialogTitle>
                </DialogHeader>

                <FormikProvider value={formik}>
                    <form onSubmit={handleSubmit} className="flex min-h-0 min-w-0 flex-1 flex-col">
                        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain space-y-5 px-4 py-4 sm:px-6 sm:pt-2">
                            <AttendanceApprovalExistingActionsSection
                                key={resolvedEditData?._id}
                                isLoading={isShiftContextLoading}
                                shiftContext={shiftContext ?? resolvedEditData?.shiftContext ?? null}
                                companyTimezone={companyTimezone}
                                guardNameFallback={resolvedEditData?.guard?.name}
                                actualTimeFallback={resolvedEditData?.actualTime}
                                t={t}
                                variant="highlight"
                                collapsible
                                defaultOpen={false}
                            />

                            {isDetailLoading && !editData?.guard?.name ? (
                                <div className="rounded-xl border border-border bg-card p-8 flex flex-col items-center justify-center space-y-2">
                                    <Loader className="animate-spin text-muted-foreground" size={24} />
                                    <p className="text-xs text-muted-foreground">{t("common.loading") || "Loading details..."}</p>
                                </div>
                            ) : resolvedEditData ? (
                                <div className="rounded-xl border border-border bg-card p-4 space-y-4">
                                    <div className="flex items-center justify-between border-b pb-2">
                                        <span className="text-sm font-semibold text-foreground">
                                            {t("attendance.approval_details_tab_request")}
                                        </span>
                                        <Badge variant={getAttendanceApprovalTypeBadgeVariant(resolvedEditData.type)} size="sm" className="shrink-0 text-xs font-medium">
                                            {getAttendanceApprovalTypeLabel(t, resolvedEditData.type)}
                                        </Badge>
                                    </div>
                                    <div className="flex flex-col sm:flex-row gap-4">
                                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                                            {resolvedEditData.guard?.name && (
                                                <div className="rounded-lg bg-muted/20 px-3 py-2 space-y-1">
                                                    <p className="text-xs font-medium text-muted-foreground">{t("attendance.guard_name")}</p>
                                                    <p className="font-semibold text-foreground">{resolvedEditData.guard.name}</p>
                                                </div>
                                            )}
                                            <div className="rounded-lg bg-muted/20 px-3 py-2 space-y-1">
                                                <p className="text-xs font-medium text-muted-foreground">{t("attendance.approval_shift_name")}</p>
                                                <p className="font-semibold text-foreground">
                                                    {shiftContext?.shiftName || resolvedEditData.shiftContext?.shiftName || "-"}
                                                </p>
                                            </div>
                                            <div className="rounded-lg bg-muted/20 px-3 py-2 space-y-1">
                                                <p className="text-xs font-medium text-muted-foreground">{t("attendance.approval_scheduled_time")}</p>
                                                <p className="font-semibold text-foreground">
                                                    {resolvedEditData.scheduledTime ? formatAttendanceCheckInOutDateTime(resolvedEditData.scheduledTime, companyTimezone) : "-"}
                                                </p>
                                            </div>
                                            <div className="rounded-lg bg-muted/20 px-3 py-2 space-y-1">
                                                <p className="text-xs font-medium text-muted-foreground">
                                                    {getAttendanceApprovalActualTimeLabel(t, resolvedEditData.type)}
                                                </p>
                                                <div className="flex items-center justify-between gap-2">
                                                    <p className="font-semibold text-foreground">
                                                        {resolvedEditData.actualTime ? formatAttendanceCheckInOutDateTime(resolvedEditData.actualTime, companyTimezone) : "-"}
                                                    </p>
                                                    {getSelfieUrl(resolvedEditData) && (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="lightWarning"
                                                            className="size-7 px-1.5 flex items-center justify-center rounded border border-warning/30 shrink-0"
                                                            title={t("attendance.selfie_verification") || "Selfie Verification"}
                                                            onClick={() => setSelfieModalImage(getSelfieUrl(resolvedEditData))}
                                                        >
                                                            <ImageIcon size={14} />
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ) : null}

                            {showSiteRejectionProposal && (
                                <div className="rounded-xl border border-border bg-muted/20 px-4 py-3 space-y-2">
                                    <p className="text-xs font-medium text-muted-foreground">
                                        {t("attendance.approval_site_rejection_action")}
                                    </p>
                                    <p className="text-sm font-medium text-foreground">
                                        {getSiteRejectionActionLabel()}
                                    </p>
                                    {resolvedEditData?.rejectionReason && (
                                        <p className="text-xs text-muted-foreground break-words">
                                            <span className="font-medium text-foreground">
                                                {t("attendance.approval_reject_reason")}:{" "}
                                            </span>
                                            {resolvedEditData.rejectionReason}
                                        </p>
                                    )}
                                </div>
                            )}

                            <div className="space-y-3">
                                <Label className="text-base font-semibold">
                                    {showSiteRejectionProposal
                                        ? t("attendance.approval_company_rejection_action")
                                        : t("attendance.approval_rejection_action")}{" "}
                                    <span className="text-red-600">*</span>
                                </Label>
                                <RadioGroup
                                    value={String(values.rejectionActionType)}
                                    onValueChange={handleRejectionActionChange}
                                    className="grid grid-cols-1 gap-3 sm:grid-cols-3"
                                >
                                    {rejectionActionOptions.map(({ value, id, labelKey, Icon }) => {
                                        const isSelected = values.rejectionActionType === value;

                                        return (
                                            <label
                                                key={value}
                                                htmlFor={id}
                                                className={cn(
                                                    "flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 transition-colors",
                                                    isSelected
                                                        ? "border-primary bg-muted/30"
                                                        : "border-border bg-card hover:bg-muted/10"
                                                )}
                                            >
                                                <RadioGroupItem
                                                    value={String(value)}
                                                    id={id}
                                                    className="shrink-0"
                                                />
                                                <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted/50">
                                                    <Icon className="size-4 text-foreground" />
                                                </div>
                                                <span className="min-w-0 flex-1 text-sm font-semibold leading-snug break-words">
                                                    {t(labelKey)}
                                                </span>
                                            </label>
                                        );
                                    })}
                                </RadioGroup>
                                <ErrorMessage
                                    name="rejectionActionType"
                                    component="span"
                                    className="pt-1 text-red-600 text-sm"
                                />
                                {showCascadeActionNote && (
                                    <div className="flex gap-2.5 rounded-lg border bg-muted/20 px-3 py-2.5">
                                        <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                                        <p className="text-sm text-muted-foreground break-words">
                                            {t("attendance.approval_rejection_action_cascade_note")}
                                        </p>
                                    </div>
                                )}
                            </div>

                            {values.rejectionActionType === AttendanceRejectionActionType.PENALTY_DEDUCTION && (
                                <div className="space-y-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="penaltyOptionId" className="text-base font-semibold">
                                            {t("penalty.penalty_option") || "Penalty Option"}{" "}
                                            <span className="text-red-600">*</span>
                                        </Label>
                                        <Select
                                            value={values.penaltyOptionId || undefined}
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
                                            <SelectContent>
                                                <SelectGroup>
                                                    {penaltyOptionSelectItems.map((option) => (
                                                        <SelectItem key={option.value} value={option.value}>
                                                            {option.label}
                                                        </SelectItem>
                                                    ))}
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                        <ErrorMessage
                                            name="penaltyOptionId"
                                            component="span"
                                            className="pt-1 text-red-600 text-sm"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="penaltyAmount" className="text-base font-semibold">
                                            {t("attendance.approval_penalty_amount")}{" "}
                                            <span className="text-red-600">*</span>
                                        </Label>
                                        <PenaltyAmountInput
                                            id="penaltyAmount"
                                            placeholder={t("attendance.approval_enter_penalty_amount")}
                                            value={values.penaltyAmount}
                                            onChange={(event) =>
                                                setFieldValue(
                                                    "penaltyAmount",
                                                    sanitizePenaltyAmountInput(event.target.value)
                                                )
                                            }
                                            onBlur={getFieldProps("penaltyAmount").onBlur}
                                            disabled={!values.penaltyOptionId}
                                        />
                                        <ErrorMessage
                                            name="penaltyAmount"
                                            component="span"
                                            className="pt-1 text-red-600 text-sm"
                                        />
                                    </div>
                                </div>
                            )}

                            <div className="space-y-2">
                                <Label htmlFor="rejectionReason" className="text-base font-semibold">
                                    {t("attendance.approval_enter_reason")}{" "}
                                    <span className="text-red-600">*</span>
                                </Label>
                                <Input
                                    id="rejectionReason"
                                    type="text"
                                    placeholder={t("attendance.approval_enter_reason")}
                                    {...getFieldProps("rejectionReason")}
                                />
                                <ErrorMessage
                                    name="rejectionReason"
                                    component="span"
                                    className="pt-1 text-red-600 text-sm"
                                />
                            </div>
                        </div>

                        <div className="shrink-0 border-t border-border px-4 py-4 sm:px-6">
                            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={handleClose}
                                    disabled={btnLoading}
                                    className="h-11 w-full sm:w-auto"
                                >
                                    {t("common.cancel")}
                                </Button>
                                <Button type="submit" disabled={btnLoading} className="h-11 w-full sm:w-auto">
                                    {btnLoading ? (
                                        <Loader className="w-4 h-4 animate-spin" />
                                    ) : (
                                        t("site.submit")
                                    )}
                                </Button>
                            </div>
                        </div>
                    </form>
                </FormikProvider>
            </DialogContent>
        </Dialog>

        {selfieModalImage && (
            <SelfiePreviewModal
                imageUrl={selfieModalImage}
                imageAlt={resolvedEditData?.guard?.name || "Selfie"}
                closeLabel={t("common.close")}
                onClose={() => setSelfieModalImage("")}
            />
        )}
        </>
    );
};

export default AttendanceApprovalRejectModal;
