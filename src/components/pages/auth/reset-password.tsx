import MainLogo from "@/components/icons/mainLogo"
import { FormikProvider, useFormik, ErrorMessage } from "formik";
import H1 from "@/components/ui/h1"
import Link from "next/link"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react";
import { useMutation } from "react-query";
import { toast } from "react-toastify";
import { resetPassword } from "@/actions/authAction";
import { Button } from "@/components/ui/button";
import { Loader } from "lucide-react";
import { resetPasswordSchema } from "@/validation/validations";
import { useTranslation } from "@/i18n/client";
import Cookies from "js-cookie";
import { InputPassWord } from "@/components/ui/input-password";
import { createZodValidator, handleApiError } from "@/lib/validation";
import Image from "next/image";
import { forgetPawdCookieKeyName } from "@/actions/clientCommon";
import { isEmpty } from "lodash";
import LanguageDropdown from "@/components/common/LanguageDropdown";

const ResetPassword = () => {
    const params = useParams() as { lng: string; webUser: string };
    const { lng, webUser } = params;
    const { t } = useTranslation(lng, "validations");
    const [btnLoading, setBtnLoading] = useState(false);
    const [currentLang, setCurrentLang] = useState(lng || "en");
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const token = searchParams.get('token')
    const schema = resetPasswordSchema(t)
    const router = useRouter();
    const forgetPwdCookieName = forgetPawdCookieKeyName(webUser);
    const forgotData = Cookies.get(forgetPwdCookieName);
    const parsedForgotData = forgotData ? JSON.parse(forgotData) : {};
    useEffect(() => {
        if(isEmpty(token)){
            router.push(`forgot-password`);
        }else if(Object.keys(parsedForgotData)?.length === 0 && parsedForgotData?.type == undefined && parsedForgotData?.type == null){
            router.push(`login`);
        }
    },[parsedForgotData, token])
    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            password: "",
            confirmPassword: "",
            token: token,
            type: parsedForgotData.type ?? "",
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            const payload: any = {
                ...values,
                loginUserType: webUser == "admin" ? 1 : webUser == "company" ? 3 :webUser == "site" ? 8 : 0,
            };
            try {
                if (parsedForgotData?.type !== undefined && parsedForgotData?.type !== null) {
                    setBtnLoading(true);
                    await resetPasswordApi(payload);
                }else{
                    toast.error(t("auth.invalid_user"))
                }
            } catch (error) {
                setBtnLoading(false);
            }
        },
    });

    const { handleSubmit, getFieldProps, setFieldError, setFieldValue, setFieldTouched, values } = formik;

    const { mutateAsync: resetPasswordApi } = useMutation(
        async (data: any) => {
            const response = await resetPassword(data);
            return response;
        },
        {
            onSuccess: async (data: any) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    Cookies.remove(forgetPwdCookieName)
                    const message = data?.message;
                    toast.success(message);
                    setBtnLoading(false);
                    router.push(`auth/login`);
                }
                setBtnLoading(false);
            },
            onError: (error: any) => {
                setBtnLoading(false);
            },
        }
    );

    // Language change handler
    const handleLanguageChange = (langCode: string) => {
        setCurrentLang(langCode);
        document.cookie = `${webUser}-i18next=${langCode}; path=/; max-age=31536000`;
        document.documentElement.setAttribute('dir', langCode === 'ar' ? 'rtl' : 'ltr');
        document.documentElement.setAttribute('lang', langCode);
        router.push(`/${langCode}/${webUser}/auth/reset-password?token=${token}`);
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

            <div className="lg:col-span-2 xl:col-span-1 left-part px-6 py-10 xl:p-10 lg:min-h-screen relative">
                {/* Language dropdown at top-right */}
                <LanguageDropdown 
                    currentLang={currentLang} 
                    onLanguageChange={handleLanguageChange} 
                />
                
                <div className="flex flex-col max-w-md mx-auto h-full">
                    <Link href={`/${lng}/${webUser}`} className="hidden lg:block">
                        <MainLogo className="h-10 text-primary dark:text-white" />
                    </Link>

                    <div className="lg:pt-16 xl:pt-20">
                        <H1 variant="h2" className="mb-5 text-primary">
                            {t("auth.reset_password")}
                        </H1>
                        <p className="text-muted">
                            {t("auth.reset_password_description")}
                        </p>

                        <FormikProvider value={formik}>
                            <form onSubmit={handleSubmit}>
                                <div className="grid grid-cols-1 gap-4 mt-5">
                                    <div className="md:col-span-2">
                                        <label
                                            htmlFor="password"
                                            className="block text-sm font-medium"
                                        >
                                            {t("auth.Password")}<span className='text-red-600'>*</span>
                                        </label>
                                        <InputPassWord
                                            // labelText={t("auth.Password")}
                                            type="password"
                                            {...getFieldProps("password")}
                                            size="lg"
                                            groupClassName="mb-0"
                                            placeholder={t("auth.enter_password")}
                                        />
                                        <ErrorMessage
                                            name="password"
                                            component="span"
                                            className="text-red-600 text-sm block mt-[2px]"
                                        />
                                    </div>

                                    <div className="md:col-span-2">
                                        <label
                                            htmlFor="confirmPassword"
                                            className="block text-sm font-medium"
                                        >
                                            {t("general_module.confirm_password")}<span className='text-red-600'>*</span>
                                        </label>
                                        <InputPassWord
                                            // labelText={t("general_module.confirm_password")}
                                            type="password"
                                            {...getFieldProps("confirmPassword")}
                                            size="lg"
                                            groupClassName="mb-0"
                                            placeholder={t("auth.enter_confirm_password")}
                                        />
                                        <ErrorMessage
                                            name="confirmPassword"
                                            component="span"
                                            className="text-red-600 text-sm block mt-[2px]"
                                        />
                                    </div>

                                    <div className="md:col-span-2">
                                        <Button type="submit" disabled={btnLoading} size="sm" className="w-full">
                                            {btnLoading ? <Loader /> : t("auth.save")}
                                        </Button>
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

export default ResetPassword;