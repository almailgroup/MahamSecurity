"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation } from "react-query";
import { toast } from "react-toastify";
import { FormikProvider, useFormik, ErrorMessage } from "formik";
import Cookies from "js-cookie";
import Link from "next/link";
import { Loader } from "lucide-react";
import { login } from "@/actions/authAction";
import { authStore } from "@/context/AuthProvider";
import { useTranslation } from "@/i18n/client";
import { loginEmailValidationSchema, loginMobileValidationSchema } from "@/validation/validations";
import { Input } from "@/components/ui/input";
import { InputPassWord } from "@/components/ui/input-password";
import { Button } from "@/components/ui/button";
import Divider from "@/components/ui/divider";
import Google2fa from "@/app/[lng]/(authLayout)/auth/login/google2fa";
import PhoneInput from "@/components/ui/phone-input";
import H1 from "@/components/ui/h1";
import H2 from "@/components/ui/h2";
import H3 from "@/components/ui/h3";
import MainLogo from "@/components/icons/mainLogo";
import { ImagePath } from "@/Constant";
import { newLogin } from "@/actions/newAuthAction";

const LoginForm = () => {
  const [btnLoading, setBtnLoading] = useState(false);
  const [google2fa, setGoogle2fa] = useState(false);
  const [loginMethod, setLoginMethod] = useState("email"); // "email" or "mobile"

  const { setAdminData } = authStore();
  const router = useRouter();
  const { lng } = useParams();
  const { t } = useTranslation(lng, "validations");
  const emailSchema = loginEmailValidationSchema(t);
  const mobileSchema = loginMobileValidationSchema(t);

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      email: "",
      mobile: "",
      password: "",
    },
    validateOnBlur: false,
    validate: async (values) => {
      try {
        const schema = loginMethod === "email" ? emailSchema : mobileSchema;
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
          password: values.password,
          type: loginMethod === "email" ? 2 : 1,
          ...(loginMethod === "email"
            ? { email: values.email }
            : { mobile: values.mobile }),
        };
        await loginApi(payload);
      } catch (error) {
        setBtnLoading(false);
      }
    },
  });

  const { handleSubmit, getFieldProps, setFieldError, setFieldValue, setFieldTouched, values } = formik;

  // React Query login mutation
  const { mutateAsync: loginApi } = useMutation(
    async (data: any) => {
      const response = await newLogin(data);
      return response;
    },
    {
      onSuccess: async (data) => {
        const message = data?.message;
        if (message === "2fa_enable") {
          setGoogle2fa(true);
        } else {
          setAdminData(data?.data);
          Cookies.set("access_token", JSON.stringify(data?.data.accessToken));
          toast.success(message);
          setBtnLoading(false);
          window.location.href = `/${lng}/dashboard`;
        }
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
    formik.resetForm();
    setLoginMethod(loginMethod === "email" ? "mobile" : "email");
  };

  return (
    <>
      {google2fa ? (
        <Google2fa values={values} />
      ) : (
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
                  {t("auth.login")}
                </H1>
                <H3 variant="h4" className="mb-3">
                  {t("auth.title")}
                </H3>
                <p className="text-muted">{t("auth.text")}</p>

                <FormikProvider value={formik}>
                  <form onSubmit={handleSubmit}>
                    <div className="grid grid-cols-1 gap-5 mb-3 mt-5">
                      {/* Email input field */}
                      {loginMethod === "email" && (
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
                      {loginMethod === "mobile" && (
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

                      {/* Password field */}
                      <div className="relative">
                        <InputPassWord
                          labelText={t("auth.Password")}
                          type="password"
                          {...getFieldProps("password")}
                          size="lg"
                          groupClassName="md:col-span-2"
                          placeholder={t("auth.enter_password")}
                        />
                        <Link
                          href={`/${lng}/auth/forgot-password`}
                          className="absolute right-1 text-xs text-primary hover:underline mb-5 mt-2"
                        >
                          {t("auth.forgot_password")}
                        </Link>
                        <ErrorMessage
                          name="password"
                          component="span"
                          className="pt-1 text-red-600 text-sm"
                        />
                      </div>


                      <Button type="submit" disabled={btnLoading} size={"sm"} className="mt-6">
                        {btnLoading ? <Loader /> : t("auth.login")}
                      </Button>

                      <div className="text-center">
                        <button
                          type="button"
                          onClick={toggleLoginMethod}
                          className="text-primary hover:underline text-sm"
                        >
                          {loginMethod === "email"
                            ? t("auth.login_with_mobile")
                            : t("auth.login_with_email")}
                        </button>
                      </div>
                    </div>
                  </form>
                </FormikProvider>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default LoginForm;