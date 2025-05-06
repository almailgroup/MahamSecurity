"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "react-query";
import { toast } from "react-toastify";
import H1 from "@/components/ui/h1";
import H2 from "@/components/ui/h2";
import H3 from "@/components/ui/h3";
import { FormikProvider, useFormik, ErrorMessage } from "formik";
import { authStore } from "@/context/AuthProvider";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Divider from "@/components/ui/divider";
import MainLogo from "@/components/icons/mainLogo";
import Link from "next/link";
import { Loader } from "lucide-react";
import { InputPassWord } from "@/components/ui/input-password";
import { login } from "@/actions/authAction";
import { loginValidationSchema } from "@/validation/validations";
import Cookies from "js-cookie"
import { ImagePath } from "@/Constant";
import { Metadata } from "next";
import Google2fa from "@/app/(lng)/(authLayout)/auth/login/google2fa";
import { AdminBasePath } from "@/Constant"

const LoginForm =()=>{
    const [btnLoading, setBtnLoading] = useState(false);
    const [goofle2fa, setGoofle2fa] = useState(false);
    const { setAdminData } = authStore();
    const router = useRouter();
  
    const { mutateAsync: loginApi } = useMutation(
      async (data: any) => {
        const response = await login(data);
        return response;
      },
      {
        onSuccess: async (data) => {
          const message = data?.message;
          if (message == "2fa_enable") {
            setGoofle2fa(true);
          } else {
            setAdminData(data?.data);
            Cookies.set("access_token", JSON.stringify(data?.data.accessToken))
            toast.success(message);
            setBtnLoading(false);
            window.location.href = `${AdminBasePath}/dashboard`
            // router.push(`/dashboard`);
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
          } else if (errorMessage) {
            toast.error(errorMessage);
          } else if (dataError) {
            toast.error(dataError);
          } else {
            toast.error("Something went wrong! Please try again");
          }
        },
      }
    );
  
    const formik = useFormik({
      enableReinitialize: true,
      initialValues: {
        email: "",
        password: "",
        type: 2,
      },
      validateOnBlur: false,
      validate: async (values) => {
        try {
          loginValidationSchema.parse(values);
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
          await loginApi(values);
        } catch (error) {
          setBtnLoading(false);
        }
      },
    });
  
    const { handleSubmit, getFieldProps, setFieldError, values } = formik;
    return (
        <>
         {
            goofle2fa ? (
                <Google2fa values={values} />
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-5 xl:grid-cols-3">
                  <div className="lg:col-span-3 xl:col-span-2 right-part">
                    <div style={{ backgroundImage: `url(${ImagePath}/auth/login-bg.webp)` }} className="bg-cover bg-center h-full px-4 sm:px-6 py-10 lg:p-10 lg:flex flex-col lg:items-start lg:justify-between">
                      {/* <Link href={"/dashboard"} className="lg:hidden block mb-6">
                        <MainLogo className="h-10 text-primary dark:text-white" />
                      </Link> */}
                      <H2 className={"text-white !leading-normal mt-auto"}>
                        Set your Partner <br />
                        Recruitment on Auto Pilot
                      </H2>
                    </div>
                  </div>
                  <div className="lg:col-span-2 xl:col-span-1 left-part px-6 py-10 xl:p-10 lg:min-h-screen">
                    <div className="flex flex-col max-w-md mx-auto h-full">
                      <Link href={"/dashboard"} className="hidden lg:block">
                        <MainLogo className="h-10 text-primary dark:text-white" />
                      </Link>
                      <div className="lg:pt-16 xl:pt-20 ">
                        <div className="">
                          <H1 variant="h2" className={"mb-5 text-primary"}>
                            Login
                          </H1>
                          <H3 variant="h4" className={"mb-3"}>
                            login to your account
                          </H3>
                          <p className="text-muted">
                            Thank you for getting back to Elaunch, Let's access our the best
                            recommendation contact for you.
                          </p>
                          <Divider />
                          <div className="">
                            <FormikProvider value={formik}>
                              <form onSubmit={handleSubmit}>
                                <div className="grid grid-cols-1 gap-5 mb-3">
                                  <div className="">
                                    <Input labelText="Email" type="email" placeholder="Enter your email" {...getFieldProps("email")} />
                                    <ErrorMessage
                                      name="email"
                                      component="span"
                                      className="pt-1 text-red-600 text-xs"
                                    />
                                  </div>
                                  <div className="">
                                    <InputPassWord
                                      labelText="Password"
                                      type="password"
                                      {...getFieldProps("password")}
                                      size="lg"
                                      groupClassName="md:col-span-2"
                                      placeholder="Enter your password"
                                    />
                                    <ErrorMessage
                                      name="password"
                                      component="span"
                                      className="pt-1 text-red-600 text-xs"
                                    />
                                  </div>
                                  <Button type="submit" disabled={btnLoading} size={'sm'}>{btnLoading ? <Loader /> : "Login"}</Button>
                                </div>
                              </form>
                            </FormikProvider>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )
         }
        </>
    )
}

export default LoginForm