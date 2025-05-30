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
import { useParams, useRouter } from "next/navigation";
import { useTranslation } from "@/i18n/client";
import { companyValidationSchema } from "@/validation/validations";
import DatePickerRange from "@/components/ui/DatePickerRange";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createZodValidator, handleApiError } from "@/lib/validation";


interface CompanyData {
    _id: string;
    name?: string;
    email: string;
    password?: string;
    mobile?: string;
    package?: string;
    packageId?: {
        _id: string;
        name?: string; // Optional: if you are also using package name
    };
    expiryDate?: string;
}


interface Props {
    open: boolean;
    close: () => void;
    editDeviceData: CompanyData | null;
    t: (key: string) => string
}


const CompanyModal: FC<Props> = ({
    open,
    close,
    editDeviceData, t

}) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const router = useRouter();

    const companySchema = companyValidationSchema(t);
    const [searchText, setSearchText] = useState("")
    const [currentPage, setCurrentPage] = useState(1)
    const [limit, setLimit] = useState(10)
    const [total, setTotal] = useState(0)
    const [statusFilter, setStatusFilter] = useState<string>("all");


    const formatDateForInput = (date: Date | null) => {
        if (!date) return "";
        return new Date(date).toISOString().split("T")[0];
    };
    const todayDate = new Date().toISOString().split("T")[0];

    const { data: packageData, isFetching: isLoading, refetch } = useQuery(
        useMemo(() => ["packageList", currentPage, limit, searchText], [currentPage, limit, searchText]),
        async () => {
            const response = await getPackageApi();
            if (response?.status == 2) {
                handleApiError(response)
            }
            return response.data.packages;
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
            // packageId: editDeviceData?.packageId ?? "",
            packageId: editDeviceData?.packageId?._id ?? "",

            expiryDate: editDeviceData?.expiryDate ? new Date(editDeviceData.expiryDate) : null,
        },
        validateOnBlur: false,
        // validate: createZodValidator(companySchema),
        validate: createZodValidator(companyValidationSchema(t, !!editDeviceData?._id)),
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
            <DialogBackdrop className="fixed z-20 inset-0 bg-black/60 h-full w-full" />
            <div className="fixed inset-0 z-30 w-screen overflow-y-auto">
                {/* <div className="flex min-h-full items-center justify-center p-4"> */}
                <div className="fixed inset-0 flex justify-center items-start mt-10">

                    <DialogPanel className="w-full max-w-md rounded-xl shadow-lg dark:shadow-secondary/30 bg-white dark:bg-card backdrop-blur-2xl">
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

                                    <div className="flex flex-col gap-1 min-w-[130px]">
                                        <Select
                                            value={values.packageId}
                                            onValueChange={(value) => {
                                                setFieldValue("packageId", value);
                                            }}
                                        >
                                            <SelectTrigger className="input-class text-muted">
                                                <SelectValue placeholder="Select Package Type" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {packageData && packageData.length > 0 ? (
                                                    <SelectGroup>
                                                        <SelectLabel>Select Package</SelectLabel>
                                                        {isLoading && <SelectItem value="loading">Loading...</SelectItem>}
                                                        {packageData?.map((pkg: any) => (
                                                            <SelectItem key={pkg._id} value={pkg._id}>
                                                                {`${pkg.title} - $${pkg.amount} | Site: ${pkg.siteLimit} | Guards: ${pkg.guardLimit}`}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectGroup>
                                                ) : (
                                                    <div className="px-3 py-2 text-sm text-muted-foreground">
                                                        {t("general_module.no_guards_found")}
                                                    </div>
                                                )}
                                            </SelectContent>
                                        </Select>

                                        <ErrorMessage
                                            name="packageId"
                                            component="span"
                                            className="text-red-600 text-sm"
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
