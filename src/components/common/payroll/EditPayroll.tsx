"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Calendar, ChevronRight, Loader, Mail, X, ArrowLeft } from "lucide-react";
import { FC, useState, useMemo, useEffect, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getGuardList } from "@/actions/authAction";
import { addPayrollApi, payrollAddPayload, getOnePayroll, editPayrollApi, payrollEditPayload } from "@/actions/payrollAction"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { useFieldArray, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { LocateFixed } from "lucide-react";
import GoogleMapModal from "@/modals/GoogleMapModal"
import Image from "next/image";
import PhoneInput from "@/components/ui/phone-input";
import { InputIcon } from "@/components/ui/input-icon";
import { payRollValidationSchema } from "@/validation/validations";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { uploadMultipleFiles } from "@/helpers/uploadImageHelper";
import { SingleDatePicker } from "@/components/ui/CustomDatePicker"
import moment from "moment"
import Loading from "../loader";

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

const todayDate = new Date().toISOString().split("T")[0];

const EditPayroll = ({ t }: { t: (key: string) => string }) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const router = useRouter();
    const [countryId, setCountryId] = useState<any>()
    const [stateId, setStateId] = useState<any>()
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const payrollSettingId: any = searchParams.get("id");
    const addPayrollSchema = payRollValidationSchema(t);

    type GuardDoc = {
        name: string;
        size: number;
        type: string;
        path: string;
        thumbnail: string | null;
    };

    const { data: payrollData, isLoading, } = useQuery(
        useMemo(() => ["payrollList", payrollSettingId], [payrollSettingId]),
        async () => {
            const response = await getOnePayroll(payrollSettingId);
            if (response?.status == 2) {
                handleApiError(response)
            }
            return response?.data
        },
        {
            enabled: !!payrollSettingId,
            refetchOnWindowFocus: false,
        },
    )

    console.log(payrollData, "payrollData");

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
                        const uploadedFiles = await uploadMultipleFiles(filesToUpload, 'document');
                        uploadedFileObjects = uploadedFiles.map((uploaded: any, index: number) => ({
                            name: filesToUpload[index].name,
                            fileSize: filesToUpload[index].size,
                            type: filesToUpload[index].type,
                            path: uploaded.path,
                            thumbnail: null
                        }));
                    } catch (uploadError: any) {
                        toast.error(uploadError.message || 'Failed to upload files.');
                        setBtnLoading(false);
                        return;
                    }
                }

                const payload = {
                    ...values,
                    attachments: uploadedFileObjects
                };

                await editPayroll(payload);
            }
            catch {
                setBtnLoading(false);
            }
        }
    });

    // Properly set attachments when payrollData is loaded
    useEffect(() => {
        if (payrollData?.attachments && Array.isArray(payrollData.attachments) && payrollData.attachments.length > 0) {
            const formattedImages = payrollData.attachments.map((doc: any) => {
                // Ensure we have a valid path
                const imagePath = doc.fileUrl
                    ? `${BASE_URL}/${doc.fileUrl}`
                    : doc.path
                        ? (doc.path.startsWith('http') ? doc.path : `${BASE_URL}/${doc.path}`)
                        : '';

                return {
                    path: imagePath,
                    name: doc.name || 'Unknown',
                    _id: doc._id,
                    size: doc.size || doc.fileSize || 0,
                    type: doc.type || 'image',
                    url: imagePath,
                    thumbnail: doc.thumbnail || null
                };
            }).filter((img: FileDetail) => img.path); // Filter out items without valid paths

            // Only update if the attachments are different
            if (JSON.stringify(formattedImages) !== JSON.stringify(formik.values.attachments)) {
                formik.setFieldValue("attachments", formattedImages);
            }
        }
    }, [payrollData?.attachments]);

    const { mutateAsync: editPayroll } = useMutation(
        async (data: payrollEditPayload) => {
            return await editPayrollApi(data)
        },
        {
            onSuccess: async (data: any) => {
                const errorStatus = data?.status
                if (errorStatus == 2) {
                    handleApiError(data?.error, formik.setFieldError)
                } else {
                    toast.success("Payroll updated successfully.")
                    router.push(`list`)
                    queryClient.invalidateQueries(["payrollList"])
                }
                setBtnLoading(false)
            },
            onError: (error) => {
                setBtnLoading(false)
            },
        },
    )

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

    // const { data: guardData, isFetching, refetch, } = useQuery(
    //     ["guardList", currentPage, limit],
    //     async () => {
    //         const isPermission = true
    //         const response = await getGuardList({
    //             page: currentPage,
    //             limit: limit,
    //             isPermission: isPermission
    //         })
    //         return response?.data
    //     },
    //     {
    //         enabled: true,
    //         refetchOnWindowFocus: false,
    //         keepPreviousData: true,
    //     }
    // );

    const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);

        // Validate file types and sizes
        const validFiles = files.filter(file => {
            const isValidType = file.type.startsWith('image/') || file.type === 'application/pdf';
            const isValidSize = file.size <= 10 * 1024 * 1024; // 10MB limit

            if (!isValidType) {
                toast.error(`${file.name} is not a valid file type. Only images and PDFs are allowed.`);
                return false;
            }

            if (!isValidSize) {
                toast.error(`${file.name} is too large. Maximum file size is 10MB.`);
                return false;
            }

            return true;
        });

        if (validFiles.length === 0) return;

        const uploadedDocs = validFiles.map((file: File) => {
            const objectUrl = URL.createObjectURL(file);

            return {
                file,
                name: file.name,
                size: file.size,
                type: file.type.startsWith('image/') ? 'image' : 'pdf',
                path: objectUrl,
                url: objectUrl,
                thumbnail: null,
            };
        });

        const currentAttachments = formik.values.attachments || [];
        formik.setFieldValue('attachments', [...currentAttachments, ...uploadedDocs]);

        // Clear the input value to allow uploading the same file again
        e.target.value = '';
    }, [formik.values.attachments, formik.setFieldValue]);

    const preventPlusMinus = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "+" || e.key === "-") {
            e.preventDefault();
        }
    };

    const limitToTwoDecimalPlaces = (event: React.ChangeEvent<HTMLInputElement>) => {
        const value = event.target.value;
        if (value.includes('.')) {
            const [integerPart, decimalPart] = value.split('.');
            if (decimalPart.length > 2) {
                event.target.value = `${integerPart}.${decimalPart.slice(0, 2)}`;
            }
        }
    };

    const today = new Date();

    const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, setFieldTouched, values, errors } = formik;

    const handleRemoveImage = useCallback((removeIndex: number) => {
        const attachments = formik.values.attachments ?? [];
        const removedItem = attachments[removeIndex];

        // If it's an existing file with an _id, add it to removeDocument array
        if (removedItem && removedItem._id) {
            const updatedRemoveDocs = [...(formik.values.removeDocument || []), removedItem._id];
            formik.setFieldValue("removeDocument", updatedRemoveDocs);
        }

        // If it has a blob URL, revoke it to prevent memory leaks
        if (removedItem?.path && removedItem.path.startsWith('blob:')) {
            URL.revokeObjectURL(removedItem.path);
        }

        // Remove the item from attachments
        const updatedDocs = attachments.filter((_, i) => i !== removeIndex);
        formik.setFieldValue("attachments", updatedDocs);
    }, [formik.values.attachments, formik.values.removeDocument, formik.setFieldValue]);

    // Cleanup blob URLs on unmount
    useEffect(() => {
        return () => {
            const attachments = formik.values.attachments || [];
            attachments.forEach(attachment => {
                if (attachment.path && attachment.path.startsWith('blob:')) {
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
                            <Button className={"ps-2"} size={"sm"} onClick={() => router.back()}>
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
                                            <label htmlFor="guard" className="block text-md">
                                                {t("payroll.select_guard")}<span className='text-red-600'>*</span>
                                            </label>
                                            <Input
                                                type="text"
                                                value={getFieldProps("guardName").value}
                                                disabled={true}
                                            />
                                            {/* <Select
                                                value={values.guardId}
                                                onValueChange={(value) => {
                                                    setFieldValue("guardId", value);
                                                }}
                                            >
                                                <SelectTrigger className="input-class text-muted">
                                                    <SelectValue placeholder="Select Guard" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectGroup>
                                                        <SelectLabel>{t("payroll.select_guard")}</SelectLabel>
                                                        {isLoading && <SelectItem value="loading">Loading...</SelectItem>}
                                                        {guardData && guardData?.length > 0 ? (
                                                            guardData?.map((pkg: any) => (
                                                                <SelectItem key={pkg._id} value={pkg._id}>
                                                                    {`${pkg.name} (${pkg.email})`}
                                                                </SelectItem>
                                                            ))
                                                        ) : (
                                                            <div className="px-3 py-2 text-sm text-muted-foreground">
                                                                {t("general_module.no_guards_found")}
                                                            </div>
                                                        )}
                                                    </SelectGroup>
                                                </SelectContent>
                                            </Select> */}
                                            <ErrorMessage
                                                name="guardId"
                                                component="span"
                                                className="text-red-600 text-sm"
                                            />
                                        </div>

                                        <div>
                                            <label htmlFor="basicWage" className="block text-md">{t("payroll.basicwage")}</label>
                                            <Input
                                                id="basicWage"
                                                type="number"
                                                placeholder={t("payroll.enter_basicwage")}
                                                onKeyDown={preventPlusMinus}
                                                onInput={limitToTwoDecimalPlaces}
                                                {...getFieldProps("basicWage")}
                                            />
                                            <ErrorMessage name="basicWage" component="span" className="pt-1 text-red-500 text-sm" />
                                        </div>

                                        <div>
                                            <label htmlFor="grossWage" className="block text-md">{t("payroll.grosswage")}</label>
                                            <Input
                                                id="grossWage"
                                                type="number"
                                                placeholder={t("payroll.enter_grosswage")}
                                                onKeyDown={preventPlusMinus}
                                                onInput={limitToTwoDecimalPlaces}
                                                {...getFieldProps("grossWage")}
                                            />
                                            <ErrorMessage name="grossWage" component="span" className="pt-1 text-red-500 text-sm" />
                                        </div>

                                        <div>
                                            <label htmlFor="netWage" className="block text-md">{t("payroll.netwage")}</label>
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
                                            <label htmlFor="hourlyWage" className="block text-md">{t("payroll.hourlywage")}</label>
                                            <Input
                                                id="hourlyWage"
                                                type="number"
                                                placeholder={t("payroll.enter_hourlywage")}
                                                onKeyDown={preventPlusMinus}
                                                onInput={limitToTwoDecimalPlaces}
                                                {...getFieldProps("hourlyWage")}
                                            />
                                            <ErrorMessage name="hourlyWage" component="span" className="pt-1 text-red-500 text-sm" />
                                        </div>

                                        <div>
                                            <label htmlFor="overTimeWage" className="block text-sm">{t("payroll.overTimewage")} (HourlyWage Multiplier for overtime, e.g., 1.5 means 150%)</label>
                                            <Input
                                                id="overTimeWage"
                                                type="number"
                                                placeholder={t("payroll.enter_overTimewage")}
                                                onKeyDown={preventPlusMinus}
                                                onInput={limitToTwoDecimalPlaces}
                                                {...getFieldProps("overTimeWage")}
                                            />
                                            <ErrorMessage name="overTimeWage" component="span" className="pt-1 text-red-500 text-sm" />
                                        </div>

                                        <div>
                                            <label htmlFor="accountNumber" className="block text-sm">{t("payroll.accountNumber")}<span className='text-red-600'>*</span></label>
                                            <Input id="accountNumber" type="text" placeholder={t("payroll.enter_accountNumber")} {...getFieldProps("accountNumber")} />
                                            <ErrorMessage name="accountNumber" component="span" className="pt-1 text-red-500 text-sm" />
                                        </div>

                                        <div>
                                            <label htmlFor="accountHolderName" className="block text-sm">{t("payroll.accountHolderName")}<span className='text-red-600'>*</span></label>
                                            <Input id="accountHolderName" type="text" placeholder={t("payroll.enter_accountHolderName")} {...getFieldProps("accountHolderName")} />
                                            <ErrorMessage name="accountHolderName" component="span" className="pt-1 text-red-500 text-sm" />
                                        </div>

                                        <div>
                                            <label htmlFor="bankName" className="block text-sm">{t("payroll.bankName")}<span className='text-red-600'>*</span></label>
                                            <Input id="bankName" type="text" placeholder={t("payroll.enter_bankName")} {...getFieldProps("bankName")} />
                                            <ErrorMessage name="bankName" component="span" className="pt-1 text-red-500 text-sm" />
                                        </div>

                                        <div>
                                            <label htmlFor="swiftCode" className="block text-sm">{t("payroll.swiftCode")}<span className='text-red-600'>*</span></label>
                                            <Input id="swiftCode" type="text" placeholder={t("payroll.enter_swiftCode")} {...getFieldProps("swiftCode")} />
                                            <ErrorMessage name="swiftCode" component="span" className="pt-1 text-red-500 text-sm" />
                                        </div>

                                        {/* File Upload */}
                                        {/* <div className="mt-4">
                                            <label className="block text-sm">Upload Documents</label>
                                            <input
                                                type="file"
                                                accept="image/*,.pdf"
                                                multiple
                                                onChange={handleFileChange}
                                            // className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                                            />
                                            {formik.values.attachments && formik.values.attachments.length > 0 && (
                                                <div className="flex flex-wrap mt-4 gap-3">
                                                    {formik.values.attachments.map((file: any, idx: number) => (
                                                        <div key={`${file.name}-${idx}`} className="relative group">
                                                            <div className="w-24 h-24 border rounded-lg overflow-hidden bg-gray-50 flex items-center justify-center">
                                                                {file.type === 'pdf' || file.path?.endsWith('.pdf') ? (
                                                                    <div className="text-center p-2">
                                                                        <div className="text-red-500 text-xs font-semibold">PDF</div>
                                                                        <div className="text-xs text-gray-600 truncate w-full" title={file.name}>
                                                                            {file.name}
                                                                        </div>
                                                                    </div>
                                                                ) : (
                                                                    <Image
                                                                        src={file.path || file.url}
                                                                        alt={`preview-${idx}`}
                                                                        className="object-cover"
                                                                        fill
                                                                        sizes="96px"
                                                                        onError={(e) => {
                                                                            console.error('Image load error:', e);
                                                                            // You could set a fallback image here
                                                                        }}
                                                                    />
                                                                )}
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleRemoveImage(idx)}
                                                                className="absolute -top-2 -right-2 bg-red-500 hover:bg-red-600 text-white rounded-full p-1 shadow-lg transition-colors"
                                                                title="Remove file"
                                                            >
                                                                <X className="w-3 h-3" />
                                                            </button>
                                                            <div className="absolute bottom-0 left-0 right-0 bg-black bg-opacity-50 text-white text-xs p-1 truncate opacity-0 group-hover:opacity-100 transition-opacity">
                                                                {file.name}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div> */}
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