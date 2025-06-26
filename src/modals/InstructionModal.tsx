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
import { addInstructionApi, editInstructionApi } from "@/actions/instruction";

import { instructionAddValidationSchema, instructionEditValidationSchema } from "@/validation/validations";
import { AnyAaaaRecord } from "node:dns";
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';



interface Site {
    _id: string;
    name: string;
}
interface InstructionData {
    _id: string;
    site?: Site;
    title: string;
    description?: string;
}

interface Props {
    open: boolean;
    close: () => void;
    editData: InstructionData | null;
    t: (key: string) => string;
    viewMode?:boolean;
}

const InstructionModal: FC<Props> = ({
    open,
    close,
    editData, t,viewMode
}) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const [searchText, setSearchText] = useState("")
    const [currentPage, setCurrentPage] = useState(1)
    const [limit, setLimit] = useState(10)
    const [hasMoreData, setHasMoreData] = useState(true);
    const [listSiteData, setListSiteData] = useState<any>([]);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const listInnerRef = useRef<HTMLDivElement>(null);
    const schemaAdd = instructionAddValidationSchema(t);
    const schemaEdit = instructionEditValidationSchema(t);
    const schema = editData ? schemaEdit : schemaAdd;

    const { data: siteData, refetch: listPatientIsFetching, isFetching } = useQuery(
        useMemo(() => ["siteList"], []),
        async () => {
            // setIsLoadingMore(currentPage > 1);
            const response = await sitesList({
                // search: searchText,
                // page: currentPage,
                // limit: limit,
                isActive: "1"
            })
            if (response?.status == 2) {
                handleApiError(response)
            }
            return response.data
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
            // onSuccess: (data) => {
            //     setListSiteData((prevData: any) => {
            //         if (currentPage === 1) {
            //             return data;
            //         } else {
            //             return [...prevData, ...data];
            //         }
            //     });
            //     setHasMoreData(data?.length >= limit);
            //     setIsLoadingMore(false);
            // },
            // onError: (error) => {
            //     setIsLoadingMore(false);
            // },
        }
    );

    // const handleSearch = () => {
    //     setCurrentPage(1);
    //     setListSiteData([]);
    //     setHasMoreData(true);
    //     listPatientIsFetching();
    // };

    // const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    //     const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    //     const isAtBottom = Math.abs(scrollHeight - clientHeight - scrollTop) < 5;

    //     if (isAtBottom && hasMoreData && !isFetching && !isLoadingMore && listSiteData.length > 0) {
    //         setCurrentPage(prevPage => prevPage + 1);
    //     }
    // };

    // Reset data when modal opens
    // useEffect(() => {
    //     if (open && !editData) {
    //         setCurrentPage(1);
    //         setListSiteData([]);
    //         setSearchText("");
    //         setHasMoreData(true);
    //     }
    // }, [open, editData]);

    const { mutateAsync: addInstruction } = useMutation(
        async (data: any) => {
            return await addInstructionApi(data);
        },
        {
            onSuccess: (data: any) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    const message = data?.message;
                    toast.success(message);
                    handleClose();
                    queryClient.invalidateQueries(['instruction-list']);
                }
                setBtnLoading(false);
            },
            onError: (error) => {
                setBtnLoading(false);
            },
        }
    );

    const { mutateAsync: editInstructionData } = useMutation(
        async (data: any) => {
            const { instructionId, ...rest } = data;
            const payload = {
                _id: instructionId,
                ...rest,
            };
            console.log("updated payload", payload);
            return await editInstructionApi(payload);
        },
        {
            onSuccess: (data: any) => {
                console.log("success", data);

                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    const message = data?.message;
                    toast.success(message);
                    handleClose();
                    queryClient.invalidateQueries(['instruction-list']);
                }
                setBtnLoading(false);
            },
            onError: (error) => {
                console.log("error", error);

                setBtnLoading(false);
            },
        }
    );

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            instructionId: editData?._id ?? "",
            site: editData?.site?._id ?? "",
            title: editData?.title ?? "",
            description: editData?.description ?? "",
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            if (editData) {
                await editInstructionData(values)
                setBtnLoading(false)
            } else {
                await addInstruction(values);
            }
        },
    });

    const handleClose = () => {
        close();
        resetForm();
        setBtnLoading(false);
        // Reset state when closing
        setCurrentPage(1);
        setListSiteData([]);
        setSearchText("");
        setHasMoreData(true);
    };

    const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values, errors } = formik;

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
                                    {viewMode
                                        ? t("instruction.view_instruction")
                                        : editData ? t("instruction.edit_instruction") : t("instruction.add_instruction")}
                                </DialogTitle>

                                <Button onClick={close} variant={"outline"} className="absolute right-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg">
                                    <X className="h-3 w-3" />
                                </Button>
                            </div>
                            <div className="dialog-body">
                                {viewMode ? (
                                    <div className="space-y-4 px-6 py-4">
                                        <div>
                                            <label className="block text-sm font-medium mb-1">{t("instruction.site")}</label>
                                            <div className="border rounded p-2 bg-gray-50 dark:bg-[#222]">
                                                {editData?.site?.name || "-"}
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium mb-1">{t("instruction.title")}</label>
                                            <div className="border rounded p-2 bg-gray-50 dark:bg-[#222]">
                                                {editData?.title || "-"}
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium mb-1">{t("instruction.description")}</label>
                                            <div className="border rounded p-2 min-h-[200px] bg-gray-50 dark:bg-[#222]" dangerouslySetInnerHTML={{ __html: editData?.description || "-" }} />
                                        </div>
                                    </div>
                                ) : (
                                    <FormikProvider value={formik}>
                                        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
                                            <div>
                                                <label htmlFor="siteId" className="block text-sm font-medium mb-1">
                                                    {t("instruction.site")}
                                                </label>

                                                <Select
                                                    value={getFieldProps("site").value}
                                                    onValueChange={(value) => setFieldValue("site", value)}
                                                    disabled={!!editData || viewMode}
                                                >
                                                    <SelectTrigger className="input-class h-10 text-md">
                                                        <SelectValue placeholder={t("instruction.select_site")} />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {siteData && siteData.length > 0 ? (
                                                            siteData?.map((site: any) => (
                                                                <SelectItem key={site._id} value={site._id} className="text-md">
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
                                                <ErrorMessage name="site" component="p" className="text-red-600 text-sm mt-1" />
                                            </div>

                                            <div>
                                                <Input
                                                    id="name"
                                                    type="text"
                                                    placeholder={t("instruction.enter_title")}
                                                    labelText={t("instruction.title")}
                                                    {...getFieldProps("title")}
                                                    disabled={viewMode}
                                                />
                                                <ErrorMessage
                                                    name="title"
                                                    component="span"
                                                    className="pt-1 text-red-600 text-sm"
                                                />
                                            </div>


                                            <label htmlFor="description" className="block text-sm font-medium">
                                                {t("instruction.instruction")}
                                            </label>
                                            <div>
                                                {viewMode ? (
                                                    <div className="border rounded p-2 min-h-[200px] bg-gray-50 dark:bg-[#222]" dangerouslySetInnerHTML={{ __html: values.description || "-" }} />
                                                ) : (
                                                    <ReactQuill
                                                        id="description"
                                                        theme="snow"
                                                        value={values.description}
                                                        onChange={(value) => setFieldValue('description', value)}
                                                        placeholder={t("instruction.enter_instruction")}
                                                        className="[&_.ql-editor]:h-[200px]"
                                                    />
                                                )}
                                                <ErrorMessage
                                                    name="description"
                                                    component="span"
                                                    className="pt-10 text-red-600 text-sm"
                                                />
                                            </div>

                                            {!viewMode && (
                                                <div className="border-border pt-9">
                                                    <Button type="submit" disabled={btnLoading} className="w-full">
                                                        {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : editData ? t("common.update") : t("common.submit")}
                                                    </Button>
                                                </div>
                                            )}
                                        </form>
                                    </FormikProvider>
                                )}
                            </div>
                        </DialogPanel>
                    </div>
                </div >
            </Dialog >
        </>
    );
};
export default InstructionModal;