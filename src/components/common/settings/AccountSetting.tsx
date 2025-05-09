'use client';
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader, Mail, User } from "lucide-react";
import { Label } from "@/components/ui/label"
import { getProfile, updateProfile } from "@/actions/authAction";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import H5 from "@/components/ui/h5";
import { InputIcon } from "@/components/ui/input-icon";
import PhoneInput from "@/components/ui/phone-input";
import { authStore } from "@/context/AuthProvider";
import { uploadFile } from "@/helpers/uploadImageHelper";
import permissionProvider from "@/context/PermissionProvider";
import { useParams } from "next/navigation";
import { useTranslation } from "@/i18n/client";
import { getAccountSchema } from "@/validation/validations";

type AccountSettingProps = {
    uploadedImage: string;
};

function AccountSetting({ uploadedImage }: AccountSettingProps) {
    const { lng } = useParams();
    const { t } = useTranslation(lng, "validations");
    const { updateAdminData } = authStore();
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const { admin, permissions } = permissionProvider();
    const schema = getAccountSchema(t);

    const { data: profileData, isFetching: profileLoading } = useQuery(
        ["adminProfile"],
        async () => {
            const response = await getProfile();
            updateAdminData(response?.data);
            return response?.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    const form = useForm<z.infer<typeof schema>>({
        resolver: zodResolver(schema),
        values: profileData || {
            firstName: "",
            lastName: "",
            email: "",
            mobile: "",
        },
    });

    const { getValues } = form;

    const { mutateAsync: updateProfileApi } = useMutation(
        async (data: any) => {
            const response = await updateProfile(data);
            return response;
        },
        {
            onSuccess: () => {
                toast.success("Profile updated successfully.");
                queryClient.invalidateQueries(["adminProfile"]);
            },
            onError: (error: any) => {
                const errorMessage = error?.data?.error || "Something went wrong!";
                toast.error(errorMessage);
            },
            onSettled: () => setBtnLoading(false), // Reset loading state
        }
    );

    const { mutateAsync: uploadProfile } = useMutation(
        async (data: any) => {
            const response = await uploadFile(data, "admin");
            return response;
        },
        {
            onSuccess: async (res) => {
                const currentValues = getValues();
                await updateProfileApi({ ...currentValues, image: res });
            },
            onError: (error: any) => {
                const errorMessage = error || "Something went wrong! Please try again.";
                toast.error(errorMessage);
            },
            onSettled: () => setBtnLoading(false), // Reset loading state
        }
    );

    async function onSubmit(values: Record<string, any>) {
        try {
            setBtnLoading(true); // Set loading state
            if (uploadedImage !== "") {
                await uploadProfile(uploadedImage);
            } else {
                await updateProfileApi(values);
            }
        } catch (error) {
            console.error("API Error:", error);
            setBtnLoading(false); // Reset loading state on error
        }
    }

    return (
        <Card>
            <CardHeader className="pb-0 xl:pb-0">
                <H5>{t("general_module.account_setting")}</H5>
            </CardHeader>
            <CardContent>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 xl:gap-6 mb-4 xl:mb-6">
                            <FormField
                                control={form.control}
                                name="firstName"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormControl>
                                            <InputIcon
                                                type="text"
                                                prefixIcon={<User className="text-primary" />}
                                                labelText={t("general_module.first_name")}
                                                placeholder={t("general_module.enter_first_name")}
                                                {...field}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="lastName"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormControl>
                                            <InputIcon
                                                type="text"
                                                prefixIcon={<User className="text-primary" />}
                                                labelText={t("general_module.last_name")}
                                                placeholder={t("general_module.enter_last_name")}
                                                {...field}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="mobile"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormControl>
                                            <div className="">
                                                <Label className="text-sm text-foreground inline-block mb-1.5 font-normal">{t("general_module.contact_number")}</Label>
                                                <PhoneInput field={field} />
                                            </div>
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="email"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormControl>
                                            <InputIcon
                                                type="email"
                                                prefixIcon={<Mail className="text-primary" />}
                                                labelText={t("general_module.email_address")}
                                                placeholder={t("general_module.enter_email_address")}
                                                {...field}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>
                        {(admin == 0 ||
                            (admin == 1 &&
                                permissions.includes("admin_update_profile"))) && (
                                <Button disabled={btnLoading} type="submit" className="w-full">
                                    {btnLoading ? <Loader /> : t("general_module.update_profile")}
                                </Button>
                            )}
                    </form>
                </Form>
            </CardContent>
        </Card>
    );
}

export default AccountSetting;
