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
import { addGuardTypeApi, AddGuardTypePayload, editGuardTypeApi, EditGuardTypePayload } from "@/actions/authAction";
import PhoneInput from "@/components/ui/phone-input";
import { t } from "i18next";
import { useParams, useRouter } from "next/navigation";
import { useTranslation } from "@/i18n/client";

import { guardTypeValidationSchema } from "@/validation/validations";
import { createZodValidator, handleApiError } from "@/lib/validation";


interface AddGuardTypeData  {
    _id: string;
    title?: string;
    guardTypeId?:string
}

interface Props {
    open: boolean;
    close: () => void;
    editGuardTypeData: AddGuardTypeData  | null;
    t: (key: string) => string
}

const GuardTypeModal: FC<Props> = ({
    open,
    close,
    editGuardTypeData, t

}) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const router = useRouter();
    const guardTypeSchema = guardTypeValidationSchema(t);

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            _id: editGuardTypeData?.guardTypeId ?? "",
            title: editGuardTypeData?.title ?? "",
        },
        validateOnBlur: false,
        validate: createZodValidator(guardTypeSchema),
        onSubmit: async (values) => {
            setBtnLoading(true);

            if (editGuardTypeData) {
                
                await editGuardTypeApiData(values);
            } else {
                await addGuardTypeApiData(values);
            }
        },

    });

    const { mutateAsync: addGuardTypeApiData } = useMutation(
        async (data: AddGuardTypePayload) => {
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
        async (data: EditGuardTypePayload) => {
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
        errors,
        setFieldTouched
    } = formik;
    

    return (
        <Dialog
            open={open}
            as="div"
            className="relative z-20 focus:outline-none !top-10"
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
                                className="text-lg font-semibold leading-none tracking-tight rtl:text-right"
                            > {editGuardTypeData ? t("guard_type_module.edit_guard_type") : t("guard_type_module.add_guard_type")}
                            </DialogTitle>
                            <Description className="text-sm text-muted-foreground">
                                {/* {editResellerData
                                    ? "Update the reseller details below."
                                    : "Fill out the form below to add a new reseller."} */}
                            </Description>
                            <Button
                                onClick={close}
                                variant="outline"
                                className="absolute end-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg"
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

                                            {...getFieldProps("_id")}
                                        />
                                    )}
                                    <label
                                        htmlFor="title"
                                        className="block text-sm font-medium"
                                    >
                                        {t("guard_type_module.guard_type")}
                                        <span className='text-red-600'>*</span>
                                    </label>
                                    <div>
                                        <Input
                                            id="title"
                                            type="text"
                                            placeholder={t("guard_type_module.enter_guard_type")}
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
                                            {btnLoading ? <Loader /> : editGuardTypeData ? t("common.update") : t("common.submit")}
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
