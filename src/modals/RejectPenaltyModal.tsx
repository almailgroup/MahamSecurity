"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FC, useState, useEffect } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { createZodValidator } from "@/lib/validation";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { rejectPenaltyValidationSchema } from "@/validation/validations";

interface Props {
    open: boolean;
    close: () => void;
    onSubmit: (rejectReason: string) => Promise<void>;
    t: (key: string) => string;
}

const RejectPenaltyModal: FC<Props> = ({ open, close, onSubmit, t }) => {
    const [btnLoading, setBtnLoading] = useState(false);
    const schema = rejectPenaltyValidationSchema(t);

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
                await onSubmit(values.rejectReason);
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

    const { handleSubmit, resetForm, getFieldProps } = formik;

    useEffect(() => {
        if (!open) {
            resetForm();
        }
    }, [open, resetForm]);

    useHeadlessDialogEscapeClose(open, handleClose);

    return (
        <Dialog
            open={open}
            onOpenChange={(v) => {
                if (!v) handleClose();
            }}
        >
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>{t("penalty.reject_reason")}</DialogTitle>
                </DialogHeader>
                <div className="dialog-body">
                    <FormikProvider value={formik}>
                        <form onSubmit={handleSubmit} className="flex flex-col">
                            <div className="px-6 pt-4 pb-4 space-y-4">
                                <div>
                                    <label htmlFor="rejectReason" className="block text-sm font-medium text-foreground mb-1">
                                        {t("penalty.reject_reason")}
                                        <span className="text-red-500 ms-1">*</span>
                                    </label>
                                    <Input
                                        id="rejectReason"
                                        type="text"
                                        placeholder={t("penalty.enter_reject_reason")}
                                        {...getFieldProps("rejectReason")}
                                    />
                                    <ErrorMessage
                                        name="rejectReason"
                                        component="span"
                                        className="pt-1 text-red-600 text-sm"
                                    />
                                </div>
                            </div>
                            <DialogFooter className="px-6 pb-4">
                                <Button type="submit" disabled={btnLoading} className="w-full">
                                    {btnLoading ? "Loading..." : t("penalty.reject")}
                                </Button>
                            </DialogFooter>
                        </form>
                    </FormikProvider>
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default RejectPenaltyModal;
