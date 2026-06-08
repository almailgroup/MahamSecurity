"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FC, useState } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQueryClient } from "react-query";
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
import { attendanceApprovalRejectValidationSchema } from "@/validation/validations";

interface Props {
    open: boolean;
    close: () => void;
    editData: AttendanceApprovalPayload | null;
    t: (key: string) => string;
}

const AttendanceApprovalRejectModal: FC<Props> = ({ open, close, editData, t }) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const schema = attendanceApprovalRejectValidationSchema(t);

    const { mutateAsync: rejectApprovalApi } = useMutation(
        async (data: RejectAttendanceApprovalPayload) => rejectAttendanceApproval(data),
        {
            onSuccess: (data) => {
                if (data?.status == 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    toast.success(data?.message);
                    handleClose();
                    queryClient.invalidateQueries(["attendance-approval-list"]);
                    queryClient.invalidateQueries(["attendance-approval-detail"]);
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
            approvalRequestId: editData?._id ?? "",
            rejectionReason: "",
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            try {
                await rejectApprovalApi(values);
            } catch {
                setBtnLoading(false);
            }
        },
    });

    const handleClose = () => {
        close();
        resetForm();
        setBtnLoading(false);
    };

    const { handleSubmit, resetForm, getFieldProps, setFieldError } = formik;

    useHeadlessDialogEscapeClose(open, handleClose);

    return (
        <Dialog
            open={open}
            onOpenChange={(v) => {
                if (!v) close();
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{t("attendance.approval_reject_reason")}</DialogTitle>
                </DialogHeader>
                <div className="dialog-body">
                    <FormikProvider value={formik}>
                        <form onSubmit={handleSubmit} className="flex flex-col">
                            <div className="px-6 pt-5 pb-4 space-y-4">
                                <div>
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
