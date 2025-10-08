import MainLogo from "@/components/icons/mainLogo"
import { FormikProvider, useFormik, ErrorMessage } from "formik";
import H1 from "@/components/ui/h1"
import { Input } from "@/components/ui/input"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { useEffect, useState } from "react";
import { useMutation } from "react-query";
import { toast } from "react-toastify";
import { forgotPassword } from "@/actions/authAction";
import PhoneInput from "@/components/ui/phone-input";
import { Button } from "@/components/ui/button";
import { Loader } from "lucide-react";
import { forgotPasswordEmailValidationSchema, forgotPasswordMobileValidationSchema } from "@/validation/validations";
import { useTranslation } from "@/i18n/client";
import { createZodValidator, handleApiError } from "@/lib/validation";
import Image from "next/image";
import { forgetPawdCookieKeyName } from "@/actions/clientCommon";
import Cookies from "js-cookie";
import LanguageDropdown from "@/components/common/LanguageDropdown";

const ForgotPassword = () => {
    const params = useParams() as { lng: string; webUser: string };
    const { lng, webUser } = params;
    const { t } = useTranslation(lng, "validations");
    const [btnLoading, setBtnLoading] = useState(false);
    const [forgotPasswordMethod, setForgotPasswordMethod] = useState("email"); // "email" or "mobile"
    const [currentLang, setCurrentLang] = useState(lng || "en");
    const router = useRouter();
    const emailSchema = forgotPasswordEmailValidationSchema(t);
    const mobileSchema = forgotPasswordMobileValidationSchema(t);
    const schema = forgotPasswordMethod === "email" ? emailSchema : mobileSchema;

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            email: "",
            mobile: "",
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            try {
                const payload: any = {
                    type: forgotPasswordMethod === "email" ? 2 : 1,
                    ...(forgotPasswordMethod === "email"
                        ? { email: values.email }
                        : { mobile: values.mobile }),
                    loginUserType: webUser == "admin" ? 1 : webUser == "company" ? 3 :webUser == "site" ? 8 : 0,
                };
                await forgotPasswordApi(payload);
            } catch (error) {
                setBtnLoading(false);
            }
        },
    });

    const { handleSubmit, getFieldProps, setFieldError, setFieldValue, setFieldTouched, values } = formik;

    // React Query login mutation
    const { mutateAsync: forgotPasswordApi } = useMutation(
        async (data: any) => {
            const response = await forgotPassword(data);
            return response;
        },
        {
            onSuccess: async (data: any) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    const forgetPwdCookieName = forgetPawdCookieKeyName(webUser);
                    Cookies.set(forgetPwdCookieName, JSON.stringify({ verifyType: data?.data?.verifyType, type: data?.data?.type }))
                    const message = data?.message;
                    toast.success(message);
                    setBtnLoading(false);
                    router.push(`otp-verification?token=${data?.data?.token}`);
                }
                setBtnLoading(false);
            },
            onError: (error: any) => {
                setBtnLoading(false);
            },
        }
    );

    const toggleLoginMethod = () => {
        formik.resetForm();
        setForgotPasswordMethod(forgotPasswordMethod === "email" ? "mobile" : "email");
    };

    // Language change handler
    const handleLanguageChange = (langCode: string) => {
        setCurrentLang(langCode);
        document.cookie = `${webUser}-i18next=${langCode}; path=/; max-age=31536000`;
        document.documentElement.setAttribute('dir', langCode === 'ar' ? 'rtl' : 'ltr');
        document.documentElement.setAttribute('lang', langCode);
        router.push(`/${langCode}/${webUser}/auth/forgot-password`);
    };

    useEffect(() => {
        const preferredLang = document.cookie
                .split('; ')
                // .find(row => row.startsWith('preferred_language='))
                .find(row => row.startsWith(`${webUser}-i18next=`))
                ?.split('=')[1];
    
            const lang = preferredLang || currentLang;
            setCurrentLang(lang);
            document.documentElement.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
            document.documentElement.setAttribute('lang', lang);
      }, []);

    return (

        <div className="grid grid-cols-1 lg:grid-cols-5 xl:grid-cols-3 dark:bg-card rtl:flex-row-reverse">
            <div className="lg:col-span-3 xl:col-span-2 right-part">
                <div className="bg-contain bg-center h-full px-4 sm:px-6 py-10 lg:p-10 flex items-center justify-center bg-primary/50">
                    <Image src={'/assets/images/auth/auth.svg'} className="" alt="" height={680} width={680} />
                    {/* <H2 className={"text-white !leading-normal mt-auto"}>
                        {t("auth.login_description")} <br />
                        {t("auth.login_description1")}
                    </H2> */}
                </div>
            </div>

            <div className="lg:col-span-2 xl:col-span-1 left-part px-6 py-14 xl:py-20 lg:min-h-screen relative">
                {/* Language dropdown at top-right */}
                <LanguageDropdown 
                    currentLang={currentLang} 
                    onLanguageChange={handleLanguageChange}
                />
                
                <div className="flex flex-col max-w-md mx-auto h-full">
                    <Link href={`/${lng}/${webUser}`} className="hidden lg:block">
                        <MainLogo className="h-16 text-primary dark:text-white mx-auto" />
                    </Link>

                    <div className="lg:pt-12 xl:pt-16">
                        <H1 variant="h2" className="mb-5 text-primary">
                            {t("auth.forgot_password_title")}
                        </H1>
                        <p className="text-muted">
                            {forgotPasswordMethod === "email"
                                ? t("auth.forgot_password_email_description")
                                : t("auth.forgot_password_mobile_description")}
                        </p>

                        <FormikProvider value={formik}>
                            <form onSubmit={handleSubmit}>
                                <div className="grid grid-cols-1 gap-5 mb-3 mt-5">
                                    {/* Email input field */}
                                    {forgotPasswordMethod === "email" && (
                                        <div>
                                            <label htmlFor="email" className="block text-sm font-medium mb-2">
                                                {t("auth.email")}<span className='text-red-600'>*</span>
                                            </label>
                                            <Input
                                                type="email"
                                                id="email"
                                                placeholder={t("auth.enter_email")}
                                                {...getFieldProps("email")}
                                            />
                                            <ErrorMessage
                                                name="email"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>
                                    )}

                                    {/* Mobile input field */}
                                    {forgotPasswordMethod === "mobile" && (
                                        <div>
                                            <label htmlFor="mobile" className="block text-sm font-medium mb-2">
                                                {t("auth.mobile_no")}<span className='text-red-600'>*</span>
                                            </label>
                                            <PhoneInput
                                                field={{
                                                    name: "mobile",
                                                    value: formik.values.mobile,
                                                    onChange: (value: string) => setFieldValue("mobile", value),
                                                    onBlur: () => setFieldTouched("mobile", true),
                                                }}
                                            />
                                            <ErrorMessage
                                                name="mobile"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>
                                    )}

                                    <Button type="submit" disabled={btnLoading} size={"sm"}>
                                        {btnLoading ? <Loader /> : t("auth.verify")}
                                    </Button>

                                    <div className="text-center">
                                        <button
                                            type="button"
                                            onClick={toggleLoginMethod}
                                            className="text-primary hover:underline text-sm"
                                        >
                                            {forgotPasswordMethod === "email"
                                                ? t("auth.forgot_password_with_mobile")
                                                : t("auth.forgot_password_with_email")}
                                        </button>
                                    </div>
                                </div>
                            </form>
                        </FormikProvider>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default ForgotPassword;