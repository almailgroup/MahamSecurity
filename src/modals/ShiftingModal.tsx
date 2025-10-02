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
import { addShifting, editShifting } from "@/actions/shiftingAction";
import { shiftingAddValidationSchema, shiftingEditValidationSchema } from "@/validation/validations";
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
    lng: string
}

const ShiftingModal: FC<Props> = ({
    open,
    close,
    editData, t, lng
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
    const schemaAdd = shiftingAddValidationSchema(t);
    const schemaEdit = shiftingEditValidationSchema(t);
    const schema = editData ? schemaEdit : schemaAdd;

    const { data: siteData, refetch: listSiteIsFetching, isFetching } = useQuery(
        useMemo(() => ["siteList"], []),
        async () => {
            const isPermission = true
            const response = await sitesList({ isActive: "1", isPermission: isPermission })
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

    // const { refetch: listSiteIsFetching, isFetching } = useQuery(
    //     useMemo(() => ["siteList", currentPage, limit], [currentPage, limit]),
    //     async () => {
    //         setIsLoadingMore(currentPage > 1);
    //         const response = await sitesList({
    //             search: searchText,
    //             page: currentPage,
    //             limit: limit,
    //         })
    //         if (response?.status == 2) {
    //             handleApiError(response)
    //         }
    //         return response.data
    //     },
    //     {
    //         enabled: true,
    //         refetchOnWindowFocus: false,
    //         onSuccess: (data) => {
    //             setListSiteData((prevData: any) => {
    //                 if (currentPage === 1) {
    //                     return data;
    //                 } else {
    //                     return [...prevData, ...data];
    //                 }
    //             });
    //             setHasMoreData(data?.length >= limit);
    //             setIsLoadingMore(false);
    //         },
    //         onError: (error) => {
    //             setIsLoadingMore(false);
    //         },
    //     }
    // );

    // const handleSearch = () => {
    //     setCurrentPage(1);
    //     setListSiteData([]);
    //     setHasMoreData(true);
    //     listSiteIsFetching();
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

    const { mutateAsync: addShiftingApi } = useMutation(
        async (data: any) => {
            return await addShifting(data);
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
                    queryClient.invalidateQueries(['shift-list']);
                }
                setBtnLoading(false);
            },
            onError: (error) => {
                setBtnLoading(false);
            },
        }
    );

    const { mutateAsync: editShiftingApi } = useMutation(
        async (data: any) => {
            return await editShifting(data);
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
                    queryClient.invalidateQueries(['shift-list']);
                }
                setBtnLoading(false);
            },
            onError: (error) => {
                setBtnLoading(false);
            },
        }
    );


    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            shiftingId: editData?._id ?? "",
            siteId: editData?.site?._id ?? "",
            shiftName: editData?.shiftName ?? "",
            startTime: editData?.startTime ?? "",
            endTime: editData?.endTime ?? "",
            // description: editData?.description ?? "",
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            if (editData) {
                await editShiftingApi(values)
                setBtnLoading(false)
            } else {
                await addShiftingApi(values);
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
                            <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative rtl:text-right">
                                <DialogTitle as="h3" className="text-lg font-semibold leading-none tracking-tight">
                                    {editData ? t("shifting.edit_shift") : t("shifting.add_shift")}
                                </DialogTitle>

                                <Button onClick={close} variant={"outline"} className="absolute end-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg">
                                    <X className="h-3 w-3" />
                                </Button>
                            </div>
                            <div className="dialog-body">
                                <FormikProvider value={formik}>
                                    <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
                                        <div>
                                            <label htmlFor="name" className="block text-sm font-medium mb-1">
                                                {t("shifting.site")}<span className='text-red-600'>*</span>
                                            </label>

                                            {!editData ? (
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
                                                // <Select
                                                //     value={getFieldProps("siteId").value}
                                                //     onValueChange={(value) => setFieldValue("siteId", value)}
                                                //     onOpenChange={(open) => {
                                                //         if (open) {
                                                //             setSearchText(""); // Clear the search text when dropdown opens
                                                //         }
                                                //     }}
                                                // >
                                                //     <SelectTrigger className="input-class h-10 text-sm">
                                                //         <SelectValue placeholder={t("shifting.select_site")} />
                                                //     </SelectTrigger>
                                                //     <SelectContent>
                                                //         <div
                                                //             ref={listInnerRef}
                                                //             onScroll={onScroll}
                                                //             className="relative max-h-60 overflow-y-auto pt-10"
                                                //         >
                                                //             <SelectGroup>
                                                //                 <SelectLabel>{t("shifting.select_site")}</SelectLabel>
                                                //                 <div className='flex absolute top-0 w-full'>
                                                //                     <Input
                                                //                         placeholder={t("shifting.search_site")}
                                                //                         value={searchText}
                                                //                         onKeyDown={(ev: any) => {
                                                //                             if (ev.keyCode == 13) {
                                                //                                 handleSearch()
                                                //                             }
                                                //                             ev.stopPropagation()
                                                //                         }}
                                                //                         onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchText(e.target.value)}
                                                //                         className='w-[calc(100%-40px)] rounded-e-none'
                                                //                     />
                                                //                     <div className="search flex justify-center items-center bg-primary/10 z-10 w-10 h-full border border-[#F1F2FB] rounded-e-md absolute right-0">
                                                //                         <Search className='size-4 cursor-pointer' onClick={() => handleSearch()} />
                                                //                     </div>
                                                //                 </div>
                                                //                 {listSiteData?.map((country: any) => (
                                                //                     <SelectItem key={country._id} value={country._id} className="text-sm">
                                                //                         {country.name}
                                                //                     </SelectItem>
                                                //                 ))}
                                                //             </SelectGroup>
                                                //         </div>
                                                //     </SelectContent>
                                                // </Select>
                                            ) : (
                                                <Input
                                                    value={editData.site?.name}
                                                    disabled
                                                    className="input-class h-[40px]"
                                                />
                                            )}
                                            <ErrorMessage
                                                name="siteId"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>

                                        {/* <div>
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
                                        </div> */}

                                        <div>
                                            <label htmlFor="name" className="block text-sm font-medium mb-1">
                                                {t("shifting.shift_name")}<span className='text-red-600'>*</span>
                                            </label>

                                            <Select
                                                value={getFieldProps("shiftName").value}
                                                onValueChange={(value) => { setFieldValue("shiftName", value) }}
                                            >
                                                <SelectTrigger className="input-class h-10 text-sm">
                                                    <SelectValue placeholder={t("shifting.select_shift_name")} />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectGroup>
                                                        <SelectItem value="Morning">{t("shifting.morning")}</SelectItem>
                                                        <SelectItem value="Afternoon">{t("shifting.afternoon")}</SelectItem>
                                                        <SelectItem value="Evening">{t("shifting.evening")}</SelectItem>

                                                    </SelectGroup>
                                                </SelectContent>
                                            </Select>
                                            <ErrorMessage
                                                name="shiftName"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>

                                        <div>
                                            <label htmlFor="startTime" className="block text-sm font-medium mb-1">
                                                {t("shifting.start_time")}<span className='text-red-600'>*</span>
                                            </label>
                                            <TimeInput
                                                // label={t("shifting.start_time")}
                                                value={values.startTime}
                                                onChange={(value) => setFieldValue('startTime', value)}
                                                placeholder={t("shifting.select_start_time")}
                                                t={t}
                                                lng={lng}
                                            />
                                            <ErrorMessage
                                                name="startTime"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>

                                        <div>
                                            <label htmlFor="endTime" className="block text-sm font-medium mb-1">
                                                {t("shifting.end_time")}<span className='text-red-600'>*</span>
                                            </label>
                                            <TimeInput
                                                // label={t("shifting.end_time")}
                                                value={values.endTime}
                                                onChange={(value) => setFieldValue('endTime', value)}
                                                placeholder={t("shifting.select_end_time")}
                                                t={t}
                                                lng={lng}
                                            />
                                            <ErrorMessage
                                                name="endTime"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>

                                        {/* <label htmlFor="description" className="block text-sm font-medium">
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
                                        </div> */}

                                        <div className="border-t border-border pt-4">
                                            <Button type="submit" disabled={btnLoading} className="w-full">
                                                {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : editData ? t("common.update") : t("common.submit")}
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
export default ShiftingModal;