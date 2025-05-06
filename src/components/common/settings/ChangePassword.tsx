"use client";
import { changePassword } from "@/actions/authAction";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import H5 from "@/components/ui/h5";
import { InputPassWord } from "@/components/ui/input-password";
import { changePasswordSchema } from "@/validation/validations";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, Loader } from "lucide-react";
import { useForm } from "react-hook-form";
import { useMutation } from "react-query";
import { toast } from "react-toastify";
import { useState } from "react";
import { z } from "zod";

type Props = {};

function ChangePassword({ }: Props) {
    const [btnLoading, setBtnLoading] = useState(false);

    const form = useForm<z.infer<typeof changePasswordSchema>>({
        resolver: zodResolver(changePasswordSchema),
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
                setBtnLoading(false); // Stop the loader after API response
            },
        }
    );

    async function onSubmit(values: z.infer<typeof changePasswordSchema>) {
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
                    <H5>Change Password</H5>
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
                                                labelText={"Old Password"}
                                                placeholder="Enter old password"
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
                                                labelText={"New Password"}
                                                placeholder="Enter new password"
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
                                                labelText={"Confirm Password"}
                                                placeholder="Enter confirm password"
                                                {...field}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <Button disabled={btnLoading} type="submit" className="w-full">
                            {btnLoading ? <Loader /> : "Save password"}
                        </Button>
                    </form>
                </Form>
            </CardContent>
        </Card>
    );
}

export default ChangePassword;
