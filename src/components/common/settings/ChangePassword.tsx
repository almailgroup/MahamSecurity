"use client";
import { changePassword } from "@/actions/authAction";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { InputPassWord } from "@/components/ui/input-password";
import { getChangePasswordSchema } from "@/validation/validations";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader } from "lucide-react";
import { useForm } from "react-hook-form";
import { useMutation } from "react-query";
import { toast } from "react-toastify";
import { useState } from "react";
import { z } from "zod";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { FormikProvider, useFormik, ErrorMessage } from "formik";

const ChangePassword = ({ t }: { t: (key: string) => string }) => {
    const [btnLoading, setBtnLoading] = useState(false);
    const schema = getChangePasswordSchema(t);

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            currentPassword: "",
            newPassword: "",
            confirmPassword: "",
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            try {
                await changePasswordApi(values);
            } catch (error) {
                setBtnLoading(false);
            }
        },
    });

    const { handleSubmit, getFieldProps, setFieldError, setFieldValue, setFieldTouched, resetForm, values } = formik;

    const { mutateAsync: changePasswordApi } = useMutation(
        async (data: any) => {
            const response = await changePassword(data);
            return response;
        },
        {
            onSuccess: async (data: any) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    toast.success(data.message);
                    resetForm();
                }
                setBtnLoading(false);
            },
            onError: (error: any) => {
                setBtnLoading(false);
            },
        }
    );

    return (
        <Card>
            <CardHeader className="pb-0 xl:pb-0">
            </CardHeader>
            <CardContent>
                <FormikProvider value={formik}>
                    <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 xl:gap-6 mb-4 xl:mb-6">
                            <div>
                                <label htmlFor="password" className="text-sm text-foreground inline-block mb-1.5 font-normal">
                                    {t("general_module.old_password")}<span className='text-red-600'>*</span>
                                </label>
                                <InputPassWord
                                    type="password"
                                    // labelText={t("general_module.old_password")}
                                    placeholder={t("general_module.enter_old_password")}
                                    {...getFieldProps("currentPassword")}
                                />
                                <ErrorMessage
                                    name="currentPassword"
                                    component="span"
                                    className="pt-1 text-red-600 text-sm"
                                />
                            </div>

                            <div>
                                <label htmlFor="password" className="text-sm text-foreground inline-block mb-1.5 font-normal">
                                    {t("general_module.new_password")}<span className='text-red-600'>*</span>
                                </label>
                                <InputPassWord
                                    type="password"
                                    // labelText={t("general_module.new_password")}
                                    placeholder={t("general_module.enter_new_password")}
                                    {...getFieldProps("newPassword")}
                                />
                                <ErrorMessage
                                    name="newPassword"
                                    component="span"
                                    className="pt-1 text-red-600 text-sm"
                                />
                            </div>

                            <div>
                                <label htmlFor="password" className="text-sm text-foreground inline-block mb-1.5 font-normal">
                                    {t("general_module.confirm_password")}<span className='text-red-600'>*</span>
                                </label>
                                <InputPassWord
                                    type="password"
                                    groupClassName="md:col-span-2"
                                    // labelText={t("general_module.confirm_password")}
                                    placeholder={t("general_module.enter_confirm_password")}
                                    {...getFieldProps("confirmPassword")}
                                />
                                <ErrorMessage
                                    name="confirmPassword"
                                    component="span"
                                    className="pt-1 text-red-600 text-sm"
                                />
                            </div>

                        </div>

                        <Button disabled={btnLoading} type="submit" className="w-full">
                            {btnLoading ? <Loader /> : t("auth.save")}
                        </Button>

                    </form>
                </FormikProvider >
            </CardContent>
        </Card >
    );
}

export default ChangePassword;
