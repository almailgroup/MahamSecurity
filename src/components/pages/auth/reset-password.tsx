import MainLogo from "@/components/icons/mainLogo"
import { FormikProvider, useFormik, ErrorMessage } from "formik";
import H1 from "@/components/ui/h1"
import H2 from "@/components/ui/h2"
import { ImagePath } from "@/Constant"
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
import { authStore } from "@/context/AuthProvider";

const ResetPassword = () => {
    const { lng } = useParams();
    const { t } = useTranslation(lng, "validations");
    const [btnLoading, setBtnLoading] = useState(false);
    const searchParams = useSearchParams()
    const token = searchParams.get('token')
    const schema = resetPasswordSchema(t)
    const router = useRouter();
    const forgotData = Cookies.get("forgot-data");
    const parsedForgotData = forgotData ? JSON.parse(forgotData) : {};
    const { adminData } = authStore();

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            password: "",
            confirmPassword: "",
            token: token,
            type: parsedForgotData.type ?? "",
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
                await resetPasswordApi(values);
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
                const message = data?.message;
                toast.success(message);
                Cookies.remove("forgot-data");
                setBtnLoading(false);
                router.push(`/${lng}/auth/login`);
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
                            {t("auth.reset_password")}
                        </H1>
                        <p className="text-muted">
                            {t("auth.reset_password_description")}
                        </p>

                        <FormikProvider value={formik}>
                            <form onSubmit={handleSubmit}>
                                <div className="grid grid-cols-1 gap-4 mt-5">
                                    <div className="md:col-span-2">
                                        <InputPassWord
                                            labelText={t("auth.Password")}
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
                                        <InputPassWord
                                            labelText={t("general_module.confirm_password")}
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