"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation } from "react-query";
import { toast } from "react-toastify";
import { FormikProvider, useFormik, ErrorMessage } from "formik";
import Cookies from "js-cookie";
import Link from "next/link";
import { Loader } from "lucide-react";
import { useTranslation } from "@/i18n/client";
import { loginEmailValidationSchema, loginMobileValidationSchema } from "@/validation/validations";
import { Input } from "@/components/ui/input";
import { InputPassWord } from "@/components/ui/input-password";
import { Button } from "@/components/ui/button";
import PhoneInput from "@/components/ui/phone-input";
import H1 from "@/components/ui/h1";
import H3 from "@/components/ui/h3";
import MainLogo from "@/components/icons/mainLogo";
import { createZodValidator, handleApiError } from "@/lib/validation";
import Image from "next/image";
import FingerprintJS from "@fingerprintjs/fingerprintjs";
import Security from "@/security/security";
import axios from "axios";
import { cookieKeyName, UserType } from "@/actions/clientCommon";
import { assignPermissionList } from "@/actions/roleAction";
import permissionProvider from "@/context/PermissionProvider";
import Google2fa from "@/app/[lng]/[webUser]/(authLayout)/auth/login/google2fa";
import { useAuthStore } from "@/hooks/useAuthStore";
import LanguageDropdown from "@/components/common/LanguageDropdown";
import { isRtlLanguage } from "@/i18n/settings";

