import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Camera, Loader, Mail, User } from "lucide-react";
import { Label } from "@/components/ui/label"
import { DataResponse, getProfile, updateCredential, updateProfile } from "@/actions/authAction";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { InputIcon } from "@/components/ui/input-icon";
import PhoneInput from "@/components/ui/phone-input";
import { authStore } from "@/context/AuthProvider";
import { uploadFile } from "@/helpers/uploadImageHelper";
import permissionProvider from "@/context/PermissionProvider";
import { getAccountSchema } from "@/validation/validations";
import NewMobileModal from "@/modals/NewMobileModal";
import VerifyOtpModal from "@/modals/VerifyOtpModal";
import NewEmailModal from "@/modals/NewEmailModal";
import Image from "next/image";
import { handleApiError } from "@/lib/validation";
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

type AccountSettingProps = {
    t: (key: string) => string
};
const AccountSetting = ({ t }: AccountSettingProps) => {
    const { updateAdminData, userAuthData, updateUserAuthData } = authStore();
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const { admin, permissions } = permissionProvider();
    const [updateEmailModalOpen, setUpdateEmailModalOpen] = useState<boolean>(false)
    const [updateMobileModalOpen, setUpdateMobileModalOpen] = useState<boolean>(false)
    const [verifyOtpModalOpen, setVerifyOtpModalOpen] = useState(false)
    const [selectedImage, setSelectedImage] = useState<string | null>();
    const [uploadedImage, setUploadedImage] = useState("");
    const [isLoading, setIsLoading] = useState<boolean>(true)
    const [emailChangeLoading, setEmailChangeLoading] = useState(false);
    const [mobileChangeLoading, setMobileChangeLoading] = useState(false);

    const { adminData } = authStore();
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

    const [userCredData, setUserCredData] = useState({
        email: profileData?.email,
        mobile: profileData?.mobile
    })

    type FormValues = z.infer<typeof schema>;

    const form = useForm<FormValues>({
        resolver: zodResolver(schema),
        values: profileData || {
            name: "",
            email: "",
            mobile: "",
            profileImage: ""
        },
    });

    const { getValues } = form;

    const { mutateAsync: updateProfileApi } = useMutation(
        async (data: any) => {
            const response = await updateProfile(data);
            return response;
        },
        {
            onSuccess: (data: any) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error);
                } else {
                    toast.success("Profile updated successfully.");
                    queryClient.invalidateQueries(["adminProfile"]);
                    updateUserAuthData({});
                }
                setBtnLoading(false)
            },
            onError: (error: any) => {
                setBtnLoading(false)
            },
            onSettled: () => setBtnLoading(false),
        }
    );

    const { mutateAsync: uploadProfile } = useMutation(
        async (data: any) => {
            const response = await uploadFile(data, "profile");
            return response;
        },
        {
            onSuccess: async (res) => {
                const currentValues = getValues();

                const payload = {
                    name: currentValues.name,
                    email: userAuthData?.email,
                    mobile: userAuthData?.mobile,
                    emailToken: userAuthData?.emailToken || undefined,
                    mobileToken: userAuthData?.mobileToken || undefined,
                    profileImage: res,
                };

                await updateProfileApi(payload);
            },
            onError: (error: any) => {
                const errorMessage = error || "Something went wrong! Please try again.";
                toast.error(errorMessage);
            },
            onSettled: () => setBtnLoading(false),
        }
    );


    async function onSubmit(values: Record<string, any>) {
        setBtnLoading(true);

        const payload: Record<string, any> = {
            name: values.name,
            email: userAuthData?.email,
            mobile: userAuthData?.mobile,
            profileImage: uploadedImage !== "" ? undefined : adminData?.profileImage,
        };

        if (userAuthData?.emailToken) {
            payload.emailToken = userAuthData.emailToken;
        }

        if (userAuthData?.mobileToken) {
            payload.mobileToken = userAuthData.mobileToken;
        }

        if (uploadedImage !== "") {
            await uploadProfile(uploadedImage);
        } else {
            await updateProfileApi(payload);
        }
    }


    // Function for handle send OTP to Email
    async function handleSendOtpToEmail() {
        setEmailChangeLoading(true);
        try {
            const { data, message }: DataResponse = await updateCredential({ type: 2 })

            const errorStatus = data?.status;
            if (errorStatus == 2) {
                handleApiError(data?.error);
            }

            if (message) {
                toast.success(message)
                updateUserAuthData({ ...userAuthData, token: data?.token, verifyType: data?.verifyType, type: 2, isFirstTimeForEmail: true })
                setVerifyOtpModalOpen(true)
            }
        } catch (error) {
            console.error("Error sending OTP to email:", error);
        } finally {
            setEmailChangeLoading(false);
        }
    }

    // Function for handle send OTP to Mobile
    async function handleSendOtpToMobile() {
        setMobileChangeLoading(true);
        try {
            const { data, message }: DataResponse = await updateCredential({ type: 1 })

            const errorStatus = data?.status;
            if (errorStatus == 2) {
                handleApiError(data?.error);
            }

            if (message) {
                toast.success(message)
                updateUserAuthData({ ...userAuthData, token: data?.token, type: 1, verifyType: data?.verifyType, isFirstTimeForMobile: true })
                setVerifyOtpModalOpen(true)
            }
        } catch (error) {
            console.error("Error sending OTP to mobile:", error);
        } finally {
            setMobileChangeLoading(false);
        }
    }

    useEffect(() => {
        if (profileData) {
            // First set the doctorCredData from profileData
            setUserCredData({
                email: profileData?.email ?? '',
                mobile: profileData?.mobile ?? ''
            });

            // Then update form values if needed
            if (profileData?.email && profileData.email !== form.getValues().email) {
                form.setValue('email', profileData.email);
            }

            if (profileData?.mobile && profileData.mobile !== form.getValues().mobile) {
                form.setValue('mobile', profileData.mobile);
            }

            setIsLoading(false);
        }
    }, [profileData]);

    // Add another effect to handle when doctorCredData changes (e.g. after OTP verification)
    useEffect(() => {
        if (userCredData?.email && userCredData.email !== form.getValues().email) {
            form.setValue('email', userCredData.email);
        }

        if (userCredData?.mobile && userCredData.mobile !== form.getValues().mobile) {
            form.setValue('mobile', userCredData.mobile);
        }
    }, [userCredData]);


    const handleImageChange = async (event: any) => {
        const file: any = event.target.files?.[0];
        if (file) {
            const allowedExtensions = /(\.jpeg|\.jpg|\.webp|\.png)$/i;
            const fileName = file?.name;
            if (!allowedExtensions.exec(fileName)) {
                toast.error("Please select only jpeg, jpg, png, webp file");
            } else {
                setUploadedImage(file);
                const userImgSrc = URL.createObjectURL(file); // Create a temporary URL for the file
                setSelectedImage(userImgSrc); // Set the selected image to the state
            }
        }
    };

    useEffect(() => {
        if (profileData?.profileImage) {
            const image = `${BASE_URL}/${profileData?.profileImage}`;
            setSelectedImage(image);
        }
    }, [profileData]);

    return (
        <Card>
            <CardHeader className="pb-0 xl:pb-0">
                {/* <H5>{t("general_module.account_setting")}</H5> */}
            </CardHeader>
            <CardContent>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="">
                        <div className="grid grid-cols-1 gap-4 mb-4 xl:mb-6">
                            <div className="flex items-center justify-center">
                                <div className='w-32 h-32 mx-auto relative'>
                                    <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center">
                                        {selectedImage ? (
                                            <Image
                                                src={selectedImage} // Use the selected image
                                                alt="Profile Picture"
                                                width={240}
                                                height={240}
                                                className="w-full h-full object-cover object-center border rounded-full"
                                            />
                                        ) : (
                                            <div
                                                className="flex items-center justify-center font-bold text-2xl w-full h-full rounded-full"
                                                style={{
                                                    backgroundColor: "#ff4d94",
                                                    color: "#ccffff",
                                                    fontSize: "35px"
                                                }}
                                            >
                                                {`${adminData?.name?.charAt(0)?.toUpperCase() || ''}`}
                                            </div>
                                        )}
                                    </div>
                                    {(admin == 0 ||
                                        (admin == 1 &&
                                            permissions.includes("admin_update_profile"))) && (
                                            <div>
                                                <label
                                                    htmlFor="upload-file"
                                                    className="absolute cursor-pointer -bottom-0 end-1.5 w-8 h-8 rounded-full border-border bg-primary flex items-center justify-center border"
                                                >
                                                    <Camera className="text-white w-4" />
                                                </label>
                                                <input
                                                    className="hidden"
                                                    type="file"
                                                    id="upload-file"
                                                    accept="image/*"
                                                    onChange={handleImageChange}
                                                />
                                            </div>
                                        )}
                                </div>
                            </div>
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
                                                onChange={(e: any) => {
                                                    let value = e.target.value.replace(/[^a-zA-Z\s]/g, "");
                                                    value = value.trimStart();
                                                    field.onChange(value);
                                                }}

                                            />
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
                                                    className="pr-16"
                                                    {...field}
                                                    disabled={true}
                                                />
                                                <Button variant={true ? "default" : "outline"} className='absolute top-8 right-2 min-w-[70px] rounded-full text-xs h-7' type='button'
                                                    onClick={handleSendOtpToEmail}
                                                    disabled={emailChangeLoading}
                                                >
                                                    {emailChangeLoading ? (
                                                        <Loader />
                                                    ) : (
                                                        t("general_module.change")
                                                    )}
                                                </Button>
                                            </div>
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

                                                    <PhoneInput
                                                        field={{
                                                            value: field.value,
                                                            onChange: (value: string) => field.onChange(value)
                                                        }}
                                                        disabled={true}
                                                    />
                                                    <Button variant={true ? "default" : "outline"} className='absolute top-1.5 right-2 min-w-[70px] rounded-full text-xs h-7' type='button'
                                                        onClick={handleSendOtpToMobile}
                                                        disabled={mobileChangeLoading}
                                                    >
                                                        {mobileChangeLoading ? (
                                                            <Loader />
                                                        ) : (
                                                            t("general_module.change")
                                                        )}
                                                    </Button>
                                                </div>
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
                                <CardFooter className="p-0 xl:p-0 flex items-center justify-end">
                                    <Button disabled={btnLoading} type="submit" className="min-w-28">
                                        {btnLoading ? <Loader /> : t("auth.save")}
                                    </Button>
                                </CardFooter>
                            )}
                    </form>
                </Form>

                <VerifyOtpModal
                    open={verifyOtpModalOpen}
                    close={() => setVerifyOtpModalOpen(false)}
                    setUpdateEmailModalOpen={setUpdateEmailModalOpen}
                    setUpdateMobileModalOpen={setUpdateMobileModalOpen}
                    setUserCredData={setUserCredData}
                    userCredData={userCredData}
                    t={t}
                />
                <NewEmailModal
                    open={updateEmailModalOpen}
                    close={() => setUpdateEmailModalOpen(false)}
                    setVerifyOtpModalOpen={setVerifyOtpModalOpen}
                    t={t}
                />
                <NewMobileModal
                    open={updateMobileModalOpen}
                    close={() => setUpdateMobileModalOpen(false)}
                    setVerifyOtpModalOpen={setVerifyOtpModalOpen}
                    t={t}
                />
            </CardContent>
        </Card>

    );
}

export default AccountSetting;
