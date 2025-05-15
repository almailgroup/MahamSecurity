import { google2faCheck } from "@/actions/authAction";
import { Button } from "@/components/ui/button";
import CustomInputOtp from "@/components/ui/custom-input-otp";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { useTranslation } from "@/i18n/client";
import { twoFaValidationSchema } from "@/validation/validations";
import { FormikProvider, useFormik, ErrorMessage } from "formik";
import { Loader } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useMutation, useQueryClient } from "react-query";
import { toast } from "react-toastify";


type GoogleAuthenticatorModalProps = {
    isOpen: boolean;
    setIsOpen: any;
    adminData: any;
    close: () => void;
    messageStatus: number;
    t: (key: string) => string;
}

export function GoogleAuthenticatorModal({ isOpen, setIsOpen, close, adminData, messageStatus, t }: GoogleAuthenticatorModalProps) {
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
                toast.success(data.message);
                queryClient.invalidateQueries(["adminProfile"]);
                setIsOpen(false);
            },
            onError: (error: any) => {
                const errorData = error?.data?.error;
                if (errorData) {
                    toast.error(errorData);
                } else {
                    toast.error("Something went wrong! Please try again");
                }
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
        validate: async (values) => {
            try {
                schema.parse(values);
                return {};
            } catch (error: any) {
                return error.errors.reduce((acc: any, curr: any) => {
                    acc[curr.path[0]] = curr.message;
                    return acc;
                }, {});
            }
        },
        onSubmit: async (values) => {
            setBtnLoading(true);
            try {
                await google2faCheckApi(values);
            } catch (error) {
                setBtnLoading(false);
            }
        },
    });

    const { handleSubmit, values } = formik;

    return (
        <Dialog open={isOpen} onOpenChange={(open) => { if (!open) setIsOpen(false); }} >
            <DialogContent className="xsm:max-w-[530px]">
                <DialogHeader>

                    <DialogTitle className="text-center">
                        {messageStatus == 0
                            ? t("authenticator.enable")
                            : messageStatus == 1
                                ? t("authenticator.disable")
                                : t("authenticator.enter_code")}
                    </DialogTitle>
                </DialogHeader>
                <div className="">
                    <FormikProvider value={formik}>
                        <form onSubmit={handleSubmit}>
                            <div className="grid grid-cols-1 gap-5 mb-3 mt-5">
                                <div className="mb-6">
                                    {/* Custom OTP Input - Auto submits when last digit is entered */}
                                    <CustomInputOtp errorClassName="ms-14" className="" formik={formik} handleSubmit={handleSubmit} />
                                </div>
                            </div>
                            <div className="text-center">
                                <Button type="submit" disabled={btnLoading || values.otp.length !== 6} size="sm">
                                    {btnLoading ? <Loader /> : t("auth.verify_and_continue")}
                                </Button>
                            </div>
                        </form>
                    </FormikProvider>
                </div>
            </DialogContent>
        </Dialog>
    )
}
