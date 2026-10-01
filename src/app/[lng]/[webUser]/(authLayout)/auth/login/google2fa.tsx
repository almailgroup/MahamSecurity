"use client";
import { google2faCheckLogin } from "@/actions/authAction";
import MainLogo from "@/components/icons/mainLogo";
import { Button, buttonVariants } from "@/components/ui/button";
import CustomInputOtp from "@/components/ui/custom-input-otp";
import Divider from "@/components/ui/divider";
import H1 from "@/components/ui/h1";
import H2 from "@/components/ui/h2";
import { ImagePath } from "@/Constant";
import { cn } from "@/lib/utils";
import { twoFaValidationSchema } from "@/validation/validations";
import { useFormik } from "formik";
import { Loader } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import LanguageDropdown from "@/components/common/LanguageDropdown";
import { isRtlLanguage } from "@/i18n/settings";
import { useMutation } from "react-query";
import { toast } from "react-toastify";
import { useTranslation } from "@/i18n/client";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { cookieKeyName, UserType } from "@/actions/clientCommon";
import { assignPermissionList } from "@/actions/roleAction";
import permissionProvider from "@/context/PermissionProvider";
import Cookies from "js-cookie";

type Google2faProps = {
  authPayload: any;
};

export default function Google2fa({ authPayload }: Google2faProps) {
  const params = useParams() as { lng: string, webUser: string };
  const { lng, webUser } = params;
  const { t } = useTranslation(lng, "validations");
  const schema = twoFaValidationSchema(t);
  const [btnLoading, setBtnLoading] = useState(false);
  const useStore = useAuthStore();
  const { setAdminData } = useStore();
  const router = useRouter();
  const { setPermissions } = permissionProvider();
  const [currentLang, setCurrentLang] = useState(lng || "en");

  // Language change handler
  const handleLanguageChange = (langCode: string) => {
    setCurrentLang(langCode);
    document.cookie = `${webUser}-i18next=${langCode}; path=/; max-age=31536000`;
    document.documentElement.setAttribute("dir", isRtlLanguage(langCode) ? "rtl" : "ltr");
    document.documentElement.setAttribute("lang", langCode);
    router.push(`/${langCode}/${webUser}/auth/login`);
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

  const { mutateAsync: google2faCheckLoginTimeApi } = useMutation(
    async (data: any) => {
      const response = await google2faCheckLogin(data);
      return response;
    },
    {
      onSuccess: async (data: any) => {
        const errorStatus = data?.status;
        if (errorStatus == 2) {
          handleApiError(data?.error);
        } else {
          const message = data?.message;
          toast.success(message);
          const cookieName = cookieKeyName(webUser);
          Cookies.set(cookieName, JSON.stringify({ accessToken: data?.data?.accessToken, refreshToken: data?.data?.refreshToken }), {
            secure: true,
            sameSite: "strict",
            path: "/",
            expires: new Date(Date.now() + Number(process.env.NEXT_PUBLIC_COOKIE_EXPIRE_TIME_HR) * 60 * 60 * 1000),
          });
          setAdminData(data?.data);
          setBtnLoading(false);
          if ([UserType.SUB_ADMIN, UserType.COMPANY_ROLE].includes(data?.data?.user?.userType)) {
            const response = await assignPermissionList();
            if (response?.data && response?.data?.length != 0) {
              setPermissions(response?.data);
            }
          }
          router.push(`/${lng}/${webUser}/dashboard`);
        }
        setBtnLoading(false);
      },
      onError: (error: any) => {
        setBtnLoading(false);
      },
    }
  );

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      otp: "",
      email: authPayload?.email ?? "",
      mobile: authPayload?.mobile ?? "",
      type: authPayload?.email ? 2 : 1,
      deviceId: authPayload?.deviceId ?? "",
      loginUserType: authPayload?.loginUserType ?? 0,
      pushToken: authPayload?.pushToken ?? "",
    },
    validateOnBlur: false,
    validate: createZodValidator(schema),
    onSubmit: async (values) => {
      setBtnLoading(true);
      try {
        await google2faCheckLoginTimeApi(values);
      } catch (error) {
        setBtnLoading(false);
      }
    },
  });

  const { handleSubmit } = formik;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 xl:grid-cols-3 dark:bg-card rtl:flex-row-reverse">
      <div className="lg:col-span-3 xl:col-span-2 right-part">
        <div className="bg-contain bg-center h-full px-4 sm:px-6 py-10 lg:p-10 flex items-center justify-center bg-primary/50">
          <Image src={"/assets/images/auth/auth01.svg"} className="" alt="" height={680} width={680} />
        </div>
      </div>
      <div className="lg:col-span-2 xl:col-span-1 left-part px-6 py-14 xl:py-20 lg:min-h-screen relative">
        {/* Language dropdown at top-right */}
        <LanguageDropdown currentLang={currentLang} onLanguageChange={handleLanguageChange} />

        <div className="flex flex-col max-w-md mx-auto h-full">
          <Link href={`/${lng}/${webUser}`} className="hidden lg:block">
            <MainLogo className="h-16 text-primary dark:text-white mx-auto" />
          </Link>
          <div className="lg:pt-12 xl:pt-16">
            <div className="">
              <H1 variant="h2" className={"mb-5 text-primary"}>
                Google Authenticator
              </H1>
              <p className="text-muted">Enter your authenticator code</p>
              <Divider className="border-input" />
              <div className="">
                <form onSubmit={handleSubmit} className="mb-6">
                  <div className="mb-6">
                    <CustomInputOtp
                      errorClassName="ms-14"
                      className=""
                      formik={formik}
                      handleSubmit={handleSubmit}
                    />
                  </div>
                  <div className="mt-4">
                    <Button
                      disabled={btnLoading}
                      className={cn("w-full uppercase", buttonVariants())}
                      type="submit"
                      size={"sm"}
                    >
                      {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : "Submit"}
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
