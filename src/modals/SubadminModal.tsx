"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FC, useState, useMemo, useEffect, useRef } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader, X, Search } from "lucide-react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { sitesList } from "@/actions/siteAction";
import 'react-time-picker/dist/TimePicker.css';
import { Textarea } from "@/components/ui/textarea";
import TimeInput from "@/components/ui/TimeInput";
import { shiftingAddValidationSchema, shiftingEditValidationSchema } from "@/validation/validations";
import { addSubadmin, editSubadmin } from "@/actions/subadminAction";
interface Site {
    _id: string;
    name: string;
}
interface ShiftingData {
    _id: string;
    site?: Site;
    siteId?: string;
    shiftName: string;
    startTime: string;
    endTime: string;
    description?: string;
}

interface Props {
    open: boolean;
    close: () => void;
    editData: ShiftingData | null;
    t: (key: string) => string
}

const SubadminModal: FC<Props> = ({
    open,
    close,
    editData, t
}) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const [searchText, setSearchText] = useState("")
    const [currentPage, setCurrentPage] = useState(1)
    const [limit, setLimit] = useState(10)
    const schemaAdd = shiftingAddValidationSchema(t);
    const schemaEdit = shiftingEditValidationSchema(t);
    const schema = editData ? schemaEdit : schemaAdd;

    const { data: siteData, refetch: listSiteIsFetching, isFetching } = useQuery(
        useMemo(() => ["siteList"], []),
        async () => {
            const response = await sitesList({})
            if (response?.status == 2) {
                handleApiError(response)
            }
            return response?.data
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        },
    )

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            shiftingId: editData?._id ?? "",
            siteId: editData?.site?._id ?? "",
            shiftName: editData?.shiftName ?? "",
            startTime: editData?.startTime ?? "",
            endTime: editData?.endTime ?? "",
            description: editData?.description ?? "",
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            if (editData) {
                await editSubadmingApi(values)
                setBtnLoading(false)
            } else {
                await addSubadminApi(values);
            }
        },
    });

    const { mutateAsync: addSubadminApi } = useMutation(
        async (data: any) => {
            return await addSubadmin(data);
        },
        {
            onSuccess: (data) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    const message = data?.message;
                    toast.success(message);
                    handleClose();
                    queryClient.invalidateQueries(['subadmin-list']);
                }
                setBtnLoading(false);
            },
            onError: (error) => {
                setBtnLoading(false);
            },
        }
    );

    const { mutateAsync: editSubadmingApi } = useMutation(
        async (data: any) => {
            return await editSubadmin(data);
        },
        {
            onSuccess: (data) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    const message = data?.message;
                    toast.success(message);
                    handleClose();
                    queryClient.invalidateQueries(['subadmin-list']);
                }
                setBtnLoading(false);
            },
            onError: (error) => {
                setBtnLoading(false);
            },
        }
    );

    const handleClose = () => {
        close();
        resetForm();
        setBtnLoading(false);
        // Reset state when closing
        setCurrentPage(1);
    };

    const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values } = formik;

    return (
        <>
            <Dialog open={open} as="div" className="relative z-20 focus:outline-none" onClose={handleClose}>
                <DialogBackdrop className="fixed inset-0 bg-black/60" />
                <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
                    <div className="fixed inset-0 flex justify-center items-start mt-10">
                        <DialogPanel
                            transition
                            className="w-full max-w-md rounded-xl shadow-lg dark:shadow-secondary/30 bg-white dark:bg-[#050505] backdrop-blur-2xl duration-300 ease-out data-[closed]:transform-[scale(95%)] data-[closed]:opacity-0"
                        >
                            <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                                <DialogTitle as="h3" className="text-lg font-semibold leading-none tracking-tight">
                                    {editData ? t("subadmin.edit_subadmin") : t("subadmin.add_subadmin")}
                                </DialogTitle>

                                <Button onClick={close} variant={"outline"} className="absolute right-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg">
                                    <X className="h-3 w-3" />
                                </Button>
                            </div>
                            <div className="dialog-body">
                                <FormikProvider value={formik}>
                                    <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
                                        <div>
                                            <label htmlFor="name" className="block text-sm font-medium mb-1">
                                                {t("shifting.site")}
                                            </label>
                                            <Select
                                                value={getFieldProps("siteId").value}
                                                onValueChange={(value) => setFieldValue("siteId", value)}
                                            >
                                                <SelectTrigger className="input-class h-10 text-sm">
                                                    <SelectValue placeholder={t("shifting.select_site")} />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {siteData && siteData.length > 0 ? (
                                                        siteData.map((site: any) => (
                                                            <SelectItem key={site._id} value={site._id} className="text-sm">
                                                                {site.name}
                                                            </SelectItem>
                                                        ))
                                                    ) : (
                                                        <div className="px-3 py-2 text-sm text-muted-foreground">
                                                            {t("general_module.no_sites_found")}
                                                        </div>
                                                    )}
                                                </SelectContent>
                                            </Select>

                                            <ErrorMessage
                                                name="siteId"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>

                                        <div>
                                            <Input
                                                id="name"
                                                type="text"
                                                placeholder={t("shifting.enter_shift_name")}
                                                labelText={t("shifting.shift_name")}
                                                {...getFieldProps("shiftName")}
                                            />
                                            <ErrorMessage
                                                name="shiftName"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>

                                        <div>
                                            <TimeInput
                                                label={t("shifting.start_time")}
                                                value={values.startTime}
                                                onChange={(value) => setFieldValue('startTime', value)}
                                                placeholder={t("shifting.select_start_time")}
                                            />
                                            <ErrorMessage
                                                name="startTime"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>

                                        <div>
                                            <TimeInput
                                                label={t("shifting.end_time")}
                                                value={values.endTime}
                                                onChange={(value) => setFieldValue('endTime', value)}
                                                placeholder={t("shifting.select_end_time")}
                                            />
                                            <ErrorMessage
                                                name="endTime"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>

                                        <label htmlFor="description" className="block text-sm font-medium">
                                            {t("shifting.description")}
                                        </label>
                                        <div>
                                            <Textarea
                                                id="description"
                                                placeholder={t("shifting.enter_description")}
                                                rows={4}
                                                {...getFieldProps("description")}
                                                className="w-full p-2 border border-border rounded-md"
                                            />
                                            <ErrorMessage
                                                name="description"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>

                                        <div className="border-t border-border pt-4">
                                            <Button type="submit" disabled={btnLoading} className="w-full">
                                                {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("site.submit")}
                                            </Button>
                                        </div>
                                    </form>
                                </FormikProvider>
                            </div>
                        </DialogPanel>
                    </div>
                </div >
            </Dialog >
        </>
    );
};
export default SubadminModal;