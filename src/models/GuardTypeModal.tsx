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
import { FC, useEffect, useMemo, useState } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useQuery, useMutation, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { ChevronRight, Loader, Mail, X } from "lucide-react";
import { InputIcon } from "@/components/ui/input-icon";
import { addGuardTypeApi, editGuardTypeApi } from "@/actions/authAction";
import PhoneInput from "@/components/ui/phone-input";
import { t } from "i18next";
import { useParams, useRouter } from "next/navigation";
import { useTranslation } from "@/i18n/client";

import { guardTypeValidationSchema } from "@/validation/validations";
import { handleApiError } from "@/lib/validation";


interface GuardTypeModalProps {
    open: boolean;
    close: () => void;
    editGuardTypeData?: any;
}


const GuardTypeModal: FC<GuardTypeModalProps> = ({
    open,
    close,
    editGuardTypeData,

}) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const router = useRouter();
    const { lng } = useParams();
    const { t } = useTranslation(lng, "validations");


    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            guardTypeId: editGuardTypeData?._id ?? "",
            title: editGuardTypeData?.title ?? "",
        },
        validateOnBlur: false,
        validate: (values) => {
            try {
                const isEdit = Boolean(values?.guardTypeId);
                guardTypeValidationSchema(t, isEdit).parse(values);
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
                guardTypeId: editGuardTypeData?._id ?? undefined
            };
            setBtnLoading(true);

            if (editGuardTypeData) {
                await editGuardTypeApiData(payload);
            } else {
                await addGuardTypeApiData(payload);
            }
        },

    });

    const { mutateAsync: addGuardTypeApiData } = useMutation(
        async (data: any) => {
            return await addGuardTypeApi(data);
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
                    queryClient.invalidateQueries(['guardTypeList']);
                }
                setBtnLoading(false);
            },
            onError: (error: any) => {
                setBtnLoading(false);
            },
        }
    );

    const { mutateAsync: editGuardTypeApiData } = useMutation(
        async (data: any) => {
            return await editGuardTypeApi(data);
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
                    queryClient.invalidateQueries(['guardTypeList']);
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
                            > {editGuardTypeData ? t("guard_type_module.edit_guard_type") : t("guard_type_module.add_guard_type")}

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
                                    {editGuardTypeData && (
                                        <input
                                            type="hidden"

                                            {...getFieldProps("guardTypeId")}
                                        />
                                    )}
                                    <label
                                        htmlFor="title"
                                        className="block text-sm font-medium"
                                    >
                                        {t("guard_type_module.guard_type_name")}
                                    </label>
                                    <div>
                                        <Input
                                            id="title"
                                            type="text"
                                            placeholder="Enter a Guard Type Name"
                                            {...getFieldProps("title")}
                                        />
                                        <ErrorMessage
                                            name="title"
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
                    </DialogPanel>
                </div>
            </div>
        </Dialog>
    );
};


export default GuardTypeModal;
