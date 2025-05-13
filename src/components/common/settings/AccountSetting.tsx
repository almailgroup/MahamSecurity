'use client';
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader, Mail, User } from "lucide-react";
import { Label } from "@/components/ui/label"
import { DataResponse, getProfile, updateCredential, updateProfile } from "@/actions/authAction";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import H5 from "@/components/ui/h5";
import { InputIcon } from "@/components/ui/input-icon";
import PhoneInput from "@/components/ui/phone-input";
import { authStore } from "@/context/AuthProvider";
import { uploadFile } from "@/helpers/uploadImageHelper";
import permissionProvider from "@/context/PermissionProvider";
import { getAccountSchema } from "@/validation/validations";
// import NewEmailModal from "@/modals/NewEmailModal";
// import NewMobileModal from "@/modals/NewMobileModal";
import VerifyOtpModal from "@/modals/VerifyOtpModal";
import Cookies from "js-cookie";
import NewEmailModal from "@/modals/NewEmailModal";

type AccountSettingProps = {
    uploadedImage: string;
    t: (key: string) => string
};
const AccountSetting = ({ uploadedImage, t }: AccountSettingProps) => {
    const { updateAdminData, userAuthData, updateUserAuthData } = authStore();
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const { admin, permissions } = permissionProvider();
    const [updateEmailModalOpen, setUpdateEmailModalOpen] = useState<boolean>(false)
    const [updateMobileModalOpen, setUpdateMobileModalOpen] = useState<boolean>(false)
    const [verifyOtpModalOpen, setVerifyOtpModalOpen] = useState(false)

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

    type FormValues = z.infer<typeof schema>;

    const form = useForm<FormValues>({
        resolver: zodResolver(schema),
        values: profileData || {
            name: "",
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
            onSettled: () => setBtnLoading(false),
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
            onSettled: () => setBtnLoading(false),
        }
    );

    async function onSubmit(values: Record<string, any>) {
        try {
            setBtnLoading(true);
            if (uploadedImage !== "") {
                await uploadProfile(uploadedImage);
            } else {
                await updateProfileApi(values);
            }
        } catch (error) {
            console.error("API Error:", error);
            setBtnLoading(false);
        }
    }

    // Function for handle send OTP to Email
    async function handleSendOtpToEmail() {
        const { status, data, message, error }: DataResponse = await updateCredential({ type: 2 })

        if (Number(status) === 2) {
            if (typeof error === 'string') {
                toast.error(error)
                return
            }
            else {
                Object.entries(error).forEach(([key, value]) => {
                    form.setError(key as keyof FormValues, { type: 'manual', message: value as string });
                });
                return
            }
        }

        if (message) {
            toast.success(message)
            updateUserAuthData({ ...userAuthData, token: data?.token, verifyType: data?.verifyType, type: 2, isFirstTimeForEmail: true })
            setVerifyOtpModalOpen(true)
        }
    }

    // Function for handle send OTP to Mobile
    async function handleSendOtpToMobile() {
        const { status, data, message, error }: DataResponse = await updateCredential({ type: 1 })
        if (Number(status) === 2) {
            if (typeof error === 'string') {
                toast.error(error)
                return
            }
            else {
                Object.entries(error).forEach(([key, value]) => {
                    form.setError(key as keyof FormValues, { type: 'manual', message: value as string });
                });
                return
            }
        }

        if (message) {
            toast.success(message)
            updateUserAuthData({ ...userAuthData, token: data?.token, type: 1, verifyType: data?.verifyType, isFirstTimeForMobile: true })
            setVerifyOtpModalOpen(true)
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
                                name="name"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormControl>
                                            <InputIcon
                                                type="text"
                                                prefixIcon={<User className="text-primary" />}
                                                labelText={t("general_module.name")}
                                                placeholder={t("general_module.enter_name")}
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
                                            <div className="relative">
                                                <Label className="text-sm text-foreground inline-block mb-1.5 font-normal">
                                                    {t("general_module.contact_number")}
                                                </Label>
                                                <div className="relative">
                                                    <PhoneInput field={field} />
                                                    <Button variant={true ? "default" : "outline"} className='absolute top-1.5 right-2 min-w-[70px] rounded-full text-xs h-7' type='button' onClick={handleSendOtpToMobile}>
                                                        {'Change'}
                                                    </Button>
                                                </div>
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
                                            <div className="relative">
                                                <InputIcon
                                                    type="email"
                                                    prefixIcon={<Mail className="text-primary" />}
                                                    labelText={t("general_module.email_address")}
                                                    placeholder={t("general_module.enter_email_address")}
                                                    className="pr-16"
                                                    {...field}
                                                    disabled={true}
                                                />
                                                <Button variant={true ? "default" : "outline"} className='absolute top-8 right-2 min-w-[70px] rounded-full text-xs h-7' type='button' onClick={handleSendOtpToEmail} >
                                                    {'Change'}
                                                </Button>
                                            </div>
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
                <VerifyOtpModal
                    open={verifyOtpModalOpen}
                    close={() => setVerifyOtpModalOpen(false)}
                    setUpdateEmailModalOpen={setUpdateEmailModalOpen}
                    setUpdateMobileModalOpen={setUpdateMobileModalOpen}
                // setDoctorCredData={setDoctorCredData}
                // doctorCredData={doctorCredData}
                />
                <NewEmailModal
                    open={updateEmailModalOpen}
                    close={() => setUpdateEmailModalOpen(false)}
                    setVerifyOtpModalOpen={setVerifyOtpModalOpen}
                />
                {/* <NewMobileModal
                    open={updateMobileModalOpen}
                    close={() => setUpdateMobileModalOpen(false)}
                    setVerifyOtpModalOpen={setVerifyOtpModalOpen}
                /> */}
            </CardContent>
        </Card>

    );
}

export default AccountSetting;
