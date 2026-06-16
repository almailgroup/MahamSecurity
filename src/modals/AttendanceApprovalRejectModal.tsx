"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import AttendanceApprovalExistingActionsPanel from "@/components/common/attendance-approval/AttendanceApprovalExistingActionsPanel";
import { loadApprovalShiftContext } from "@/helpers/attendanceApprovalActionUiHelper";
import { sanitizePenaltyAmountInput } from "@/helpers/penaltyAmountInputHelper";
import { FC, useState } from "react";
import { useQuery } from "react-query";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import {
    AttendanceApprovalPayload,
    rejectAttendanceApproval,
    RejectAttendanceApprovalPayload,
} from "@/actions/attendanceApprovalAction";
import { AttendanceRejectionActionType } from "@/actions/clientCommon";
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

    const { data: shiftContext } = useQuery(
        ["approval-shift-context", editData?._id],
        async () => {
            if (!editData?._id) return null;
            return loadApprovalShiftContext(editData._id);
        },
        { enabled: open && !!editData?._id, refetchOnWindowFocus: false }
    );

    const hasExistingActions = (shiftContext?.displayableExistingActions?.length ?? 0) > 0;
    const shiftRequestCount = shiftContext?.existingRequestActions?.length ?? 0;
    const schema = attendanceApprovalRejectValidationSchema(t);

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            approvalRequestId: editData?._id ?? "",
            rejectionReason: editData?.rejectionReason ?? "",
            rejectionActionType: isValidRejectionActionType(editData?.rejectionActionType)
                ? editData!.rejectionActionType!
                : AttendanceRejectionActionType.PENALTY_DEDUCTION,
            penaltyAmount: editData?.penaltyAmount ? String(editData.penaltyAmount) : "",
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
                    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
                        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:pt-5 space-y-4">
                            {hasExistingActions && shiftContext && (
                                <AttendanceApprovalExistingActionsPanel
                                    shiftContext={shiftContext}
                                    companyTimezone={companyTimezone}
                                    guardNameFallback={editData?.guard?.name}
                                    actualTimeFallback={editData?.actualTime}
                                    t={t}
                                />
                            )}

                            <div className="space-y-3">
                                <Label>
                                    {t("attendance.approval_rejection_action")}{" "}
                                    <span className="text-red-600">*</span>
                                </Label>
                                <RadioGroup
                                    value={String(values.rejectionActionType)}
                                    onValueChange={(value) =>
                                        setFieldValue("rejectionActionType", Number(value))
                                    }
                                    className="flex flex-col gap-3"
                                >
                                    <div className="flex items-start gap-3">
                                        <RadioGroupItem
                                            value={String(AttendanceRejectionActionType.PENALTY_DEDUCTION)}
                                            id="reject-penalty"
                                            className="mt-0.5 shrink-0"
                                        />
                                        <Label
                                            htmlFor="reject-penalty"
                                            className="font-normal leading-snug break-words"
                                        >
                                            {t("attendance.approval_reject_penalty_deduction")}
                                        </Label>
                                    </div>
                                    <div className="flex items-start gap-3">
                                        <RadioGroupItem
                                            value={String(AttendanceRejectionActionType.HALF_DAY_LEAVE)}
                                            id="reject-half-day"
                                            className="mt-0.5 shrink-0"
                                        />
                                        <Label
                                            htmlFor="reject-half-day"
                                            className="font-normal leading-snug break-words"
                                        >
                                            {t("attendance.approval_reject_half_day_leave")}
                                        </Label>
                                    </div>
                                    <div className="flex items-start gap-3">
                                        <RadioGroupItem
                                            value={String(AttendanceRejectionActionType.FULL_DAY_ABSENT)}
                                            id="reject-absent"
                                            className="mt-0.5 shrink-0"
                                        />
                                        <Label
                                            htmlFor="reject-absent"
                                            className="font-normal leading-snug break-words"
                                        >
                                            {t("attendance.approval_reject_full_day_absent")}
                                        </Label>
                                    </div>
                                </RadioGroup>
                                <ErrorMessage
                                    name="rejectionActionType"
                                    component="span"
                                    className="pt-1 text-red-600 text-sm"
                                />
                                {showCascadeActionNote && (
                                    <p className="text-sm rounded-md border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-amber-900 break-words dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-100">
                                        {t("attendance.approval_rejection_action_cascade_note")}
                                    </p>
                                )}
                            </div>

                            {values.rejectionActionType === AttendanceRejectionActionType.PENALTY_DEDUCTION && (
                                <div className="space-y-1.5">
                                    <Label htmlFor="penaltyAmount">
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

                            <div className="space-y-1.5">
                                <Label htmlFor="rejectionReason">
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

                        <DialogFooter className="shrink-0 bg-background">
                            <Button type="submit" disabled={btnLoading} className="w-full sm:w-auto">
                                {btnLoading ? (
                                    <Loader className="w-4 h-4 animate-spin" />
                                ) : (
                                    t("site.submit")
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                </FormikProvider>
            </DialogContent>
        </Dialog>
    );
};

export default AttendanceApprovalRejectModal;
