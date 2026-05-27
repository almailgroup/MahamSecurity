"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader, ArrowLeft } from "lucide-react";
import { useState, useMemo, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { getOnePayroll, editPayrollApi, payrollEditPayload } from "@/actions/payrollAction";
import { payRollValidationSchema } from "@/validation/validations";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { uploadMultipleFiles } from "@/helpers/uploadImageHelper";
import Loading from "../loader";
import { useAppNavigation } from "@/hooks/useAppNavigation";

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

export interface FileDetail {
    name: string;
    size: number;
    type: "image" | "pdf" | "video";
    path: string;
    thumbnail?: string | null;
    file?: File;
    url: string;
    _id?: string;
}

const EditPayroll = ({ t }: { t: (key: string) => string }) => {
    const { navigateTo } = useAppNavigation();
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const router = useRouter();
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const payrollSettingId: any = searchParams.get("id");
    const addPayrollSchema = payRollValidationSchema(t);

    const { data: payrollData, isLoading } = useQuery(
        useMemo(() => ["payrollList", payrollSettingId], [payrollSettingId]),
        async () => {
            const response = await getOnePayroll(payrollSettingId);
            if (response?.status == 2) {
                handleApiError(response);
            }
            return response?.data;
        },
        {
            enabled: !!payrollSettingId,
            refetchOnWindowFocus: false,
        }
    );

    // Initialize formik with proper default values
    const formik = useFormik<payrollEditPayload>({
        enableReinitialize: true,
        initialValues: {
            payrollSettingId: payrollData?._id || "",
            guardId: payrollData?.guard || "",
            basicWage: payrollData?.basicWage || 0,
            grossWage: payrollData?.grossWage || 0,
            netWage: payrollData?.netWage || 0,
            hourlyWage: payrollData?.hourlyWage || 0,
            overTimeWage: payrollData?.overTimeWage || 1,
            accountNumber: payrollData?.bankDetails?.accountNumber || "",
            accountHolderName: payrollData?.bankDetails?.accountHolderName || "",
            bankName: payrollData?.bankDetails?.bankName || "",
            swiftCode: payrollData?.bankDetails?.swiftCode || "",
            attachments: [],
            removeDocument: [],
        },
        validateOnBlur: false,
        validate: createZodValidator(addPayrollSchema),
        onSubmit: async (values) => {
            try {
                setBtnLoading(true);
                let uploadedFileObjects: {
                    name: string;
                    fileSize: number;
                    type: string;
                    path: string;
                    thumbnail: null;
                }[] = [];

                const filesToUpload = (values.attachments ?? [])
                    .filter((item: any) => item.file instanceof File)
                    .map((item: any) => item.file);

                if (filesToUpload.length > 0) {
                    try {
                        const uploadedFiles = await uploadMultipleFiles(filesToUpload, "document");
                        uploadedFileObjects = uploadedFiles.map((uploaded: any, index: number) => ({
                            name: filesToUpload[index].name,
                            fileSize: filesToUpload[index].size,
                            type: filesToUpload[index].type,
                            path: uploaded.path,
                            thumbnail: null,
                        }));
                    } catch (uploadError: any) {
                        toast.error(uploadError.message || "Failed to upload files.");
                        setBtnLoading(false);
                        return;
                    }
                }

                const payload = {
                    ...values,
                    attachments: uploadedFileObjects,
                };

                await editPayroll(payload);
            } catch {
                setBtnLoading(false);
            }
        },
    });

    // Properly set attachments when payrollData is loaded
    useEffect(() => {
        if (payrollData?.attachments && Array.isArray(payrollData.attachments) && payrollData.attachments.length > 0) {
            const formattedImages = payrollData.attachments
                .map((doc: any) => {
                    // Ensure we have a valid path
                    const imagePath = doc.fileUrl
                        ? `${BASE_URL}/${doc.fileUrl}`
                        : doc.path
                            ? doc.path.startsWith("http")
                                ? doc.path
                                : `${BASE_URL}/${doc.path}`
                            : "";

                    return {
                        path: imagePath,
                        name: doc.name || "Unknown",
                        _id: doc._id,
                        size: doc.size || doc.fileSize || 0,
                        type: doc.type || "image",
                        url: imagePath,
                        thumbnail: doc.thumbnail || null,
                    };
                })
                .filter((img: FileDetail) => img.path); // Filter out items without valid paths

            // Only update if the attachments are different
            if (JSON.stringify(formattedImages) !== JSON.stringify(formik.values.attachments)) {
                formik.setFieldValue("attachments", formattedImages);
            }
        }
    }, [payrollData?.attachments]);

    const { mutateAsync: editPayroll } = useMutation(
        async (data: payrollEditPayload) => {
            return await editPayrollApi(data);
        },
        {
            onSuccess: async (data: any) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, formik.setFieldError);
                } else {
                    toast.success("Payroll updated successfully.");
                    router.push(`list`);
                    queryClient.invalidateQueries(["payrollList"]);
                }
                setBtnLoading(false);
            },
            onError: (error) => {
                setBtnLoading(false);
            },
        }
    );

    const { mutateAsync: uploadProfile } = useMutation(
        async (data: any) => {
            const response = await uploadMultipleFiles(data, "document");
            return response;
        },
        {
            onSuccess: async (res) => {
                // Handle success if needed
            },
            onError: (error: any) => {
                const errorMessage = error || "Something went wrong! Please try again.";
                toast.error(errorMessage);
            },
            onSettled: () => setBtnLoading(false),
        }
    );

    const preventPlusMinus = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "+" || e.key === "-") {
            e.preventDefault();
        }
    };

    const limitToTwoDecimalPlaces = (event: React.ChangeEvent<HTMLInputElement>) => {
        const value = event.target.value;
        if (value.includes(".")) {
            const [integerPart, decimalPart] = value.split(".");
            if (decimalPart.length > 2) {
                event.target.value = `${integerPart}.${decimalPart.slice(0, 2)}`;
            }
        }
    };

    const { handleSubmit, getFieldProps, setFieldValue } = formik;

    // Cleanup blob URLs on unmount
    useEffect(() => {
        return () => {
            const attachments = formik.values.attachments || [];
            attachments.forEach((attachment) => {
                if (attachment.path && attachment.path.startsWith("blob:")) {
                    URL.revokeObjectURL(attachment.path);
                }
            });
        };
    }, []);

    useEffect(() => {
        if (payrollData?.guardDetails?.name && payrollData?.guardDetails?.email) {
            const nameWithEmail = `${payrollData.guardDetails.name} (${payrollData.guardDetails.email})`;
            setFieldValue("guardName", nameWithEmail);
        }
    }, [payrollData, setFieldValue]);

    return (
        <>
            {isLoading ? (
                <Loading />
            ) : (
                <Card className="mb-6">
                    <CardHeader className="flex-row justify-end items-center space-y-0 flex-wrap gap-4">
                        <div className="flex justify-end items-center gap-2">
                            <Button className={"ps-2"} size={"sm"} onClick={() => navigateTo("payroll/list")}>
                                <ArrowLeft className="me-1" /> {t("general_module.back")}
                            </Button>
                        </div>
                    </CardHeader>
                    <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
                        <div className="dialog-body">
                            <FormikProvider value={formik}>
                                <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label htmlFor="guard" className="block text-md mb-2">
                                                {t("payroll.select_guard")}
                                                <span className="text-red-600">*</span>
                                            </label>
                                            <Input type="text" value={getFieldProps("guardName").value} disabled={true} />
                                            <ErrorMessage name="guardId" component="span" className="text-red-600 text-sm" />
                                        </div>

                                        <div>
                                            <label htmlFor="basicWage" className="block text-md mb-2">
                                                {t("payroll.basicwage")}
                                            </label>
                                            <Input
                                                id="basicWage"
                                                type="number"
                                                placeholder={t("payroll.enter_basicwage")}
                                                onKeyDown={preventPlusMinus}
                                                onInput={limitToTwoDecimalPlaces}
                                                {...getFieldProps("basicWage")}
                                            />
                                            <ErrorMessage
                                                name="basicWage"
                                                component="span"
                                                className="pt-1 text-red-500 text-sm"
                                            />
                                        </div>

                                        <div>
                                            <label htmlFor="grossWage" className="block text-md mb-2">
                                                {t("payroll.grosswage")}
                                            </label>
                                            <Input
                                                id="grossWage"
                                                type="number"
                                                placeholder={t("payroll.enter_grosswage")}
                                                onKeyDown={preventPlusMinus}
                                                onInput={limitToTwoDecimalPlaces}
                                                {...getFieldProps("grossWage")}
                                            />
                                            <ErrorMessage
                                                name="grossWage"
                                                component="span"
                                                className="pt-1 text-red-500 text-sm"
                                            />
                                        </div>

                                        <div>
                                            <label htmlFor="netWage" className="block text-md mb-2">
                                                {t("payroll.netwage")}
                                            </label>
                                            <Input
                                                id="netWage"
                                                type="number"
                                                placeholder={t("payroll.enter_netwage")}
                                                onKeyDown={preventPlusMinus}
                                                onInput={limitToTwoDecimalPlaces}
                                                {...getFieldProps("netWage")}
                                            />
                                            <ErrorMessage name="netWage" component="span" className="pt-1 text-red-500 text-sm" />
                                        </div>

                                        <div>
                                            <label htmlFor="hourlyWage" className="block text-md mb-2">
                                                {t("payroll.hourlywage")}
                                            </label>
                                            <Input
                                                id="hourlyWage"
                                                type="number"
                                                placeholder={t("payroll.enter_hourlywage")}
                                                onKeyDown={preventPlusMinus}
                                                onInput={limitToTwoDecimalPlaces}
                                                {...getFieldProps("hourlyWage")}
                                            />
                                            <ErrorMessage
                                                name="hourlyWage"
                                                component="span"
                                                className="pt-1 text-red-500 text-sm"
                                            />
                                        </div>

                                        <div>
                                            <label htmlFor="overTimeWage" className="block text-sm mb-2">
                                                {t("payroll.overTimewage")} (HourlyWage Multiplier for overtime, e.g., 1.5 means
                                                150%)
                                            </label>
                                            <Input
                                                id="overTimeWage"
                                                type="number"
                                                placeholder={t("payroll.enter_overTimewage")}
                                                onKeyDown={preventPlusMinus}
                                                onInput={limitToTwoDecimalPlaces}
                                                {...getFieldProps("overTimeWage")}
                                            />
                                            <ErrorMessage
                                                name="overTimeWage"
                                                component="span"
                                                className="pt-1 text-red-500 text-sm"
                                            />
                                        </div>

                                        <div>
                                            <label htmlFor="accountNumber" className="block text-sm mb-2">
                                                {t("payroll.accountNumber")}
                                                <span className="text-red-600">*</span>
                                            </label>
                                            <Input
                                                id="accountNumber"
                                                type="text"
                                                placeholder={t("payroll.enter_accountNumber")}
                                                {...getFieldProps("accountNumber")}
                                            />
                                            <ErrorMessage
                                                name="accountNumber"
                                                component="span"
                                                className="pt-1 text-red-500 text-sm"
                                            />
                                        </div>

                                        <div>
                                            <label htmlFor="accountHolderName" className="block text-sm mb-2">
                                                {t("payroll.accountHolderName")}
                                                <span className="text-red-600">*</span>
                                            </label>
                                            <Input
                                                id="accountHolderName"
                                                type="text"
                                                placeholder={t("payroll.enter_accountHolderName")}
                                                {...getFieldProps("accountHolderName")}
                                            />
                                            <ErrorMessage
                                                name="accountHolderName"
                                                component="span"
                                                className="pt-1 text-red-500 text-sm"
                                            />
                                        </div>

                                        <div>
                                            <label htmlFor="bankName" className="block text-sm mb-2">
                                                {t("payroll.bankName")}
                                                <span className="text-red-600">*</span>
                                            </label>
                                            <Input
                                                id="bankName"
                                                type="text"
                                                placeholder={t("payroll.enter_bankName")}
                                                {...getFieldProps("bankName")}
                                            />
                                            <ErrorMessage name="bankName" component="span" className="pt-1 text-red-500 text-sm" />
                                        </div>

                                        <div>
                                            <label htmlFor="swiftCode" className="block text-sm mb-2">
                                                {t("payroll.swiftCode")}
                                                <span className="text-red-600">*</span>
                                            </label>
                                            <Input
                                                id="swiftCode"
                                                type="text"
                                                placeholder={t("payroll.enter_swiftCode")}
                                                {...getFieldProps("swiftCode")}
                                            />
                                            <ErrorMessage
                                                name="swiftCode"
                                                component="span"
                                                className="pt-1 text-red-500 text-sm"
                                            />
                                        </div>
                                    </div>

                                    {/* Submit Button */}
                                    <div className="p-0 xl:p-0 flex items-center justify-end">
                                        <Button type="submit" disabled={btnLoading} className="min-w-28">
                                            {btnLoading ? <Loader className="animate-spin" /> : t("common.update")}
                                        </Button>
                                    </div>
                                </form>
                            </FormikProvider>
                        </div>
                    </CardContent>
                </Card>
            )}
        </>
    );
};

export default EditPayroll;
