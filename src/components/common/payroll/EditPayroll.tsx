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
import { getOnePayroll, editPayrollApi, payrollEditPayload, getPayrollSettingDateLimit } from "@/actions/payrollAction";
import { payRollValidationSchema } from "@/validation/validations";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import { mapUploadedDocumentsWithThumbnails } from "@/helpers/s3ThumbnailHelper";
import Loading from "../loader";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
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
    const [minDateLimit, setMinDateLimit] = useState<string>("");
    const addPayrollSchema = payRollValidationSchema(t, minDateLimit);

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
            // API returns assigneeId (legacy docs may still expose `guard`)
            guardId: String(
                payrollData?.assigneeId ??
                    payrollData?.guard ??
                    payrollData?.guardDetails?._id ??
                    ""
            ),
            basicWage: payrollData?.basicWage || 0,
            grossWage: payrollData?.grossWage || 0,
            netWage: payrollData?.netWage || 0,
            hourlyWage: payrollData?.hourlyWage || 0,
            overTimeWage: payrollData?.overTimeWage || 1,
            accountNumber: payrollData?.bankDetails?.accountNumber || "",
            accountHolderName: payrollData?.bankDetails?.accountHolderName || "",
            bankName: payrollData?.bankDetails?.bankName || "",
            swiftCode: payrollData?.bankDetails?.swiftCode || "",
            effectedDate: payrollData?.effectedDate ? new Date(payrollData.effectedDate).toISOString().substring(0, 7) : "",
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
                    thumbnail: string | null;
                }[] = [];

                const filesToUpload = (values.attachments ?? [])
                    .filter((item: any) => item.file instanceof File)
                    .map((item: any) => item.file);

                if (filesToUpload.length > 0) {
                    try {
                        const uploadedFiles = await uploadS3File(filesToUpload, "document");
                        const withThumbs = await mapUploadedDocumentsWithThumbnails(
                            filesToUpload,
                            uploadedFiles
                        );
                        uploadedFileObjects = withThumbs.map((doc) => ({
                            name: doc.name,
                            fileSize: doc.size,
                            type: doc.type,
                            path: doc.path,
                            thumbnail: doc.thumbnail,
                        }));
                    } catch (uploadError: any) {
                        toast.error(uploadError.message || t("common.failed_to_upload"));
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
            const response = await uploadS3File(data, "document");
            return response;
        },
        {
            onSuccess: async (res) => {
                // Handle success if needed
            },
            onError: (error: any) => {
                const errorMessage = error || t("cms.something_went_wrong");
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

    useEffect(() => {
        const guardId = formik.values.guardId;
        if (guardId) {
            getPayrollSettingDateLimit(guardId).then((res: any) => {
                if (res?.data?.minDate) {
                    setMinDateLimit(res.data.minDate);
                }
            });
        }
    }, [formik.values.guardId]);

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
                                            <div className="flex h-10 w-full min-w-0 items-center rounded-md border border-input bg-muted/30 px-3 py-2">
                                                <TableTruncatedCell value={getFieldProps("guardName").value} className="normal-case" />
                                            </div>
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
                                            <label htmlFor="effectedDate" className="block text-md mb-2">
                                                {t("payroll.effectedDate") || "Effective Date"}
                                                <span className="text-red-600">*</span>
                                            </label>
                                            <Input
                                                id="effectedDate"
                                                type="month"
                                                min={minDateLimit || (() => {
                                                     const d = new Date();
                                                     return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
                                                 })()}
                                                {...getFieldProps("effectedDate")}
                                            />
                                            <ErrorMessage name="effectedDate" component="span" className="pt-1 text-red-500 text-sm" />
                                        </div>

                                        <div>
                                            <label htmlFor="accountNumber" className="block text-sm mb-2">
                                                {t("payroll.accountNumber")}
                                                <span className="text-red-600">*</span>
                                            </label>
                                            <Input
                                                id="accountNumber"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="[0-9]*"
                                                maxLength={18}
                                                placeholder={t("payroll.enter_accountNumber")}
                                                {...getFieldProps("accountNumber")}
                                                onChange={(e) => {
                                                    const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 18);
                                                    setFieldValue("accountNumber", digitsOnly);
                                                }}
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
