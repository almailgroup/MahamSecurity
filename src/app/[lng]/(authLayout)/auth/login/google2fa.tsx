"use client";
import { google2faCheckLogin } from "@/actions/authAction";
import MainLogo from "@/components/icons/mainLogo";
import { Button, buttonVariants } from "@/components/ui/button";
import CustomInputOtp from "@/components/ui/custom-input-otp";
import Divider from "@/components/ui/divider";
import H1 from "@/components/ui/h1";
import H2 from "@/components/ui/h2";
import { ImagePath } from "@/Constant";
import { authStore } from "@/context/AuthProvider";
import { cn } from "@/lib/utils";
import { twoFaValidationSchema } from "@/validation/validations";
import { useFormik } from "formik";
import { Loader } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useMutation } from "react-query";
import { toast } from "react-toastify";
import Cookies from "js-cookie";
import { useTranslation } from "@/i18n/client";

type Google2faProps = {
  values: any;
};

export default function Google2fa({ values }: Google2faProps) {
  const { lng } = useParams();
  const { t } = useTranslation(lng, "validations");
  const schema = twoFaValidationSchema(t);
  const [btnLoading, setBtnLoading] = useState(false);
  const { setAdminData } = authStore();
  const router = useRouter();

  const { mutateAsync: google2faCheckLoginTimeApi } = useMutation(
    async (data: any) => {
      const response = await google2faCheckLogin(data);
      return response;
    },
    {
      onSuccess: async (data) => {
        const message = data?.message;
        Cookies.set("access_token", JSON.stringify(data?.data.accessToken));
        setAdminData(data?.data);
        toast.success(message);
        setBtnLoading(false);
        window.location.href = `/${lng}/dashboard`;

      },
      onError: (error: any) => {
        const errorData = error?.data?.error;
        toast.error(errorData);
        setBtnLoading(false);
      },
    }
  );

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      otp: "",
      email: values.email ?? "",
      // mobile: values?.mobile ?? ""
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
        await google2faCheckLoginTimeApi(values);
      } catch (error) {
        setBtnLoading(false);
      }
    },
  });

  const { handleSubmit } = formik;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 xl:grid-cols-3">
      <div className="lg:col-span-3 xl:col-span-2 right-part">
        <div style={{ backgroundImage: `url(${ImagePath}/auth/login-bg.webp)` }} className="bg-cover bg-center h-full px-4 sm:px-6 py-10 lg:p-10 lg:flex flex-col lg:items-start lg:justify-between">
          <Link href={`/${lng}/dashboard`} className="lg:hidden block mb-6">
            <MainLogo className="h-10 text-primary dark:text-white" />
          </Link>
          <H2 className={"text-white !leading-normal mt-auto"}>
            Set your Partner <br />
            Recruitment on Auto Pilot
          </H2>
        </div>
      </div>
      <div className="lg:col-span-2 xl:col-span-1 left-part px-6 py-10 xl:p-10 lg:min-h-screen">
        <div className="flex flex-col max-w-md mx-auto h-full">
          <Link href={`/${lng}/dashboard`} className="hidden lg:block">
            <MainLogo className="h-10 text-primary dark:text-white" />
          </Link>
          <div className="lg:pt-16 xl:pt-20 ">
            <div className="">
              <H1 variant="h2" className={"mb-5 text-primary"}>
                Google Authenticator
              </H1>
              <p className="text-muted">Enter your authenticator code</p>
              <Divider />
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
                      {btnLoading ? <Loader /> : "Submit"}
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
