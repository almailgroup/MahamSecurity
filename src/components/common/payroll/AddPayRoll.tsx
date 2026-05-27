"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader, ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { getGuardList } from "@/actions/authAction";
import { addPayrollApi, payrollAddPayload } from "@/actions/payrollAction";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { payRollValidationSchema } from "@/validation/validations";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { uploadMultipleFiles } from "@/helpers/uploadImageHelper";
import Loading from "../loader";
import { useAppNavigation } from "@/hooks/useAppNavigation";
export interface FileDetail {
    name: string;
    size: number;
    type: "image" | "pdf" | "video";
    path: string;
    thumbnail?: string | null;
    file: File;
    url: string;
}

const AddPayroll = ({ t }: { t: (key: string) => string }) => {
    const { navigateTo } = useAppNavigation();
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const router = useRouter();
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const addPayrollSchema = payRollValidationSchema(t);

    const formik = useFormik<payrollAddPayload>({
        enableReinitialize: true,

        initialValues: {
            guardId: "",
            basicWage: 0,
            grossWage: 0,
            netWage: 0,
            hourlyWage: 0,
            overTimeWage: 1,
            // taxDeductions: 0,
            // taxDeductionsType: 1, // or 2 depending on your default logic
            // pfContribution: 0,
            // pfContributionType: 1, // or 2
            // bonus: 0,
            accountNumber: "",
            accountHolderName: "",
            bankName: "",
            swiftCode: "",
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

                const filesToUpload = (values.attachments ?? []).map((item: any) => item.file); // Use actual File objects
                if (filesToUpload.length > 0) {
                    try {
                        const uploadedFiles = await uploadMultipleFiles(filesToUpload, "document");
                        uploadedFileObjects = uploadedFiles.map((uploaded: any, index: number) => ({
                            name: filesToUpload[index].name,
                            fileSize: filesToUpload[index].size,
                            type: filesToUpload[index].type,
                            path: uploaded.path,
                            thumbnail: null, // or generate if needed
                        }));
                    } catch (uploadError: any) {
                        toast.error(uploadError.message || "Failed to upload files.");
                        setBtnLoading(false);
                        return;
                    }
                }

                // Attach the uploaded file paths to the values object
                const payload = {
                    ...values,
                    attachments: uploadedFileObjects, // or any key your API expects
                };

                // Call the mutation with updated data
                await addPayroll(payload);
            } catch {
                setBtnLoading(false);
            }
        },
    });

    const { mutateAsync: addPayroll } = useMutation(
        async (data: payrollAddPayload) => {
            return await addPayrollApi(data);
        },
        {
            onSuccess: async (data: any) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    toast.success("Payroll added successfully.");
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
            onSuccess: async (res) => { },
            onError: (error: any) => {
                const errorMessage = error || "Something went wrong! Please try again.";
                toast.error(errorMessage);
            },
            onSettled: () => setBtnLoading(false),
        }
    );

    const {
        data: guardData,
        isFetching,
        isLoading,
        refetch,
    } = useQuery(
        ["guardList", currentPage, limit],
        async () => {
            const isPermission = true;
            const response = await getGuardList({
                page: currentPage,
                limit: limit,
                isPermission: isPermission,
            });
            return response?.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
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
    const { handleSubmit, getFieldProps, setFieldError, setFieldValue, values } = formik;

    return (
        <>
            {isFetching ? (
                <Loading />
            ) : (
                <Card className="mb-6">
                    <CardHeader className="flex-row justify-end items-center space-y-0 flex-wrap gap-4">
                        {/* <CardTitle>{t("guard_module.add_guard")}</CardTitle> */}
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
                                    {/* Two fields per row */}
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label htmlFor="guard" className="block text-md">
                                                {t("payroll.select_guard")}
                                                <span className="text-red-600">*</span>
                                            </label>
                                            <Select
                                                value={values.guardId}
                                                onValueChange={(value) => {
                                                    setFieldValue("guardId", value);
                                                }}
                                            >
                                                <SelectTrigger className="input-class text-muted">
                                                    <SelectValue placeholder={t("payroll.select_guard")} />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectGroup>
                                                        <SelectLabel>{t("payroll.select_guard")}</SelectLabel>
                                                        {isLoading && <SelectItem value="loading">{t("common.loading")}</SelectItem>}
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
                                            </Select>

                                            <ErrorMessage name="guardId" component="span" className="text-red-600 text-sm" />
                                        </div>

                                        <div>
                                            <label htmlFor="basicWage" className="block text-md">
                                                {t("payroll.basicwage")}
                                            </label>
                                            <Input
                                                id="basicWage"
                                                type="number"
                                                placeholder={t("payroll.enter_basicwage")}
                                                {...getFieldProps("basicWage")}
                                                onKeyDown={preventPlusMinus}
                                                onInput={limitToTwoDecimalPlaces}
                                            />
                                            <ErrorMessage
                                                name="basicWage"
                                                component="span"
                                                className="pt-1 text-red-500 text-sm"
                                            />
                                        </div>

                                        <div>
                                            <label htmlFor="grossWage" className="block text-md">
                                                {t("payroll.grosswage")}
                                            </label>
                                            <Input
                                                id="grossWage"
                                                type="number"
                                                placeholder={t("payroll.enter_grosswage")}
                                                {...getFieldProps("grossWage")}
                                                onKeyDown={preventPlusMinus}
                                                onInput={limitToTwoDecimalPlaces}
                                            />
                                            <ErrorMessage
                                                name="grossWage"
                                                component="span"
                                                className="pt-1 text-red-500 text-sm"
                                            />
                                        </div>

                                        <div>
                                            <label htmlFor="netWage" className="block text-md">
                                                {t("payroll.netwage")}
                                            </label>
                                            <Input
                                                id="netWage"
                                                type="number"
                                                placeholder={t("payroll.enter_netwage")}
                                                {...getFieldProps("netWage")}
                                                onKeyDown={preventPlusMinus}
                                                onInput={limitToTwoDecimalPlaces}
                                            />
                                            <ErrorMessage name="netWage" component="span" className="pt-1 text-red-500 text-sm" />
                                        </div>

                                        <div>
                                            <label htmlFor="hourlyWage" className="block text-md">
                                                {t("payroll.hourlywage")}
                                            </label>
                                            <Input
                                                id="hourlyWage"
                                                type="number"
                                                placeholder={t("payroll.enter_hourlywage")}
                                                {...getFieldProps("hourlyWage")}
                                                onKeyDown={preventPlusMinus}
                                                onInput={limitToTwoDecimalPlaces}
                                            />
                                            <ErrorMessage
                                                name="hourlyWage"
                                                component="span"
                                                className="pt-1 text-red-500 text-sm"
                                            />
                                        </div>

                                        <div>
                                            <label htmlFor="overTimeWage" className="block text-sm">
                                                {t("payroll.overTimewage")} (HourlyWage Multiplier for overtime, e.g., 1.5 means
                                                150%)
                                            </label>
                                            <Input
                                                id="overTimeWage"
                                                type="number"
                                                placeholder={t("payroll.enter_overTimewage")}
                                                {...getFieldProps("overTimeWage")}
                                                onKeyDown={preventPlusMinus}
                                                onInput={limitToTwoDecimalPlaces}
                                            />
                                            <ErrorMessage
                                                name="overTimeWage"
                                                component="span"
                                                className="pt-1 text-red-500 text-sm"
                                            />
                                        </div>

                                        {/* <div>
                                    <label htmlFor="taxDeductions" className="block text-sm">{t("payroll.taxDeductions")}</label>
                                    <Input id="taxDeductions" type="number" placeholder={t("payroll.enter_taxDeductions")} {...getFieldProps("taxDeductions")} />
                                    <ErrorMessage name="taxDeductions" component="span" className="pt-1 text-red-500 text-sm" />

                                </div>


                                <div>
                                    <label htmlFor="pfContribution" className="block text-sm">{t("payroll.pfContribution")}</label>
                                    <Input id="pfContribution" type="number" placeholder={t("payroll.enter_pfContribution")} {...getFieldProps("pfContribution")} />
                                    <ErrorMessage name="pfContribution" component="span" className="pt-1 text-red-500 text-sm" />
                                </div>

                                <div>
                                    <label htmlFor="bonus" className="block text-sm">{t("payroll.bonus")}</label>
                                    <Input id="bonus" type="number" placeholder={t("payroll.enter_bonus")} {...getFieldProps("bonus")} />
                                    <ErrorMessage name="bonus" component="span" className="pt-1 text-red-500 text-sm" />
                                </div> */}

                                        <div>
                                            <label htmlFor="accountNumber" className="block text-sm">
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
                                            <label htmlFor="accountHolderName" className="block text-sm">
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
                                            <label htmlFor="bankName" className="block text-sm">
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
                                            <label htmlFor="swiftCode" className="block text-sm">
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

                                        {/* File Upload */}
                                        {/* <div className="mt-4">
                                            <label className="block text-sm">Upload Images</label>
                                            <input type="file" accept="image/*" multiple onChange={handleFileChange} />

                                            <div className="flex flex-wrap mt-2 gap-2">
                                                {(formik.values.attachments ?? []).map((file: any, idx: any) => (
                                                    <div key={idx} className="relative w-24 h-24 border border-input rounded overflow-hidden">
                                                        <Image
                                                            src={file.path}
                                                            alt={`preview-${idx}`}
                                                            className="object-cover"
                                                            fill
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRemoveImage(idx)}
                                                            className="absolute top-1 right-1 bg-white rounded-full p-1 shadow"
                                                        >
                                                            <X className="w-4 h-4 text-red-600" />
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        </div> */}
                                    </div>

                                    {/* Submit Button */}
                                    <div className="p-0 xl:p-0 flex items-center justify-end">
                                        <Button type="submit" disabled={btnLoading} className="min-w-28">
                                            {btnLoading ? <Loader /> : t("common.submit")}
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

export default AddPayroll;
