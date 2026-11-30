"use client";

import MainLogo from "@/components/icons/mainLogo";
import { FormikProvider, useFormik } from "formik";
import H1 from "@/components/ui/h1";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useMutation } from "react-query";
import { toast } from "react-toastify";
import { verifyOtp, resendOtp } from "@/actions/authAction";
import { Button } from "@/components/ui/button";
import { Loader } from "lucide-react";
import { otpVerifySchema } from "@/validation/validations";
import { useTranslation } from "@/i18n/client";
import CustomInputOtp from "@/components/ui/custom-input-otp-forgot-password";
import Cookies from "js-cookie";
import { createZodValidator, handleApiError } from "@/lib/validation";
import Image from "next/image";
import { forgetPawdCookieKeyName } from "@/actions/clientCommon";
import { isEmpty } from "lodash";
import LanguageDropdown from "@/components/common/LanguageDropdown";
import { isRtlLanguage } from "@/i18n/settings";

const OtpVerify = () => {
    const params = useParams() as { lng: string; webUser: string };
    const { lng, webUser } = params;
    const { t } = useTranslation(lng, "validations");
    const [btnLoading, setBtnLoading] = useState(false);
    const [resendTimer, setResendTimer] = useState(60);
    const [canResend, setCanResend] = useState(false);
    const [currentLang, setCurrentLang] = useState(lng || "en");

    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const token = searchParams.get("token");

    const router = useRouter();
    const forgetPwdCookieName = forgetPawdCookieKeyName(webUser);
    const forgotData = Cookies.get(forgetPwdCookieName);
    const parsedForgotData = forgotData ? JSON.parse(forgotData) : {};

    useEffect(() => {
        if (isEmpty(token)) {
            router.push(`forgot-password`);
        } else if (
            Object.keys(parsedForgotData)?.length == 0 &&
            parsedForgotData?.verifyType == undefined &&
            parsedForgotData?.verifyType == null
        ) {
            router.push(`login`);
        } else if (parsedForgotData?.verify) {
            router.push(`reset-password?token=${parsedForgotData?.token}`);
        }
    }, [parsedForgotData, token]);

    const schema = otpVerifySchema(t);
    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            otp: "",
            token: token,
            verifyType: parsedForgotData.verifyType ?? "",
            type: parsedForgotData.type ?? "",
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            const payload: any = {
                ...values,
                loginUserType: webUser == "admin" ? 1 : webUser == "company" ? 3 : webUser == "site" ? 6 : 0,
            };
            try {
                if (parsedForgotData?.verifyType !== undefined && parsedForgotData?.verifyType !== null) {
                    setBtnLoading(true);
                    await verifyOtpApi(payload);
                } else {
                    toast.error(t("auth.invalid_user"));
                }
            } catch (error) {
                setBtnLoading(false);
            }
        },
    });

    const { handleSubmit, getFieldProps, setFieldError, setFieldValue, values } = formik;

    // Countdown timer logic
    useEffect(() => {
        if (!canResend) {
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
    }, [canResend]);

    const handleResendOtp = async () => {
        if (!canResend) return;
        try {
            setFieldValue("otp", "");
            const response = await resendOtp({
                preToken: token ?? "",
                type: values.type,
                loginUserType: webUser == "admin" ? 1 : webUser == "company" ? 3 : webUser == "site" ? 6 : 0,
            });

            const { message, data, error } = response;

            const errorStatus = data?.status;
            if (errorStatus == 2 || error) {
                handleApiError(data?.error || error, setFieldError);
            }

            if (message) toast.success(message);

            if (data?.token) {
                setFieldValue("token", data.token);
                const newSearchParams = new URLSearchParams(searchParams.toString());
                newSearchParams.set("token", data.token);
                router.replace(`${window.location.pathname}?${newSearchParams.toString()}`);
                setCanResend(false);
                setResendTimer(60);
            }
        } catch (err) {
            toast.error("Failed to resend OTP");
        }
    };

    // Language change handler
    const handleLanguageChange = (langCode: string) => {
        setCurrentLang(langCode);
        document.cookie = `${webUser}-i18next=${langCode}; path=/; max-age=31536000`;
        document.documentElement.setAttribute("dir", isRtlLanguage(langCode) ? "rtl" : "ltr");
        document.documentElement.setAttribute("lang", langCode);
        router.push(`/${langCode}/${webUser}/auth/otp-verification?token=${token}`);
    };

    const { mutateAsync: verifyOtpApi } = useMutation(
        async (data: any) => {
            const response = await verifyOtp(data);
            return response;
        },
        {
            onSuccess: async (data: any) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    toast.success(data?.message);
                    setBtnLoading(false);
                    const forgetPwdCookieName = forgetPawdCookieKeyName(webUser);
                    Cookies.set(
                        forgetPwdCookieName,
                        JSON.stringify({
                            verifyType: parsedForgotData.verifyType,
                            type: parsedForgotData?.type,
                            token: data?.data?.token,
                            verify: true,
                        })
                    );
                    router.push(`reset-password?token=${data?.data?.token}`);
                }
                setBtnLoading(false);
            },
            onError: (error: any) => {
                setBtnLoading(false);
            },
        }
    );

    useEffect(() => {
        const preferredLang = document.cookie
            .split("; ")
            // .find(row => row.startsWith('preferred_language='))
            .find((row) => row.startsWith(`${webUser}-i18next=`))
            ?.split("=")[1];

        const lang = preferredLang || currentLang;
        setCurrentLang(lang);
        document.documentElement.setAttribute("dir", isRtlLanguage(lang) ? "rtl" : "ltr");
        document.documentElement.setAttribute("lang", lang);
    }, []);

    return (
        <div className="grid grid-cols-1 lg:grid-cols-5 xl:grid-cols-3 dark:bg-card rtl:flex-row-reverse">
            <div className="lg:col-span-3 xl:col-span-2 right-part">
                <div className="bg-contain bg-center h-full px-4 sm:px-6 py-10 lg:p-10 flex items-center justify-center bg-primary/50">
                    <Image src={"/assets/images/auth/auth01.svg"} className="" alt="" height={680} width={680} />
                    {/* <H2 className={"text-white !leading-normal mt-auto"}>
                        {t("auth.login_description")} <br />
                        {t("auth.login_description1")}
                    </H2> */}
                </div>
            </div>

            <div className="lg:col-span-2 xl:col-span-1 left-part px-6 py-10 xl:p-10 lg:min-h-screen relative">
                {/* Language dropdown at top-right */}
                <LanguageDropdown currentLang={currentLang} onLanguageChange={handleLanguageChange} />

                <div className="flex flex-col max-w-md mx-auto h-full">
                    <Link href={`/${lng}/${webUser}`} className="hidden lg:block mt-10 lg:mt-16">
                        <MainLogo className="h-16 text-primary dark:text-white mx-auto" />
                    </Link>

                    <div className="lg:pt-12 xl:pt-16 text-center">
                        <H1 variant="h2" className="mb-5 text-primary">
                            {t("auth.verification")}
                        </H1>
                        <p className="text-muted">{t("auth.verification_details")}</p>

                        <FormikProvider value={formik}>
                            <form onSubmit={handleSubmit}>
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
                                                    className="text-primary dark:text-gray-300 hover:underline cursor-pointer"
                                                    onClick={handleResendOtp}
                                                >
                                                    {t("auth.send_again")}
                                                </span>
                                            </p>
                                        ) : (
                                            <p className="text-sm text-gray-400">
                                                {t("auth.resend_otp_in")} <span className="text-primary dark:text-gray-300">{resendTimer}</span>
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
                </div>
            </div>
        </div>
    );
};

export default OtpVerify;
