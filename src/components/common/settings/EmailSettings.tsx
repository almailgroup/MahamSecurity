"use client";
import { createEmailSettings, CreateEmailSettingsPayload, getEmailSettings } from "@/actions/profileAction";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { changeEmailSettingValidationSchema } from "@/validation/validations";
import { ErrorMessage, FormikProvider, useFormik } from "formik";
import { Loader } from "lucide-react";
import { useMemo } from "react";
import { useMutation, useQuery } from "react-query";
import { toast } from "react-toastify";
import Loading2 from "../loader2";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { UserType } from "@/actions/clientCommon";

const EmailSettings = ({ t }: { t: (key: string) => string }) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const { data: emailSettingData, isFetching } = useQuery(
        useMemo(() => ["getEmailSettingData"], []),
        async () => {
            const response = await getEmailSettings();
            if (response?.status == 2) {
                handleApiError(response)
            }
            return response?.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    const schema = changeEmailSettingValidationSchema(t);
    const { mutateAsync: createEmailSettingsApi, isLoading: btnLoading } = useMutation(
        async (data: CreateEmailSettingsPayload) => {
            console.log(data);
            const response = await createEmailSettings(data);
            return response;
        },
        {
            onSuccess: (response) => {
                console.log("HERERE");
                const errorStatus = response?.status;
                if (errorStatus == 2) {
                    handleApiError(response?.error, setFieldError);
                } else {
                    toast.success(response.message);
                }
            },
            onError: (error: any) => {
                console.log(error);
            },
            onSettled: () => {
            },
        }
    );

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            senderName: emailSettingData?.senderName ?? "",
            senderEmail: emailSettingData?.senderEmail ?? "",
            smtpDriver: emailSettingData?.smtpDriver ?? "",
            smtpHost: emailSettingData?.smtpHost ?? "",
            smtpUsername: emailSettingData?.smtpUsername ?? "",
            smtpPassword: emailSettingData?.smtpPassword ?? "",
            smtpEncryption: emailSettingData?.smtpEncryption ?? "",
            smtpPort: String(emailSettingData?.smtpPort) ?? "",
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            await createEmailSettingsApi(values);
        },
    });

    const {
        handleSubmit,
        getFieldProps,
        setFieldError,
    } = formik;

    return (
        <Card>
            {isFetching ?
                <Loading2 />
                :
                <>
                    <CardHeader className="pb-0 xl:pb-0">
                    </CardHeader>
                    <CardContent>
                        <FormikProvider value={formik}>
                            <form onSubmit={handleSubmit} className="">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 xl:gap-6 mb-4 xl:mb-6">

                                    <div>
                                        <label
                                            htmlFor="senderName"
                                            className="block text-sm font-medium"
                                        >
                                            {t("general_module.sender_name")}<span className='text-red-600'>*</span>
                                        </label>
                                        <Input
                                            id="senderName"
                                            type="text"
                                            placeholder={t("general_module.enter_sender_name")}
                                            {...getFieldProps("senderName")}
                                        />
                                        <ErrorMessage
                                            name="senderName"
                                            component="span"
                                            className="pt-1 text-red-600 text-sm"
                                        />
                                    </div>

                                    <div>
                                        <label
                                            htmlFor="senderEmail"
                                            className="block text-sm font-medium"
                                        >
                                            {t("general_module.sender_email")}<span className='text-red-600'>*</span>
                                        </label>
                                        <Input
                                            id="senderEmail"
                                            type="text"
                                            placeholder={t("general_module.enter_sender_email")}
                                            {...getFieldProps("senderEmail")}
                                        />
                                        <ErrorMessage
                                            name="senderEmail"
                                            component="span"
                                            className="pt-1 text-red-600 text-sm"
                                        />
                                    </div>

                                    <div>
                                        <label
                                            htmlFor="title"
                                            className="block text-sm font-medium"
                                        >
                                            {t("general_module.smtp_driver")}<span className='text-red-600'>*</span>
                                        </label>
                                        <Input
                                            id="title"
                                            type="text"
                                            placeholder={t("general_module.enter_smtp_driver")}
                                            {...getFieldProps("smtpDriver")}
                                        />
                                        <ErrorMessage
                                            name="smtpDriver"
                                            component="span"
                                            className="pt-1 text-red-600 text-sm"
                                        />
                                    </div>

                                    <div>
                                        <label
                                            htmlFor="title"
                                            className="block text-sm font-medium"
                                        >
                                            {t("general_module.smtp_host")}<span className='text-red-600'>*</span>
                                        </label>
                                        <Input
                                            id="title"
                                            type="text"
                                            placeholder={t("general_module.enter_smtp_host")}
                                            {...getFieldProps("smtpHost")}
                                        />
                                        <ErrorMessage
                                            name="smtpHost"
                                            component="span"
                                            className="pt-1 text-red-600 text-sm"
                                        />
                                    </div>

                                    <div>
                                        <label
                                            htmlFor="title"
                                            className="block text-sm font-medium"
                                        >
                                            {t("general_module.smtp_username")}<span className='text-red-600'>*</span>
                                        </label>
                                        <Input
                                            id="title"
                                            type="text"
                                            placeholder={t("general_module.enter_smtp_username")}
                                            {...getFieldProps("smtpUsername")}
                                        />
                                        <ErrorMessage
                                            name="smtpUsername"
                                            component="span"
                                            className="pt-1 text-red-600 text-sm"
                                        />
                                    </div>

                                    <div>
                                        <label
                                            htmlFor="title"
                                            className="block text-sm font-medium"
                                        >
                                            {t("general_module.smtp_password")}<span className='text-red-600'>*</span>
                                        </label>
                                        <Input
                                            id="title"
                                            type="text"
                                            placeholder={t("general_module.enter_smtp_password")}
                                            {...getFieldProps("smtpPassword")}
                                        />
                                        <ErrorMessage
                                            name="smtpPassword"
                                            component="span"
                                            className="pt-1 text-red-600 text-sm"
                                        />
                                    </div>

                                    <div>
                                        <label
                                            htmlFor="title"
                                            className="block text-sm font-medium"
                                        >
                                            {t("general_module.smtp_encryption")}<span className='text-red-600'>*</span>
                                        </label>
                                        <Input
                                            id="title"
                                            type="text"
                                            placeholder={t("general_module.enter_smtp_encryption")}
                                            {...getFieldProps("smtpEncryption")}
                                        />
                                        <ErrorMessage
                                            name="smtpEncryption"
                                            component="span"
                                            className="pt-1 text-red-600 text-sm"
                                        />
                                    </div>

                                    <div>
                                        <label
                                            htmlFor="title"
                                            className="block text-sm font-medium"
                                        >
                                            {t("general_module.smtp_port")}<span className='text-red-600'>*</span>
                                        </label>
                                        <Input
                                            id="title"
                                            type="text"
                                            placeholder={t("general_module.enter_smtp_port")}
                                            {...getFieldProps("smtpPort")}
                                        />
                                        <ErrorMessage
                                            name="smtpPort"
                                            component="span"
                                            className="pt-1 text-red-600 text-sm"
                                        />
                                    </div>

                                </div>
                                {([UserType.ADMIN].includes(adminData.userType) ||
                                    ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                        permissions.includes("smtp_update"))) && (
                                        <CardFooter className="p-0 xl:p-0 flex items-center justify-end">
                                            <Button disabled={btnLoading} type="submit" className="min-w-28">
                                                {btnLoading ? <Loader /> : t("auth.save")}
                                            </Button>
                                        </CardFooter>
                                    )}
                            </form>
                        </FormikProvider>
                    </CardContent>
                </>}
        </Card>
    );
}

export default EmailSettings;
