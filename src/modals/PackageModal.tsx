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
import { addPackageApi, editPackageApi } from "@/actions/package";
import PhoneInput from "@/components/ui/phone-input";
import { useParams, useRouter } from "next/navigation";
import { useTranslation } from "@/i18n/client";
import { packageValidationSchema } from "@/validation/validations";
import DatePickerRange from "@/components/ui/DatePickerRange";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createZodValidator, handleApiError } from "@/lib/validation";


interface PackageData {
    _id: string;
    title?: string;
    amount: number;
    guardLimit?: number;
    siteLimit?: number;
    interval?: number;
    packageId?: string;
}


interface Props {
    open: boolean;
    close: () => void;
    editDeviceData: PackageData | null;
    t: (key: string) => string
}


const PackageModal: FC<Props> = ({
    open,
    close,
    editDeviceData, t

}) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const router = useRouter();

    const packageSchema = packageValidationSchema(t);
    const [searchText, setSearchText] = useState("")
    const [currentPage, setCurrentPage] = useState(1)
    const [limit, setLimit] = useState(10)
    const [total, setTotal] = useState(0)
    const [statusFilter, setStatusFilter] = useState<string>("all");


    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            title: editDeviceData?.title ?? "",
            amount: editDeviceData?.amount ?? "",
            guardLimit: editDeviceData?.guardLimit ?? "",
            siteLimit: editDeviceData?.siteLimit ?? "",
            interval: editDeviceData?.interval ?? "",
            packageId: editDeviceData?._id ?? "",
        },
        validateOnBlur: false,
        // validate: createZodValidator(companySchema),
        validate: createZodValidator(packageValidationSchema(t)),
        onSubmit: async (values) => {
            const payload = {
                ...values
            };
            setBtnLoading(true);

            if (editDeviceData) {
                await editPackageApiData(payload);
            } else {
                await addPackageApiData(payload);
            }
        },

    });

    const { mutateAsync: addPackageApiData } = useMutation(
        async (data: any) => {
            return await addPackageApi(data);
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
                    queryClient.invalidateQueries(['packageList']);
                }
                setBtnLoading(false);
            },
            onError: (error: any) => {
                setBtnLoading(false);
            },
        }
    );

    const { mutateAsync: editPackageApiData } = useMutation(
        async (data: any) => {
            return await editPackageApi(data);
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
                    queryClient.invalidateQueries(['packageList']);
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

    const preventPlusMinus = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "+" || e.key === "-") {
            e.preventDefault();
        }
    };

    return (
        <Dialog
            open={open}
            as="div"
            className="!top-10"
            onClose={handleClose}
        >
            <DialogBackdrop className="fixed z-20 inset-0 bg-black/60 h-full w-full" />
            <div className="fixed inset-0 z-30 w-screen overflow-y-auto">
                <div className="fixed inset-0 flex justify-center items-start mt-10">
                    <DialogPanel className="w-full max-w-xl max-h-[90vh] rounded-xl shadow-lg dark:shadow-secondary/30 bg-white dark:bg-card backdrop-blur-2xl flex flex-col">
                        <div className="flex justify-between items-center px-6 py-4 border-b border-border">
                            <DialogTitle as="h3" className="text-lg font-semibold tracking-tight">
                                {editDeviceData ? t("company_module.edit_company") : t("company_module.add_company")}
                            </DialogTitle>
                            <Button
                                onClick={close}
                                variant="outline"
                                className="w-5 h-5 p-0 rounded-lg"
                            >
                                <X className="h-3 w-3" />
                            </Button>
                        </div>
                        <div className="px-6 py-4 overflow-y-auto" style={{ maxHeight: "calc(90vh - 80px)" }}>
                            <div className="dialog-body">
                                <FormikProvider value={formik}>
                                    <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
                                        <label
                                            htmlFor="title"
                                            className="block text-sm font-medium"
                                        >
                                            {t("package.title")}
                                        </label>
                                        <div>
                                            <Input
                                                id="title"
                                                type="text"
                                                placeholder="Enter a title"
                                                {...getFieldProps("title")}
                                            />
                                            <ErrorMessage
                                                name="title"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>


                                        <label
                                            htmlFor="amount"
                                            className="block text-sm font-medium"
                                        >
                                            {t("package.amount")}
                                        </label>
                                        <div>
                                            <Input
                                                id="amount"
                                                type="text"
                                                placeholder="Enter a Amount"
                                                {...getFieldProps("amount")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("amount", value);
                                                    }
                                                }}
                                                onKeyDown={preventPlusMinus}
                                            />
                                            <ErrorMessage
                                                name="amount"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>


                                        <label
                                            htmlFor="interval"
                                            className="block text-sm font-medium"
                                        >
                                            {t("package.interval")}
                                        </label>
                                        <div>
                                            <Input
                                                id="interval"
                                                type="text"
                                                placeholder="Enter a Interval"
                                                {...getFieldProps("interval")}
                                            />
                                            <ErrorMessage
                                                name="interval"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>


                                        <label
                                            htmlFor="guardLimit"
                                            className="block text-sm font-medium"
                                        >
                                            {t("package.guardLimit")}
                                        </label>
                                        <div>
                                            <Input
                                                id="guardLimit"
                                                type="text"
                                                placeholder="Enter a Guard Limit"
                                                {...getFieldProps("guardLimit")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("guardLimit", value);
                                                    }
                                                }}
                                                onKeyDown={preventPlusMinus}
                                            />
                                            <ErrorMessage
                                                name="guardLimit"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>


                                        <label
                                            htmlFor="siteLimit"
                                            className="block text-sm font-medium"
                                        >
                                            {t("package.siteLimit")}
                                        </label>
                                        <div>
                                            <Input
                                                id="siteLimit"
                                                type="text"
                                                placeholder="Enter a Site Limit"
                                                {...getFieldProps("siteLimit")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("siteLimit", value);
                                                    }
                                                }}
                                                onKeyDown={preventPlusMinus}
                                            />
                                            <ErrorMessage
                                                name="siteLimit"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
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
                            <div style={{ height: "65px" }} />
                        </div>
                    </DialogPanel>
                </div>
            </div>
        </Dialog>
    );
};


export default PackageModal;
