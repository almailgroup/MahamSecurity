import { google2faCheck } from "@/actions/authAction";
import { Button } from "@/components/ui/button";
import CustomInputOtp from "@/components/ui/custom-input-otp";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { twoFaValidationSchema } from "@/validation/validations";
import { FormikProvider, useFormik } from "formik";
import { Loader } from "lucide-react";
import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "react-query";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { toast } from "react-toastify";

type GoogleAuthenticatorModalProps = {
    isOpen: boolean;
    setIsOpen: any;
    adminData: any;
    close: () => void;
    messageStatus: number;
    t: (key: string) => string;
};

export function GoogleAuthenticatorModal({
    isOpen,
    setIsOpen,
    close,
    adminData,
    messageStatus,
    t,
}: GoogleAuthenticatorModalProps) {
    const schema = twoFaValidationSchema(t);
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);

    const { mutateAsync: google2faCheckApi } = useMutation(
        async (data: any) => {
            const response = await google2faCheck(data);
            return response;
        },
        {
            onSuccess: async (data) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    toast.success(data.message);
                    queryClient.invalidateQueries(["adminProfile"]);
                    setBtnLoading(false);
                    setIsOpen(false);
                }
                setBtnLoading(false);
            },
            onError: (error: any) => {
                setBtnLoading(false);
            },
        }
    );

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            otp: "",
            email: adminData.email ?? "",
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            try {
                await google2faCheckApi(values);
            } catch (error) {
                setBtnLoading(false);
            }
        },
    });

    const { handleSubmit, setFieldError, resetForm } = formik;

    useEffect(() => {
        if (isOpen) {
            resetForm();
        }
    }, [isOpen, messageStatus, resetForm]);

    useHeadlessDialogEscapeClose(isOpen, close);

    return (
        <Dialog
            open={isOpen}
            onOpenChange={v => {
                if (!v) close();
            }}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>
                        {messageStatus == 0
                            ? t("authenticator.enable")
                            : messageStatus == 1
                                ? t("authenticator.disable")
                                : t("authenticator.enter_code")}
                    </DialogTitle>
                </DialogHeader>
                <div className="dialog-body">
                    <FormikProvider value={formik}>
                        <form onSubmit={handleSubmit} className="flex flex-col">
                            <div className="px-6 pt-5 pb-4 space-y-4 flex flex-col items-center">
                                <CustomInputOtp
                                    key={`google-auth-otp-${isOpen ? "open" : "closed"}-${messageStatus}`}
                                    errorClassName="w-full flex items-center justify-center pt-4"
                                    className=""
                                    formik={formik}
                                    handleSubmit={handleSubmit}
                                />
                            </div>
                            <DialogFooter>
                                <Button type="submit" disabled={btnLoading} className="w-full">
                                    {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("auth.verify")}
                                </Button>
                            </DialogFooter>
                        </form>
                    </FormikProvider>
                </div>
            </DialogContent>
        </Dialog>
    );
}
