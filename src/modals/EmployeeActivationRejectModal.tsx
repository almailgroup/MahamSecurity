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
    approveRejectEmployeeActivationRequestApi,
    EmployeeActivationRequestPayload,
} from "@/actions/employeeActivationRequestAction";
import { employeeActivationRejectValidationSchema } from "@/validation/validations";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";

interface Props {
    open: boolean;
    close: () => void;
    editData: EmployeeActivationRequestPayload | null;
    t: (key: string) => string;
}

const EmployeeActivationRejectModal: FC<Props> = ({ open, close, editData, t }) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const schema = employeeActivationRejectValidationSchema(t);

    const { mutateAsync: rejectApi } = useMutation(
        async (data: { requestId: string; status: number; rejectReason: string }) => {
            return await approveRejectEmployeeActivationRequestApi(data);
        },
        {
            onSuccess: (data) => {
                if (data?.status === 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    toast.success(data?.message || t("employee_activation_request.reject_success"));
                    handleClose();
                    queryClient.invalidateQueries(["employee-activation-request-list"]);
                    queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
                    queryClient.invalidateQueries(["todayAttendanceSummary"]);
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
            rejectReason: "",
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            try {
                await rejectApi({
                    requestId: editData?._id ?? "",
                    status: 3,
                    rejectReason: values.rejectReason,
                });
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
                if (!v) handleClose();
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{t("employee_activation_request.reject_reason")}</DialogTitle>
                </DialogHeader>
                <div className="dialog-body">
                    <FormikProvider value={formik}>
                        <form onSubmit={handleSubmit} className="flex flex-col">
                            <div className="px-6 pt-5 pb-4 space-y-4">
                                <div>
                                    <label htmlFor="rejectReason" className="block text-sm font-medium text-foreground mb-1">
                                        {t("employee_activation_request.reject_reason")}
                                        <span className="text-red-500 ms-1">*</span>
                                    </label>
                                    <Input
                                        id="rejectReason"
                                        type="text"
                                        placeholder={t("employee_activation_request.enter_reject_reason")}
                                        {...getFieldProps("rejectReason")}
                                    />
                                    <ErrorMessage
                                        name="rejectReason"
                                        component="span"
                                        className="pt-1 text-red-600 text-sm"
                                    />
                                </div>
                            </div>
                            <DialogFooter>
                                <Button type="submit" disabled={btnLoading} className="w-full">
                                    {btnLoading ? (
                                        <Loader className="w-4 h-4 animate-spin" />
                                    ) : (
                                        t("site.submit")
                                    )}
                                </Button>
                            </DialogFooter>
                        </form>
                    </FormikProvider>
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default EmployeeActivationRejectModal;