const LoginForm = () => {
  const [btnLoading, setBtnLoading] = useState(false);
  const [google2fa, setGoogle2fa] = useState(false);
  const [loginMethod, setLoginMethod] = useState("email"); // "email" or "mobile"
  const [authPayload, setAuthPayload] = useState<any>({});
  const { setPermissions } = permissionProvider();
  const router = useRouter();
  const useStore = useAuthStore();
  const { setAdminData } = useStore();
  const params = useParams() as { lng: string; webUser: string };
  const { lng, webUser } = params;
  const { t } = useTranslation(lng, "validations");
  const emailSchema = loginEmailValidationSchema(t);
  const mobileSchema = loginMobileValidationSchema(t);
  const schema = loginMethod === "email" ? emailSchema : mobileSchema;
  const [currentLang, setCurrentLang] = useState(lng || "en");

  // Language change handler
  const handleLanguageChange = (langCode: string) => {
    setCurrentLang(langCode);
    document.cookie = `${webUser}-i18next=${langCode}; path=/; max-age=31536000`;
    document.documentElement.setAttribute("dir", isRtlLanguage(langCode) ? "rtl" : "ltr");
    document.documentElement.setAttribute("lang", langCode);
    router.push(`/${langCode}/${webUser}/auth/login`);
  };

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      email: "",
      mobile: "",
      password: "",
    },
    validateOnBlur: false,
    validate: createZodValidator(schema),
    onSubmit: async (values) => {
      setBtnLoading(true);
      const fp = await FingerprintJS.load();
      const resultData = await fp.get();
      const payload: any = {
        password: values.password,
        deviceId: `${webUser.toUpperCase()}-${resultData?.visitorId}`,
        type: loginMethod === "email" ? 2 : 1,
        ...(loginMethod === "email" ? { email: values.email } : { mobile: values.mobile }),
        loginUserType: webUser == "admin" ? 1 : webUser == "company" ? 3 : webUser == "site" ? 8 : 0,
      };
      setAuthPayload(payload);
      await loginApi(payload);
    },
  });

  const { handleSubmit, getFieldProps, setFieldError, setFieldValue, setFieldTouched, values } = formik;

  // React Query login mutation
  const { mutateAsync: loginApi } = useMutation(async (data: any) => {
    const encryptedData = new Security().encrypt(data);
    let config = {
      method: "post",
      maxBodyLength: Infinity,
      url: `${process.env.NEXT_PUBLIC_API_BASE_URL}/user/auth/login`,
      headers: {
        lang: currentLang,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      data: encryptedData,
    };
    await axios
      .request(config)
      .then(async (response) => {
        console.log("Login response", response);
        setBtnLoading(false);
        const decryptedData = new Security().decrypt(response.data);
        const message = decryptedData?.message;
        if (message === "2fa_enable") {
          setGoogle2fa(true);
        } else {
          if ([UserType.GUARD].includes(decryptedData?.data?.user?.userType)) {
            toast.error(t("auth.user_not_login_web"));
          } else {
            const cookieName = cookieKeyName(webUser);
            Cookies.set(
              cookieName,
              JSON.stringify({
                accessToken: decryptedData?.data?.accessToken,
                refreshToken: decryptedData?.data?.refreshToken,
              }),
              {
                secure: true,
                sameSite: "strict",
                path: "/",
                expires: new Date(
                  Date.now() + Number(process.env.NEXT_PUBLIC_COOKIE_EXPIRE_TIME_HR) * 60 * 60 * 1000
                ),
              }
            );
            setAdminData(decryptedData?.data);
            if ([UserType.SUB_ADMIN, UserType.SUPERVISOR].includes(decryptedData?.data?.user?.userType)) {
              const response = await assignPermissionList();
              if (response?.data && response?.data?.length != 0) {
                setPermissions(response?.data);
              }
            }
            toast.success(message);
            setBtnLoading(false);
            router.push(`/${currentLang}/${webUser}/dashboard`);
          }
        }
      })
      .catch((error) => {
        setBtnLoading(false);
        handleApiError(error?.response?.data, setFieldError);
      });
  });

  const toggleLoginMethod = () => {
    formik.resetForm();
    setLoginMethod(loginMethod === "email" ? "mobile" : "email");
  };

  useEffect(() => {
    const preferredLang = document.cookie
      .split("; ")
      .find((row) => row.startsWith(`${webUser}-i18next=`))
      ?.split("=")[1];

    const lang = preferredLang || currentLang;
    setCurrentLang(lang);
    document.documentElement.setAttribute("dir", isRtlLanguage(lang) ? "rtl" : "ltr");
    document.documentElement.setAttribute("lang", lang);
  }, []);

  return (
    <>
      {google2fa ? (
        <Google2fa authPayload={authPayload} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-5 xl:grid-cols-3 dark:bg-card rtl:flex-row-reverse">
          {/* Left Panel */}
          <div className="lg:col-span-3 xl:col-span-2 right-part">
            <div className="bg-contain bg-center h-full px-4 sm:px-6 py-10 lg:p-10 flex items-center justify-center bg-primary/50">
              <Image src={"/assets/images/auth/auth01.svg"} className="" alt="" height={680} width={680} />
              {/* <H2 className={"text-white !leading-normal mt-auto"}>
                {t("auth.login_description")} <br />
                {t("auth.login_description1")}
              </H2> */}
            </div>
          </div>

          {/* Right Panel */}
          <div className="lg:col-span-2 xl:col-span-1 left-part px-6 py-14 xl:py-20 lg:min-h-screen relative">
            {/* Language dropdown at top-right */}
            <LanguageDropdown currentLang={currentLang} onLanguageChange={handleLanguageChange} />

            <div className="flex flex-col max-w-md mx-auto h-full">
              <Link href={`/${currentLang}/${webUser}`} className="hidden lg:block">
                <MainLogo className="h-16 text-primary dark:text-white mx-auto" />
              </Link>

              <div className="lg:pt-12 xl:pt-16">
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
                      {loginMethod === "email" && (
                        <div>
                          <label htmlFor="email" className="block text-sm font-medium mb-2">
                            {t("auth.email")}
                            <span className="text-red-600">*</span>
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
                      {loginMethod === "mobile" && (
                        <div>
                          <label htmlFor="mobile" className="block text-sm font-medium mb-2">
                            {t("auth.mobile_no")}
                            <span className="text-red-600">*</span>
                          </label>
                          <PhoneInput
                            className="!max-h-44"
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

                      <div className="relative">
                        <label htmlFor="password" className="block text-sm font-medium mb-2">
                          {t("auth.Password")}
                          <span className="text-red-600">*</span>
                        </label>
                        <InputPassWord
                          type="password"
                          {...getFieldProps("password")}
                          size="lg"
                          groupClassName="md:col-span-2"
                          placeholder={t("auth.enter_password")}
                        />
                        <Link
                          href={`/${currentLang}/${webUser}/auth/forgot-password`}
                          className="absolute right-1 text-xs text-primary dark:text-gray-300 hover:underline mb-5 mt-2"
                        >
                          {t("auth.forgot_password")}
                        </Link>
                        <ErrorMessage
                          name="password"
                          component="span"
                          className="pt-1 text-red-600 text-sm"
                        />
                      </div>

                      <Button type="submit" disabled={btnLoading} size="sm" className="mt-6">
                        {btnLoading ? <Loader /> : t("auth.login")}
                      </Button>

                      <div className="text-center">
                        <button
                          type="button"
                          onClick={toggleLoginMethod}
                          className="text-primary dark:text-gray-300 hover:underline text-sm"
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
