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
import { loginValidationSchema } from "@/validation/validations";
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

const LoginForm = () => {
  const [btnLoading, setBtnLoading] = useState(false);
  const [google2fa, setGoogle2fa] = useState(false);
  const [isPhoneInput, setIsPhoneInput] = useState(false);

  const { setAdminData } = authStore();
  const router = useRouter();
  const { lng } = useParams();
  const { t } = useTranslation(lng, "validations");
  const schema = loginValidationSchema(t);

  // Detect type from input
  const detectLoginType = (input: string): 1 | 2 => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(input) ? 2 : 1;
  };

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      emailOrMobile: "",
      password: "",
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
        const loginType = detectLoginType(values.emailOrMobile);
        const payload = {
          password: values.password,
          type: loginType,
          ...(loginType === 2
            ? { email: values.emailOrMobile }
            : { mobile: values.emailOrMobile }),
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
      const response = await login(data);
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

  useEffect(() => {
    const input = values.emailOrMobile.trim();
    const phoneRegex = /^\+?\d{4,}$/;
    const isPhone = phoneRegex.test(input);
    // console.log({ input, isPhone });
    setIsPhoneInput(isPhone);
  }, [values.emailOrMobile]);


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
                <Divider />

                <FormikProvider value={formik}>
                  <form onSubmit={handleSubmit}>
                    <div className="grid grid-cols-1 gap-5 mb-3">
                      <div>
                        <label htmlFor="mobile" className="block text-sm font-medium mb-2">{t('auth.email_or_phone')}</label>
                        {isPhoneInput ? (
                          <>
                            <PhoneInput
                              field={{
                                name: "emailOrMobile",
                                value: formik.values.emailOrMobile,
                                onChange: (value: string) => formik.setFieldValue("emailOrMobile", value),
                                onBlur: () => formik.setFieldTouched("emailOrMobile", true),
                              }}
                            />
                          </>
                        ) : (
                          <Input
                            type="text"
                            placeholder={t("auth.enter_email_or_phone")}
                            {...getFieldProps("emailOrMobile")}
                          />
                        )}
                        <ErrorMessage
                          name="emailOrMobile"
                          component="span"
                          className="pt-1 text-red-600 text-sm"
                        />
                      </div>


                      <div>
                        <InputPassWord
                          labelText={t("auth.Password")}
                          type="password"
                          {...getFieldProps("password")}
                          size="lg"
                          groupClassName="md:col-span-2"
                          placeholder={t("auth.enter_password")}
                        />
                        <ErrorMessage
                          name="password"
                          component="span"
                          className="pt-1 text-red-600 text-xs"
                        />
                      </div>

                      <Button type="submit" disabled={btnLoading} size={"sm"}>
                        {btnLoading ? <Loader /> : t("auth.login")}
                      </Button>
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
