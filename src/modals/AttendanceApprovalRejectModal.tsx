"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import AttendanceApprovalExistingActionsSection from "@/components/common/attendance-approval/AttendanceApprovalExistingActionsSection";
import { getApprovalActorStatus } from "@/helpers/attendanceApprovalStatusHelper";
import { sanitizePenaltyAmountInput } from "@/helpers/penaltyAmountInputHelper";
import { cn } from "@/lib/utils";
import { FC, useState } from "react";
import { useQuery } from "react-query";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { CalendarClock, IndianRupee, Info, Loader, UserX } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import {
    AttendanceApprovalPayload,
    rejectAttendanceApproval,
    RejectAttendanceApprovalPayload,
} from "@/actions/attendanceApprovalAction";
import { loadApprovalShiftContext } from "@/helpers/attendanceApprovalActionUiHelper";
import { AttendanceApprovalStatus, AttendanceRejectionActionType } from "@/actions/clientCommon";
import { attendanceApprovalRejectValidationSchema } from "@/validation/validations";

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
        Icon: IndianRupee,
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

const AttendanceApprovalRejectModal: FC<Props> = ({
    open,
    close,
    onCompleted,
    editData,
    companyTimezone = "",
    t,
}) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);

    const { data: shiftContext, isLoading: isShiftContextLoading } = useQuery(
        ["approval-shift-context-reject", editData?._id],
        async () => {
            if (!editData?._id) return null;
            return loadApprovalShiftContext(editData._id);
        },
        { enabled: open && !!editData?._id, refetchOnWindowFocus: false, staleTime: 30_000 }
    );

    const resolvedEditData = editData;
    const actorStatuses = resolvedEditData ? getApprovalActorStatus(resolvedEditData) : null;
    const showSiteRejectionProposal =
        actorStatuses?.siteStatus === AttendanceApprovalStatus.REJECTED &&
        actorStatuses?.companyStatus === AttendanceApprovalStatus.PENDING &&
        resolvedEditData?.rejectionActionType != null;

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
                ? `${t("attendance.approval_reject_penalty_deduction")} (₹${resolvedEditData.penaltyAmount})`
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
                }

                const response = await rejectAttendanceApproval(payload);
                if (response?.status == 2) {
                    handleApiError(response?.error, setFieldError);
                } else {
                    toast.success(response?.message);
                    queryClient.invalidateQueries(["attendance-approval-list"]);
                    queryClient.invalidateQueries(["attendance-approval-detail"]);
                    queryClient.invalidateQueries(["attendance-list"]);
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

    const isCascadeRejectionAction = (actionType: number) =>
        actionType === AttendanceRejectionActionType.PENALTY_DEDUCTION ||
        actionType === AttendanceRejectionActionType.HALF_DAY_LEAVE ||
        actionType === AttendanceRejectionActionType.FULL_DAY_ABSENT;

    const showCascadeActionNote =
        isCascadeRejectionAction(values.rejectionActionType) && shiftRequestCount > 1;

    return (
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
                                    onValueChange={(value) =>
                                        setFieldValue("rejectionActionType", Number(value))
                                    }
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
                                <div className="space-y-2">
                                    <Label htmlFor="penaltyAmount" className="text-base font-semibold">
                                        {t("attendance.approval_penalty_amount")}{" "}
                                        <span className="text-red-600">*</span>
                                    </Label>
                                    <Input
                                        id="penaltyAmount"
                                        type="text"
                                        inputMode="decimal"
                                        autoComplete="off"
                                        placeholder={t("attendance.approval_enter_penalty_amount")}
                                        value={values.penaltyAmount}
                                        onChange={(event) =>
                                            setFieldValue(
                                                "penaltyAmount",
                                                sanitizePenaltyAmountInput(event.target.value)
                                            )
                                        }
                                        onBlur={getFieldProps("penaltyAmount").onBlur}
                                    />
                                    <ErrorMessage
                                        name="penaltyAmount"
                                        component="span"
                                        className="pt-1 text-red-600 text-sm"
                                    />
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
    );
};

export default AttendanceApprovalRejectModal;
