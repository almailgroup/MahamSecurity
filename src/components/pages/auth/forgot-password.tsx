import MainLogo from "@/components/icons/mainLogo"
import { FormikProvider, useFormik, ErrorMessage } from "formik";
import H1 from "@/components/ui/h1"
import H2 from "@/components/ui/h2"
import { Input } from "@/components/ui/input"
import { ImagePath } from "@/Constant"
import Link from "next/link"
import Cookies from "js-cookie";
import { useParams, useRouter } from "next/navigation"
import { useState } from "react";
import { useMutation } from "react-query";
import { toast } from "react-toastify";
import { forgotPassword } from "@/actions/authAction";
import PhoneInput from "@/components/ui/phone-input";
import { Button } from "@/components/ui/button";
import { Loader } from "lucide-react";
import { forgotPasswordEmailValidationSchema, forgotPasswordMobileValidationSchema } from "@/validation/validations";
import { useTranslation } from "@/i18n/client";
import { authStore } from "@/context/AuthProvider";

const ForgotPassword = () => {
    const { lng } = useParams();
    const { t } = useTranslation(lng, "validations");
    const [btnLoading, setBtnLoading] = useState(false);
    const [forgotPasswordMethod, setForgotPasswordMethod] = useState("email"); // "email" or "mobile"
    const router = useRouter();
    const emailSchema = forgotPasswordEmailValidationSchema(t);
    const mobileSchema = forgotPasswordMobileValidationSchema(t);
    const { updateAdminData } = authStore();

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            email: "",
            mobile: "",
        },
        validateOnBlur: false,
        validate: async (values) => {
            try {
                const schema = forgotPasswordMethod === "email" ? emailSchema : mobileSchema;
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
                const payload: any = {
                    type: forgotPasswordMethod === "email" ? 2 : 1,
                    ...(forgotPasswordMethod === "email"
                        ? { email: values.email }
                        : { mobile: values.mobile }),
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
                console.log(data, "forgot data");

                const message = data?.message;
                toast.success(message);
                setBtnLoading(false);
                Cookies.set("forgot-data", JSON.stringify({
                    verifyType: data?.data?.verifyType,
                    type: data?.data?.type,
                }));
                router.push(`/${lng}/auth/otp-verification?token=${data?.data?.token}`);
            },
            onError: (error: any) => {
                setBtnLoading(false);
                const errorData = error?.data?.errors;
                const dataError = error?.data?.error;
                const errorMessage = error?.data?.message;
                if (errorData) {
                    Object.keys(errorData).forEach((key) => {
                        setFieldError(key, errorData[key]);
                    });
                } else {
                    toast.error(errorMessage || dataError || "Something went wrong! Please try again.");
                }
            },
        }
    );

    const toggleLoginMethod = () => {
        setForgotPasswordMethod(forgotPasswordMethod === "email" ? "mobile" : "email");
    };
    return (

        <div className="grid grid-cols-1 lg:grid-cols-5 xl:grid-cols-3">
            <div className="lg:col-span-3 xl:col-span-2 right-part">
                <div
                    style={{ backgroundImage: `url(${ImagePath}/auth/login-bg.webp)` }}
                    className="bg-cover bg-center h-full px-4 sm:px-6 py-10 lg:p-10 lg:flex flex-col lg:items-start lg:justify-between"
                >
                    <H2 className={"text-white !leading-normal mt-auto"}>
                        {t("auth.login_description")} <br />
                        {t("auth.login_description1")}
                    </H2>
                </div>
            </div>

            <div className="lg:col-span-2 xl:col-span-1 left-part px-6 py-10 xl:p-10 lg:min-h-screen">
                <div className="flex flex-col max-w-md mx-auto h-full">
                    <Link href={`/${lng}/dashboard`} className="hidden lg:block">
                        <MainLogo className="h-10 text-primary dark:text-white" />
                    </Link>

                    <div className="lg:pt-16 xl:pt-20">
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
                                                {t("auth.email")}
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
                                                {t("auth.mobile_no")}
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