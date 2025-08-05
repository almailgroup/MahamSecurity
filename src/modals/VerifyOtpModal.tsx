"use client";
import { Button } from "@/components/ui/button";
import { FC, useState, useEffect } from "react";
import { useFormik, FormikProvider } from "formik";
import { toast } from "react-toastify";
import { Loader, X } from "lucide-react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { resendOtp, verifyOtp } from "@/actions/authAction";
import CustomInputOtp from "@/components/ui/custom-input-otp-forgot-password";
import { otpVerifySchema } from "@/validation/validations";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useParams } from "next/navigation";

interface VerifyOtpModalProps {
    open: boolean;
    close: () => void;
    token?: string;
    setUpdateEmailModalOpen?: any;
    setUpdateMobileModalOpen?: any;
    setUserCredData?: any
    userCredData?: any
    t: (key: string) => string
}

const VerifyOtpModal: FC<VerifyOtpModalProps> = ({
    open,
    close,
    setUpdateEmailModalOpen,
    setUpdateMobileModalOpen,
    setUserCredData,
    userCredData, t
}) => {
    const params = useParams() as { lng: string; webUser: string };
    const { lng, webUser } = params;
    const [btnLoading, setBtnLoading] = useState(false);
    const [resendTimer, setResendTimer] = useState(60);
    const [canResend, setCanResend] = useState(false);
    const useStore = useAuthStore();
    const { userAuthData, updateUserAuthData } = useStore();

    const schema = otpVerifySchema(t);

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            otp: "",
            token: userAuthData?.token ?? "",
            verifyType: userAuthData?.verifyType ?? "",
            type: userAuthData?.type ?? "",
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            try {
                await handleVerifyOtp(values);
            } catch (error) {
                setBtnLoading(false);
            }
        },
    });

    const {
        handleSubmit,
        getFieldProps,
        setFieldError,
        setFieldValue,
        values,
    } = formik;

    // Countdown timer logic
    useEffect(() => {
        if (open && !canResend) {
            const timer = setInterval(() => {
                setResendTimer((prev) => {
                    if (prev <= 1) {
                        clearInterval(timer);
                        setCanResend(true);
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);
            return () => clearInterval(timer);
        }
    }, [canResend, open]);

    // Reset timer when modal opens
    useEffect(() => {
        if (open) {
            setResendTimer(60);
            setCanResend(false);
        }
    }, [open]);

    const handleResendOtp = async () => {
        if (!canResend) return;
        try {
            setFieldValue("otp", "");
            const response = await resendOtp({
                preToken: userAuthData?.token,
                type: userAuthData?.type,
                loginUserType: webUser == "admin" ? 1 : webUser == "company" ? 3 : webUser == "site" ? 8 : 0,
            });
            const { message, data, error } = response;
            const errorStatus = data?.status;
            if (errorStatus == 2 || error) {
                handleApiError(data?.error || error, setFieldError);
            }
            if (message) toast.success(message);
            if (data?.token) {
                setFieldValue("token", data.token);
                updateUserAuthData({ ...userAuthData, token: data.token });
                setCanResend(false);
                setResendTimer(10);
            }
        } catch (error: any) {
            if (error?.error) {
                toast.error(error?.error)
            } else {
                toast.error("Failed to resend OTP");
            }
        }
    };

    const handleVerifyOtp = async (values: any) => {
        const payload: any = {
            ...values,
            otp: Number(values.otp),
            token: userAuthData?.token,
            type: userAuthData?.type,
            loginUserType: webUser == "admin" ? 1 : webUser == "company" ? 3 : webUser == "site" ? 8 : 0,
        };

        try {
            const { data, message, error } = await verifyOtp(payload);
            setBtnLoading(false);
            if (error) {
                toast.error(error?.error);
            }

            if (message) {
                toast.success(message);
                formik.resetForm();
                close();

                // For Email
                if (userAuthData?.type === 2) {
                    if (userAuthData?.isFirstTimeForEmail === true) {
                        setUpdateEmailModalOpen(true);
                        updateUserAuthData({
                            ...userAuthData,
                            token: data?.token,
                            verifyType: data?.verifyType,
                            isFirstTimeForEmail: false,
                        });
                    } else {
                        updateUserAuthData({
                            ...userAuthData,
                            emailToken: data?.token,
                        });
                        setUserCredData({ ...userCredData, email: userAuthData.email });
                    }
                }

                // Additional check — verifyType === 3
                if (data?.verifyType === 3) {
                    updateUserAuthData({
                        ...userAuthData,
                        emailToken: data?.token,
                        mobileToken: data?.token,
                    });
                }

                // For Phone
                if (userAuthData?.type === 1) {
                    if (userAuthData?.isFirstTimeForMobile === true) {
                        setUpdateMobileModalOpen(true);
                        updateUserAuthData({
                            ...userAuthData,
                            token: data?.token,
                            verifyType: data?.verifyType,
                            isFirstTimeForMobile: false,
                        });
                    } else {
                        updateUserAuthData({
                            ...userAuthData,
                            mobileToken: data?.token,
                        });
                        setUserCredData({ ...userCredData, mobile: userAuthData.mobile });
                    }
                }
            }

        } catch (error: any) {
            setBtnLoading(false);
            toast.error(error);
        }
    };

    return (
        <Dialog open={open} as="div" className="relative z-20 focus:outline-none" onClose={close}>
            <DialogBackdrop className="fixed inset-0 bg-black/60" />
            <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
                <div className="flex min-h-full items-center justify-center p-4">
                    <DialogPanel
                        transition
                        className="w-full max-w-md rounded-xl shadow-lg dark:shadow-secondary/30 bg-white dark:bg-[#050505] backdrop-blur-2xl duration-300 ease-out data-[closed]:transform-[scale(95%)] data-[closed]:opacity-0"
                    >
                        <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                            <DialogTitle as="h3" className="text-lg font-semibold leading-none tracking-tight text-center">
                                {t("general_module.verify_otp")}
                            </DialogTitle>
                            <Button onClick={close} variant={"outline"} className="absolute right-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg">
                                <X className="h-3 w-3" />
                            </Button>
                        </div>
                        <div className="dialog-body">
                            <FormikProvider value={formik}>
                                <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
                                    <div className="grid grid-cols-1 gap-5 mb-3 mt-5">
                                        <div className="mb-3">
                                            <CustomInputOtp
                                                errorClassName="ms-14"
                                                className=""
                                                formik={formik}
                                                handleSubmit={handleSubmit}
                                            />
                                        </div>

                                        <div className="text-center mb-5">
                                            {canResend ? (
                                                <p className="text-sm text-gray-400">
                                                    {t("auth.didnot_get_code")}&nbsp;
                                                    <span
                                                        className="text-primary hover:underline cursor-pointer"
                                                        onClick={handleResendOtp}
                                                    >
                                                        {t("auth.send_again")}
                                                    </span>
                                                </p>
                                            ) : (
                                                <p className="text-sm text-gray-400">
                                                    {t("auth.resend_otp_in")}{" "}
                                                    <span className="text-primary">{resendTimer}</span>
                                                </p>
                                            )}
                                        </div>
                                        <Button type="submit" disabled={true} size="sm">
                                            {btnLoading ? <Loader /> : t("auth.verify_and_continue")}
                                        </Button>
                                    </div>
                                </form>
                            </FormikProvider>
                        </div>
                    </DialogPanel>
                </div>
            </div>
        </Dialog>
    );
};

export default VerifyOtpModal;