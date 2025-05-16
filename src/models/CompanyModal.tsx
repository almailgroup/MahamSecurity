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
import { FC, useEffect, useState } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useQuery, useMutation, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { ChevronRight, Loader, Mail, X } from "lucide-react";
import { InputIcon } from "@/components/ui/input-icon";
import { addCompanyApi, editCompanyApi, getPackageApi } from "@/actions/authAction";
import PhoneInput from "@/components/ui/phone-input";
import { t } from "i18next";

import { companyValidationSchema } from "@/validation/validations";
import DatePickerRange from "@/components/ui/DatePickerRange";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";


interface AppointmentSettingModalProps {
    open: boolean;
    close: () => void;
    editDeviceData?: any;
}


const CompanyModal: FC<AppointmentSettingModalProps> = ({
    open,
    close,
    editDeviceData,

}) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);

    const {
        data: packages,
        isLoading: packagesLoading,
        error: packagesError,
    } = useQuery(["packages"], getPackageApi);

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
        // validate: async (values) => {
        //     try {
        //         // companyValidationSchema.parse(values);
        //         const isEdit = Boolean(values?.userId);
        //         companyValidationSchema(t, isEdit).parse(values);
        //         return {};
        //     } catch (error: any) {
        //         return error.errors.reduce((acc: any, curr: any) => {
        //             acc[curr.path[0]] = curr.message;
        //             return acc;
        //         }, {});
        //     }
        // },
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
            console.log(values, "values");

            setBtnLoading(true);
            if (editDeviceData) {
                console.log("edit", editDeviceData);

                const payload = {
                    ...values,
                    userId: editDeviceData._id,
                    packageId: values.packageId, // align package with packageId
                };


                console.log("payload", payload);
                await editCompanyApiData(payload);
            } else {
                console.log("add", values);
                await addCompanyApiData(values);
            }

        },
    });

    const { mutateAsync: addCompanyApiData } = useMutation(
        async (data: any) => {
            return await addCompanyApi(data);
        },
        {
            onSuccess: () => {
                toast.success("Company added successfully.");
                handleClose();
                queryClient.invalidateQueries(["companyList"]);
            },
            onError: (error: any) => {
                setBtnLoading(false);
                const errorData = error?.data.error;
                const errorMessage = error?.data?.message;
                if (errorData) {
                    Object.keys(errorData).forEach((key) => {
                        setFieldError(key, errorData[key]);
                    });
                } else if (errorMessage) {
                    toast.error(errorMessage);
                } else {
                    toast.error("Something went wrong! Please try again");
                }
            },
        }
    );

    const { mutateAsync: editCompanyApiData } = useMutation(
        async (data: any) => {
            return await editCompanyApi(data);
        },
        {
            onSuccess: () => {
                toast.success("Company updated successfully.");
                handleClose();
                queryClient.invalidateQueries(["companyList"]);
            },
            onError: (error: any) => {
                setBtnLoading(false);
                const errorData = error?.data.error;
                const errorMessage = error?.data?.message;
                if (errorData) {
                    Object.keys(errorData).forEach((key) => {
                        setFieldError(key, errorData[key]);
                    });
                } else if (errorMessage) {
                    toast.error(errorMessage);
                } else {
                    toast.error("Something went wrong! Please try again");
                }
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
                                                    {packagesLoading && <SelectItem value="loading">Loading...</SelectItem>}
                                                    {packagesError && <SelectItem value="error">Error loading</SelectItem>}

                                                    {packages?.map((pkg: any) => (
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
                                        <label className="block text-sm font-medium text-gray-700 dark:text-white mb-1">
                                            {t("company_module.expiry_date")}
                                        </label>
                                        <DatePickerRange
                                            startDate={values.expiryDate}

                                            endDate={null}
                                            setStartDate={(date) => setFieldValue("expiryDate", date)}
                                            setEndDate={() => { }}
                                            className="w-full"
                                            isRange={false}
                                            onlyFuture
                                        />
                                        <ErrorMessage name="expiryDate" component="div" className="text-red-500 text-sm mt-1" />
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
