import { useEffect, useMemo, useState } from "react";
import { FormikProvider, useFormik, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Camera, Loader, Mail, User } from "lucide-react";
import { Label } from "@/components/ui/label";
import { DataResponse, getProfile, updateCredential, updateProfile } from "@/actions/authAction";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import PhoneInput from "@/components/ui/phone-input";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import { generateS3Thumbnail } from "@/aws/fileUpload";
import { buildS3ThumbnailKey, s3PublicUrl } from "@/helpers/s3ThumbnailHelper";
import permissionProvider from "@/context/PermissionProvider";
import { getAccountSchema, getSiteAccountSchema } from "@/validation/validations";
import NewMobileModal from "@/modals/NewMobileModal";
import VerifyOtpModal from "@/modals/VerifyOtpModal";
import NewEmailModal from "@/modals/NewEmailModal";
import ImagePreviewModal from "../ImagePreviewModal";
import Image from "next/image";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

type AccountSettingProps = {
    t: (key: string) => string;
};

const AccountSetting = ({ t }: AccountSettingProps) => {
    const useStore = useAuthStore();
    const { updateAdminData, userAuthData, updateUserAuthData, adminData } = useStore();
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const { permissions } = permissionProvider();
    const [updateEmailModalOpen, setUpdateEmailModalOpen] = useState<boolean>(false);
    const [updateMobileModalOpen, setUpdateMobileModalOpen] = useState<boolean>(false);
    const [verifyOtpModalOpen, setVerifyOtpModalOpen] = useState(false);
    const [selectedImage, setSelectedImage] = useState<string | null>();
    const [uploadedImage, setUploadedImage] = useState("");
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState("");
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [emailChangeLoading, setEmailChangeLoading] = useState(false);
    const [mobileChangeLoading, setMobileChangeLoading] = useState(false);
    const generalSchema = getAccountSchema(t);
    const siteSchema = getSiteAccountSchema(t);
    const schema = adminData?.userType === UserType.SITE_MANAGEMENT ? siteSchema : generalSchema;

    const { data: profileData, isFetching: profileLoading } = useQuery(
        useMemo(() => ["adminProfile"], []),
        async () => {
            const response = await getProfile();
            if (response?.status == 2) {
                handleApiError(response);
            }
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
        mobile: profileData?.mobile,
    });

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            name: profileData?.name || "",
            email: profileData?.email || "",
            mobile: profileData?.mobile || "",
            profileImage: profileData?.profileImage || "",
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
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
        },
    });

    const { handleSubmit, getFieldProps, setFieldError, setFieldValue, setFieldTouched, values } = formik;

    const { mutateAsync: updateProfileApi } = useMutation(
        async (data: any) => {
            const response = await updateProfile(data);
            return response;
        },
        {
            onSuccess: (data: any) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    if (typeof data?.error === "string") {
                        toast.error(t(data.error) || data.error);
                    } else {
                        handleApiError(data?.error, setFieldError);
                    }
                } else {
                    toast.success(data?.message);
                    queryClient.invalidateQueries(["adminProfile"]);
                    updateUserAuthData({});
                }
                setBtnLoading(false);
            },
            onError: (error: any) => {
                setBtnLoading(false);
            },
            onSettled: () => setBtnLoading(false),
        }
    );

    const { mutateAsync: uploadProfile } = useMutation(
        async (data: any) => {
            const uploadedKey = (await uploadS3File(data, "profile")) as string;
            // Create profile/.../thumbnail/{name}.webp — DB keeps original path only
            const thumb = await generateS3Thumbnail(uploadedKey);
            if (!thumb.success) {
                console.warn("Profile thumbnail failed:", thumb.error);
            }
            return uploadedKey;
        },
        {
            onSuccess: async (res) => {
                const payload = {
                    name: values.name,
                    email: userAuthData?.email,
                    mobile: userAuthData?.mobile,
                    emailToken: userAuthData?.emailToken || undefined,
                    mobileToken: userAuthData?.mobileToken || undefined,
                    profileImage: res,
                };

                await updateProfileApi(payload);
            },
            onError: (error: any) => {
                const errorMessage = error || t("cms.something_went_wrong");
                toast.error(errorMessage);
            },
            onSettled: () => setBtnLoading(false),
        }
    );

    // Function for handle send OTP to Email
    async function handleSendOtpToEmail() {
        setEmailChangeLoading(true);
        try {
            const { data, message, error }: DataResponse = await updateCredential({ type: 2 });

            const errorStatus = data?.status;
            if (errorStatus == 2 || error) {
                handleApiError(data?.error || error, setFieldError);
            }

            if (message) {
                toast.success(message);
                updateUserAuthData({
                    ...userAuthData,
                    token: data?.token,
                    verifyType: data?.verifyType,
                    type: 2,
                    isFirstTimeForEmail: true,
                });
                setVerifyOtpModalOpen(true);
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
            const { data, message, error }: DataResponse = await updateCredential({ type: 1 });

            const errorStatus = data?.status;
            if (errorStatus == 2 || error) {
                handleApiError(data?.error || error, setFieldError);
            }

            if (message) {
                toast.success(message);
                updateUserAuthData({
                    ...userAuthData,
                    token: data?.token,
                    type: 1,
                    verifyType: data?.verifyType,
                    isFirstTimeForMobile: true,
                });
                setVerifyOtpModalOpen(true);
            }
        } catch (error) {
            console.error("Error sending OTP to mobile:", error);
        } finally {
            setMobileChangeLoading(false);
        }
    }

    useEffect(() => {
        if (profileData) {
            // First set the userCredData from profileData
            setUserCredData({
                email: profileData?.email ?? "",
                mobile: profileData?.mobile ?? "",
            });

            // Then update formik values if needed
            if (profileData?.email && profileData.email !== values.email) {
                setFieldValue("email", profileData.email);
            }

            if (profileData?.mobile && profileData.mobile !== values.mobile) {
                setFieldValue("mobile", profileData.mobile);
            }

            setIsLoading(false);
        }
    }, [profileData]);

    // Add another effect to handle when userCredData changes (e.g. after OTP verification)
    useEffect(() => {
        if (userCredData?.email && userCredData.email !== values.email) {
            setFieldValue("email", userCredData.email);
        }

        if (userCredData?.mobile && userCredData.mobile !== values.mobile) {
            setFieldValue("mobile", userCredData.mobile);
        }
    }, [userCredData]);

    const handleImageChange = async (event: any) => {
        const file: any = event.target.files?.[0];
        if (file) {
            const allowedExtensions = /(\.jpeg|\.jpg|\.webp|\.png)$/i;
            const fileName = file?.name;

            if (file.size > 5 * 1024 * 1024) {
                toast.error("File size should not exceed 5 MB");
                return;
            }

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
        if (!profileData?.profileImage) {
            setSelectedImage(null);
            return;
        }
        const originalUrl = `${BASE_URL}/${profileData.profileImage}`;
        const thumbKey = buildS3ThumbnailKey(profileData.profileImage);
        // Round avatar shows thumbnail; original remains in S3 for full use
        setSelectedImage(s3PublicUrl(thumbKey) || originalUrl);
    }, [profileData]);

    const profileOriginalImageSrc = () => {
        if (uploadedImage && typeof uploadedImage !== "string" && selectedImage?.startsWith("blob:")) {
            return selectedImage;
        }
        if (profileData?.profileImage) {
            return `${BASE_URL}/${profileData.profileImage}`;
        }
        return selectedImage || "";
    };

    const handleOpenImagePreview = () => {
        const src = profileOriginalImageSrc();
        if (!src) return;
        setImagePreviewLink(src);
        setImagePreviewModal(true);
    };

    return (
        <Card>
            <CardHeader className="pb-0 xl:pb-0">{/* <H5>{t("general_module.account_setting")}</H5> */}</CardHeader>
            <CardContent>
                <FormikProvider value={formik}>
                    <form onSubmit={handleSubmit}>
                        <div className="grid grid-cols-1 gap-4 mb-4 xl:mb-6">
                            <div className="flex items-center justify-center">
                                <div className="w-32 h-32 mx-auto relative">
                                    <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center">
                                        {selectedImage ? (
                                            <Image
                                                src={selectedImage}
                                                alt="Profile Picture"
                                                width={240}
                                                height={240}
                                                unoptimized
                                                className="w-full h-full object-cover object-center border rounded-full cursor-pointer"
                                                onClick={handleOpenImagePreview}
                                            />
                                        ) : (
                                            <div
                                                className="flex items-center justify-center font-bold text-2xl w-full h-full rounded-full"
                                                style={{
                                                    backgroundColor: "#ff4d94",
                                                    color: "#ccffff",
                                                    fontSize: "35px",
                                                }}
                                            >
                                                {`${adminData?.name?.charAt(0)?.toUpperCase() || ""}`}
                                            </div>
                                        )}
                                    </div>
                                    {([UserType.COMPANY, UserType.ADMIN, UserType.SITE_MANAGEMENT].includes(adminData.userType) ||
                                        ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                            permissions.includes("admin_profile_update")) ||
                                        ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                            permissions.includes("company_profile_update"))) && (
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

                            {adminData?.userType !== UserType.SITE_MANAGEMENT && (
                                <div>
                                    <Label className="text-sm text-foreground inline-block mb-1.5 font-normal">
                                        {t("general_module.name")}
                                        <span className="text-red-600">*</span>
                                    </Label>
                                    <div className="relative">
                                        <User className="text-primary absolute start-3 top-1/2 transform -translate-y-1/2 w-4 h-4" />
                                        <Input
                                            type="text"
                                            placeholder={t("general_module.enter_name")}
                                            className="ps-10"
                                            {...getFieldProps("name")}
                                            onChange={(e: any) => {
                                                let value = e.target.value.replace(/[^a-zA-Z\s]/g, "");
                                                value = value.trimStart();
                                                setFieldValue("name", value);
                                            }}
                                        />
                                    </div>
                                    <ErrorMessage name="name" component="span" className="pt-1 text-red-600 text-sm" />
                                </div>
                            )}

                            {adminData?.userType === UserType.SITE_MANAGEMENT && (
                                <div>
                                    <Label className="text-sm text-foreground inline-block mb-1.5 font-normal">
                                        {t("site.site_name")}
                                        <span className="text-red-600">*</span>
                                    </Label>
                                    <div className="relative">
                                        <User className="text-primary absolute start-3 top-1/2 transform -translate-y-1/2 w-4 h-4" />
                                        <Input
                                            type="text"
                                            placeholder={t("site.enter_site_name")}
                                            className="ps-10"
                                            {...getFieldProps("name")}
                                        />
                                    </div>
                                    <ErrorMessage name="name" component="span" className="pt-1 text-red-600 text-sm" />
                                </div>
                            )}

                            <div>
                                <Label className="text-sm text-foreground inline-block mb-1.5 font-normal">
                                    {t("general_module.email_address")}
                                    <span className="text-red-600">*</span>
                                </Label>
                                <div className="relative">
                                    <Mail className="text-primary absolute start-3 top-1/2 transform -translate-y-1/2 w-4 h-4" />
                                    <Input type="email" className="ps-10 pe-16" {...getFieldProps("email")} disabled={true} />
                                    {([UserType.COMPANY, UserType.ADMIN, UserType.SITE_MANAGEMENT].includes(adminData.userType) ||
                                        ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                            permissions.includes("admin_profile_update")) ||
                                        ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                            permissions.includes("company_profile_update"))) && (
                                            <Button
                                                variant="default"
                                                className="absolute top-1/2 transform -translate-y-1/2 end-2 min-w-[70px] rounded-full text-xs h-7"
                                                type="button"
                                                onClick={handleSendOtpToEmail}
                                                disabled={emailChangeLoading}
                                            >
                                                {emailChangeLoading ? <Loader /> : t("general_module.change")}
                                            </Button>
                                        )}
                                </div>
                                <ErrorMessage name="email" component="span" className="pt-1 text-red-600 text-sm" />
                            </div>

                            <div>
                                <Label className="text-sm text-foreground inline-block mb-1.5 font-normal">
                                    {t("general_module.contact_number")}
                                    <span className="text-red-600">*</span>
                                </Label>
                                <div className="relative">
                                    <PhoneInput
                                        field={{
                                            name: "mobile",
                                            value: values.mobile,
                                            onChange: (value: string) => setFieldValue("mobile", value),
                                            onBlur: () => setFieldTouched("mobile", true),
                                        }}
                                        disabled={true}
                                    />
                                    {([UserType.COMPANY, UserType.ADMIN, UserType.SITE_MANAGEMENT].includes(adminData.userType) ||
                                        ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                            permissions.includes("admin_profile_update")) ||
                                        ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                            permissions.includes("company_profile_update"))) && (
                                            <Button
                                                variant="default"
                                                className="absolute top-1.5 end-2 min-w-[70px] rounded-full text-xs h-7"
                                                type="button"
                                                onClick={handleSendOtpToMobile}
                                                disabled={mobileChangeLoading}
                                            >
                                                {mobileChangeLoading ? <Loader /> : t("general_module.change")}
                                            </Button>
                                        )}
                                </div>
                                <ErrorMessage name="mobile" component="span" className="pt-1 text-red-600 text-sm" />
                            </div>
                        </div>
                        {([UserType.COMPANY, UserType.ADMIN, UserType.SITE_MANAGEMENT].includes(adminData.userType) ||
                            ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                permissions.includes("admin_profile_update")) ||
                            ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                permissions.includes("company_profile_update"))) && (
                                <CardFooter className="p-0 xl:p-0 flex items-center justify-end">
                                    <Button disabled={btnLoading} type="submit" className="min-w-28">
                                        {btnLoading ? <Loader /> : t("auth.save")}
                                    </Button>
                                </CardFooter>
                            )}
                    </form>
                </FormikProvider>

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
                {imagePreviewModal && (
                    <ImagePreviewModal
                        modalOpen={imagePreviewModal}
                        modelClose={() => {
                            setImagePreviewModal(false);
                            setImagePreviewLink("");
                        }}
                        imagePreview={imagePreviewLink}
                    />
                )}
            </CardContent>
        </Card>
    );
};

export default AccountSetting;
