"use client";
import { changePassword } from "@/actions/authAction";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import H5 from "@/components/ui/h5";
import { InputPassWord } from "@/components/ui/input-password";
import { getChangePasswordSchema } from "@/validation/validations";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader } from "lucide-react";
import { useForm } from "react-hook-form";
import { useMutation } from "react-query";
import { toast } from "react-toastify";
import { useState } from "react";
import { z } from "zod";
import { useParams } from "next/navigation";
import { useTranslation } from "@/i18n/client";

type Props = {};

function ChangePassword({ }: Props) {
    const { lng } = useParams();
    const { t } = useTranslation(lng, "validations");
    const [btnLoading, setBtnLoading] = useState(false);
    const schema = getChangePasswordSchema(t);

    const form = useForm<z.infer<typeof schema>>({
        resolver: zodResolver(schema),
        reValidateMode: "onChange",
        mode: "onChange",
        defaultValues: {
            currentPassword: "",
            newPassword: "",
            confirmPassword: "",
        },
    });

    const { mutateAsync: updateProfile } = useMutation(
        async (data: any) => {
            const response = await changePassword(data);
            return response;
        },
        {
            onSuccess: (response) => {
                toast.success(response.message);
                form.reset();
            },
            onError: (error: any) => {
                const errorMessage = error?.data.error;
                if (errorMessage) {
                    toast.error(errorMessage);
                } else {
                    toast.error("Something went wrong! Please try again");
                }
            },
            onSettled: () => {
                setBtnLoading(false);
            },
        }
    );

    async function onSubmit(values: z.infer<typeof schema>) {
        try {
            setBtnLoading(true); // Start the loader
            await updateProfile(values);
        } catch (error) {
            console.error("API Error:", error);
            setBtnLoading(false); // Stop the loader in case of error
        }
    }

    return (
        <Card>
            <CardHeader className="pb-0 xl:pb-0">
                <CardTitle>
                    <H5>{t("general_module.change_password")}</H5>
                </CardTitle>
            </CardHeader>
            <CardContent>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 xl:gap-6 mb-4 xl:mb-6">
                            <FormField
                                control={form.control}
                                name="currentPassword"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormControl>
                                            <InputPassWord
                                                type="password"
                                                labelText={t("general_module.old_password")}
                                                placeholder={t("general_module.enter_old_password")}
                                                {...field}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="newPassword"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormControl>
                                            <InputPassWord
                                                type="password"
                                                labelText={t("general_module.new_password")}
                                                placeholder={t("general_module.enter_new_password")}
                                                {...field}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="confirmPassword"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormControl>
                                            <InputPassWord
                                                type="password"
                                                groupClassName="md:col-span-2"
                                                labelText={t("general_module.confirm_password")}
                                                placeholder={t("general_module.enter_confirm_password")}
                                                {...field}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <Button disabled={btnLoading} type="submit" className="w-full">
                            {btnLoading ? <Loader /> : t("general_module.save_password")}
                        </Button>
                    </form>
                </Form>
            </CardContent>
        </Card>
    );
}

export default ChangePassword;
