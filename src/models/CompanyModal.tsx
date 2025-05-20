"use client";
import { Button } from "@/components/ui/button";
import {
    Description,
    Dialog,
    DialogBackdrop,
    DialogPanel,
    DialogTitle,
} from "@headlessui/react";
import { Input } from "@/components/ui/input";
import { InputPassWord } from "@/components/ui/input-password";
import { FC, useEffect, useMemo, useState } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useQuery, useMutation, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Calendar, ChevronRight, Loader, Mail, X } from "lucide-react";
import { InputIcon } from "@/components/ui/input-icon";
import { addCompanyApi, editCompanyApi, getPackageApi } from "@/actions/authAction";
import PhoneInput from "@/components/ui/phone-input";
import { t } from "i18next";
import { useParams, useRouter } from "next/navigation";
import { useTranslation } from "@/i18n/client";

import { companyValidationSchema } from "@/validation/validations";
import DatePickerRange from "@/components/ui/DatePickerRange";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { handleApiError } from "@/lib/validation";


interface CompanyModalProps {
    open: boolean;
    close: () => void;
    editDeviceData?: any;
}


const CompanyModal: FC<CompanyModalProps> = ({
    open,
    close,
    editDeviceData,

}) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const router = useRouter();
    const { lng } = useParams();
    const { t } = useTranslation(lng, "validations");


    const packageQueryKey = useMemo(
        () => ["packageList"],
        []
    );

    const formatDateForInput = (date: Date | null) => {
        if (!date) return "";
        return new Date(date).toISOString().split("T")[0];
    };
    const todayDate = new Date().toISOString().split("T")[0];

    const { data: packageData, isFetching: isLoading, refetch } = useQuery(
        packageQueryKey,
        async () => {
            const res = await getPackageApi();
            return res.data.packages;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            userId: editDeviceData?._id ?? "",
            name: editDeviceData?.name ?? "",
            email: editDeviceData?.email ?? "",
            password: editDeviceData?.password ?? "",
            mobile: editDeviceData?.mobile ?? "",
            package: editDeviceData?.package ?? "",
            packageId: editDeviceData?.packageId ?? "",
            expiryDate: editDeviceData?.expiryDate ? new Date(editDeviceData.expiryDate) : null,
        },
        validateOnBlur: false,
        validate: (values) => {
            try {
                const isEdit = Boolean(values?.userId);
                companyValidationSchema(t, isEdit).parse(values);
                return {};
            } catch (error: any) {
                const formErrors: Record<string, string> = {};
                if (error?.errors) {
                    error.errors.forEach((err: any) => {
                        if (err.path && err.path.length > 0) {
                            formErrors[err.path[0]] = err.message;
                        }
                    });
                }
                return formErrors;
            }
        },
        onSubmit: async (values) => {
            const payload = {
                ...values,
                expiryDate: values.expiryDate
                    ? new Date(values.expiryDate).toISOString()
                    : "",
                userId: editDeviceData?._id ?? undefined,
                packageId: values.packageId,
            };
            setBtnLoading(true);

            if (editDeviceData) {
                await editCompanyApiData(payload);
            } else {
                await addCompanyApiData(payload);
            }
        },

    });

    const { mutateAsync: addCompanyApiData } = useMutation(
        async (data: any) => {
            return await addCompanyApi(data);
        },
        {
            onSuccess: async (data) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    const message = data?.message;
                    toast.success(message);
                    setBtnLoading(false);
                    handleClose();
                    queryClient.invalidateQueries(['companyList']);
                }
                setBtnLoading(false);
            },
            onError: (error: any) => {
                setBtnLoading(false);
            },
        }
    );

    const { mutateAsync: editCompanyApiData } = useMutation(
        async (data: any) => {
            return await editCompanyApi(data);
        },
        {
            onSuccess: async (data) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    const message = data?.message;
                    toast.success(message);
                    setBtnLoading(false);
                    handleClose();
                    queryClient.invalidateQueries(['companyList']);
                }
                setBtnLoading(false);
            },
            onError: (error: any) => {
                setBtnLoading(false);
            },
        }
    );

    const handleClose = () => {
        close();
        resetForm();
        setBtnLoading(false);
    };

    const {
        handleSubmit,
        resetForm,
        getFieldProps,
        setFieldError,
        setFieldValue,
        values,
        setFieldTouched
    } = formik;

    return (
        <Dialog
            open={open}
            as="div"
            // className="relative z-20 focus:outline-none"
            className="!top-10"
            onClose={handleClose}
        >
            <DialogBackdrop className="fixed inset-0 bg-black/60" />
            <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
                {/* <div className="flex min-h-full items-center justify-center p-4"> */}
                <div className="fixed inset-0 flex justify-center items-start mt-10">

                    <DialogPanel className="w-full max-w-md rounded-xl shadow-lg dark:shadow-secondary/30 bg-white dark:bg-[#050505] backdrop-blur-2xl">
                        <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                            <DialogTitle
                                as="h3"
                                className="text-lg font-semibold leading-none tracking-tight"
                            > {editDeviceData ? t("company_module.edit_company") : t("company_module.add_company")}

                                {/* {editResellerData ? EditReseller : AddReseller} */}
                            </DialogTitle>
                            <Description className="text-sm text-muted-foreground">
                                {/* {editResellerData
                                    ? "Update the reseller details below."
                                    : "Fill out the form below to add a new reseller."} */}
                            </Description>
                            <Button
                                onClick={close}
                                variant="outline"
                                className="absolute right-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg"
                            >
                                <X className="h-3 w-3" />
                                <span className="sr-only">Close</span>
                            </Button>
                        </div>
                        <div className="dialog-body">
                            <FormikProvider value={formik}>
                                <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
                                    {editDeviceData && (
                                        <input
                                            type="hidden"

                                            {...getFieldProps("userId")}
                                        />
                                    )}
                                    <label
                                        htmlFor="name"
                                        className="block text-sm font-medium"
                                    >
                                        {t("company_module.name")}
                                    </label>
                                    <div>
                                        <Input
                                            id="name"
                                            type="text"
                                            placeholder="Enter a Name"
                                            {...getFieldProps("name")}
                                        />
                                        <ErrorMessage
                                            name="name"
                                            component="span"
                                            className="pt-1 text-red-600 text-sm"
                                        />
                                    </div>
                                    <label
                                        htmlFor="email"
                                        className="block text-sm font-medium"
                                    >
                                        {t("company_module.email")}
                                    </label>
                                    <div>
                                        <InputIcon
                                            type="email"
                                            prefixIcon={<Mail className="text-primary" />}
                                            placeholder="Enter Email Address"
                                            {...getFieldProps("email")}
                                        />
                                        <ErrorMessage
                                            name="email"
                                            component="span"
                                            className="pt-1 text-red-600 text-sm"
                                        />
                                    </div>
                                    {!editDeviceData && (
                                        <>
                                            <label
                                                htmlFor="password"
                                                className="block text-sm font-medium"
                                            >
                                                {t("company_module.password")}

                                            </label>
                                            <div>
                                                <InputPassWord
                                                    id="password"
                                                    type="password"
                                                    placeholder="Enter Password"
                                                    {...getFieldProps("password")}
                                                />
                                                <ErrorMessage
                                                    name="password"
                                                    component="span"
                                                    className="pt-1 text-red-600 text-sm"
                                                />
                                            </div>
                                        </>
                                    )}
                                    <label
                                        htmlFor="number"
                                        className="block text-sm font-medium"
                                    >
                                        {t("company_module.phone_number")}

                                    </label>
                                    <div>
                                        <PhoneInput
                                            field={{
                                                name: "mobile",
                                                value: formik.values.mobile,
                                                onChange: (value: string) => setFieldValue("mobile", value),
                                                onBlur: () => setFieldTouched("mobile", true),
                                            }}
                                        />
                                        <ErrorMessage
                                            name="mobile"
                                            component="span"
                                            className="pt-1 text-red-600 text-sm"
                                        />
                                    </div>
                                    <label htmlFor="package" className="block text-sm font-medium">
                                        {t("company_module.select_package")}
                                    </label>

                                    <div className="flex items-center gap-2">
                                        <Select
                                            value={values.packageId}
                                            onValueChange={(value) => {
                                                console.log({ value });

                                                setFieldValue("packageId", value);
                                            }}
                                        >
                                            <SelectTrigger className="input-class text-muted min-w-[130px]">
                                                <SelectValue placeholder="Select Package Type" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    <SelectLabel>Select Package</SelectLabel>
                                                    {isLoading && <SelectItem value="loading">Loading...</SelectItem>}

                                                    {packageData?.map((pkg: any) => (
                                                        <SelectItem key={pkg._id} value={pkg._id}>
                                                            {`${pkg.title} - ₹${pkg.amount} | Site: ${pkg.siteLimit}| Guards: ${pkg.guardLimit}`}
                                                        </SelectItem>
                                                    ))}
                                                </SelectGroup>

                                            </SelectContent>
                                        </Select>

                                        <ErrorMessage
                                            name="packageId"
                                            component="span"
                                            className="text-red-600 text-sm self-end pt-1"
                                        />
                                    </div>


                                    <div>
                                        <InputIcon
                                            name="expiryDate"
                                            type="date"
                                            value={formatDateForInput(values.expiryDate)} // format Date -> "YYYY-MM-DD"
                                            onChange={(e) => {
                                                const dateValue = e.target.value ? new Date(e.target.value) : null;
                                                setFieldValue("expiryDate", dateValue); // save as Date object
                                            }}
                                            onBlur={() => setFieldTouched("expiryDate", true)}
                                            min={todayDate}
                                            prefixIcon={<Calendar className="text-primary" />}
                                            labelText="Expiry Date"
                                            placeholder="Enter the date"
                                            className="w-full"
                                        />

                                        <ErrorMessage
                                            name="expiryDate"
                                            component="div"
                                            className="text-red-500 text-sm mt-1"
                                        />
                                    </div>



                                    <div className="border-t border-border pt-4">
                                        <Button type="submit" disabled={btnLoading} className="w-full">
                                            {btnLoading ? <Loader /> : "Submit"}
                                        </Button>
                                    </div>
                                </form>
                            </FormikProvider>
                        </div>
                    </DialogPanel>
                </div>
            </div>
        </Dialog>
    );
};


export default CompanyModal;
