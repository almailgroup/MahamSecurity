"use client";

import { Button } from "@/components/ui/button";

import { Input } from "@/components/ui/input";

import { Label } from "@/components/ui/label";

import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

import AttendanceApprovalExistingActionsPanel from "@/components/common/attendance-approval/AttendanceApprovalExistingActionsPanel";
import { loadApprovalShiftContext } from "@/helpers/attendanceApprovalActionUiHelper";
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

    editData: AttendanceApprovalPayload | null;

    companyTimezone?: string;

    t: (key: string) => string;

}



const AttendanceApprovalRejectModal: FC<Props> = ({
    open,
    close,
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

                    handleClose();

                    queryClient.invalidateQueries(["attendance-approval-list"]);

                    queryClient.invalidateQueries(["attendance-approval-detail"]);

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

                if (!v) close();

            }}

        >

            <DialogContent className="max-w-2xl">

                <DialogHeader>

                    <DialogTitle>{t("attendance.approval_reject_reason")}</DialogTitle>

                </DialogHeader>

                <div className="dialog-body">

                    <FormikProvider value={formik}>

                        <form onSubmit={handleSubmit} className="flex flex-col">

                            <div className="px-6 pt-5 pb-4 space-y-4">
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

                                    <Label>{t("attendance.approval_rejection_action")}</Label>

                                    <RadioGroup

                                        value={String(values.rejectionActionType)}

                                        onValueChange={(value) =>

                                            setFieldValue("rejectionActionType", Number(value))

                                        }

                                        className="space-y-2"

                                    >

                                        <div className="flex items-center space-x-2">

                                            <RadioGroupItem

                                                value={String(AttendanceRejectionActionType.PENALTY_DEDUCTION)}

                                                id="reject-penalty"

                                            />

                                            <Label htmlFor="reject-penalty" className="font-normal">

                                                {t("attendance.approval_reject_penalty_deduction")}

                                            </Label>

                                        </div>

                                        <div className="flex items-center space-x-2">

                                            <RadioGroupItem

                                                value={String(AttendanceRejectionActionType.HALF_DAY_LEAVE)}

                                                id="reject-half-day"

                                            />

                                            <Label htmlFor="reject-half-day" className="font-normal">

                                                {t("attendance.approval_reject_half_day_leave")}

                                            </Label>

                                        </div>

                                        <div className="flex items-center space-x-2">

                                            <RadioGroupItem

                                                value={String(AttendanceRejectionActionType.FULL_DAY_ABSENT)}

                                                id="reject-absent"

                                            />

                                            <Label htmlFor="reject-absent" className="font-normal">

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
                                        <p
                                            className="text-sm rounded-md border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-100"
                                        >
                                            {t("attendance.approval_rejection_action_cascade_note")}
                                        </p>
                                    )}

                                </div>



                                {values.rejectionActionType === AttendanceRejectionActionType.PENALTY_DEDUCTION && (

                                    <div>

                                        <Label htmlFor="penaltyAmount">{t("attendance.approval_penalty_amount")}</Label>

                                        <Input

                                            id="penaltyAmount"

                                            type="number"

                                            min="0"

                                            step="0.01"

                                            placeholder={t("attendance.approval_enter_penalty_amount")}

                                            {...getFieldProps("penaltyAmount")}

                                        />

                                        <ErrorMessage

                                            name="penaltyAmount"

                                            component="span"

                                            className="pt-1 text-red-600 text-sm"

                                        />

                                    </div>

                                )}



                                <div>

                                    <Label htmlFor="rejectionReason">{t("attendance.approval_enter_reason")}</Label>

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

                            <DialogFooter>

                                <Button type="submit" disabled={btnLoading} className="w-full">

                                    {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("site.submit")}

                                </Button>

                            </DialogFooter>

                        </form>

                    </FormikProvider>

                </div>

            </DialogContent>

        </Dialog>

    );

};



export default AttendanceApprovalRejectModal;


