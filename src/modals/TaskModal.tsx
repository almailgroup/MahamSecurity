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
import { addTaskApi, editTaskApi } from "@/actions/taskAction";
import { taskAddValidationSchema, instructionEditValidationSchema } from "@/validation/validations";
import { AnyAaaaRecord } from "node:dns";
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import { getGuardList } from "@/actions/authAction"
import { AdvanceDatePicker } from "@/components/ui/AdvanceDatePicker"
import moment from "moment"
import Image from "next/image";
import { uploadMultipleFiles } from "@/helpers/uploadImageHelper";
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;





const todayDate = new Date().toISOString().split("T")[0]



interface Guard {
    _id: string;
    name: string;
}
interface TaskData {
    _id: string;
    guard?: Guard;
    title: string;
    startDate: string
    endDate: string
    type: number
    description?: string
    taskDocument?: any
    removeDocument?: any
}

interface Props {
    open: boolean;
    close: () => void;
    editData: TaskData | null;
    t: (key: string) => string
}

const TaskModal: FC<Props> = ({
    open,
    close,
    editData, t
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
    const schemaAdd = taskAddValidationSchema(t);
    // const schemaEdit = taskEditValidationSchema(t);
    const schema =  schemaAdd;

    const { data: guardData, isFetching: guardFetching } = useQuery(
        useMemo(() => ["guard-list"], []),
        async () => {
            const response = await getGuardList({ isActive: "1" })
            return response?.data
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        },
    )

    // const shouldDisableFields = useMemo(() => {
    //     if (!editData?.fromDate) return false
    //     const fromDate = new Date(editData.fromDate).toISOString().split("T")[0]
    //     return fromDate < todayDate
    // }, [editData?.fromDate])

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

    const { mutateAsync: addTaskData } = useMutation(
        async (data: any) => {
            return await addTaskApi(data);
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
                    queryClient.invalidateQueries(['task-list']);
                }
                setBtnLoading(false);
            },
            onError: (error) => {
                console.log("error", error);
                setBtnLoading(false);
            },
        }
    );

    const { mutateAsync: editTaskData } = useMutation(
        async (data: any) => {
            const { taskId, ...rest } = data;
            const payload = {
                taskId: taskId,
                ...rest,
            };
            console.log("updated payload", payload);
            return await editTaskApi(payload);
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
                    queryClient.invalidateQueries(['task-list']);
                }
                setBtnLoading(false);
            },
            onError: (error) => {
                console.log("error", error);

                setBtnLoading(false);
            },
        }
    );

    console.log("Edit Data", editData);

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            taskId: editData?._id ?? "",
            guardId: editData?.guard?._id ?? "",
            startDate: editData?.startDate ?? "",
            title: editData?.title ?? "",
            endDate: editData?.endDate ?? "",
            // type: editData?.type ?? 0,
            type: editData?.type ? editData.type.toString() : 2,
            description: editData?.description ?? "",
            taskDocument: editData?.taskDocument ?? [],
            removeDocument: editData?.removeDocument ?? [],
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            console.log("jigar jigar", values);

            let uploadedFileObjects: any = [];

            // Filter new files - strictly ensure file is a File instance
            const newFiles = values.taskDocument.filter(
                (item: any) => item.file && item.file instanceof File
            );

            // const existingFiles = values.taskDocument.filter(
            //     (item: any) => !item.file || !(item.file instanceof File)
            // );

            const filesToUpload = newFiles.map((item: any) => item.file);
            console.log("filesToUpload", filesToUpload);

            if (filesToUpload.length > 0) {
                try {
                    const uploadedFiles = await uploadMultipleFiles(filesToUpload, 'document');

                    const uploadedFileData = uploadedFiles.map((uploaded: any, index: number) => ({
                        name: filesToUpload[index].name,
                        size: filesToUpload[index].size,
                        type: filesToUpload[index].type,
                        path: uploaded.path,
                        thumbnail: null
                    }));

                    uploadedFileObjects = [...uploadedFileObjects, ...uploadedFileData];
                } catch (uploadError: any) {
                    toast.error(uploadError.message || 'Failed to upload files.');
                    setBtnLoading(false);
                    return;
                }
            }


            // const payload: any = {
            //     ...values,
            //     taskDocument: [...uploadedFileObjects],
            // };
            const payload: any = {
                ...values,
                type: Number(values.type),
                taskDocument: [...uploadedFileObjects],
            };
            // await editGuard(payload);


            if (editData) {
                await editTaskData(payload)
                setBtnLoading(false)
            } else {
                await addTaskData(payload);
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

    useEffect(() => {
        if (editData?.taskDocument && editData.taskDocument.length > 0) {
            const formattedImages = editData.taskDocument.map((doc: any) => {
                const imagePath = `${BASE_URL}/${doc.fileUrl}`;
                console.log("abcdefgh", imagePath);
                return {
                    path: imagePath,
                    name: doc.name,
                    _id: doc._id,
                };
            });

            formik.setFieldValue("taskDocument", formattedImages);
        }
    }, [editData]);

    const handleStartDateChange = (date: Date | undefined) => {
        // Fix: Handle undefined/cleared dates properly
        const dateString = date ? moment(date).format("YYYY-MM-DD") : ""
        setFieldValue("startDate", dateString)
        setFieldError("startDate", "") // Clear error when date is selected or cleared
    }

    const handleEndDateChange = (date: Date | undefined) => {
        // Fix: Handle undefined/cleared dates properly
        const dateString = date ? moment(date).format("YYYY-MM-DD") : ""
        setFieldValue("endDate", dateString)
        setFieldError("endDate", "") // Clear error when date is selected or cleared
    }
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);

        const uploadedDocs = files.map((file: File) => ({
            file, // the actual File object for upload
            name: file.name,
            size: file.size,
            type: file.type,
            path: URL.createObjectURL(file), // preview only
            thumbnail: null,
        }));

        formik.setFieldValue('taskDocument', [
            ...(formik.values.taskDocument || []),
            ...uploadedDocs,
        ]);

        // Clear the input value so removed files don't remain
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleRemoveImage = (removeIndex: number) => {
        const removedItem = formik.values.taskDocument[removeIndex];

        if (removedItem && removedItem._id) {
            // Append the _id of removed image to removeDocument array
            const updatedRemoveDocs = [...(formik.values.removeDocument || []), removedItem._id];
            formik.setFieldValue("removeDocument", updatedRemoveDocs);
        }

        // Remove from taskDocument array
        const updatedDocs = formik.values.taskDocument.filter(
            (_: any, i: number) => i !== removeIndex
        );

        formik.setFieldValue("taskDocument", updatedDocs);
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
                                {editData ? t("task.edit_task") : t("task.add_task")}
                            </DialogTitle>

                            <Button onClick={close} variant={"outline"} className="absolute right-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg">
                                <X className="h-3 w-3" />
                            </Button>
                        </div>
                        <div className="dialog-body">
                            <FormikProvider value={formik}>
                                <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
                                    {/* Title - One Row */}
                                    <div>
                                        <Input
                                            id="name"
                                            type="text"
                                            placeholder={t("task.enter_title")}
                                            labelText={t("task.title")}
                                            {...getFieldProps("title")}
                                        />
                                        <ErrorMessage
                                            name="title"
                                            component="span"
                                            className="pt-1 text-red-600 text-sm"
                                        />
                                    </div>

                                    {/* Guard and Type - One Row */}
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label htmlFor="guardId" className="block text-sm font-medium mb-1">
                                                {t("task.guard")}
                                            </label>
                                            <Select
                                                value={getFieldProps("guardId").value}
                                                onValueChange={(value) => setFieldValue("guardId", value)}
                                            // disabled={shouldDisableFields}
                                            >
                                                <SelectTrigger className="input-class h-10 text-sm">
                                                    <SelectValue placeholder={t("task.select_guard")} />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {guardData && guardData.length > 0 ? (
                                                        guardData.map((guard: any) => (
                                                            <SelectItem key={guard._id} value={guard._id} className="text-sm">
                                                                {guard.name}
                                                            </SelectItem>
                                                        ))
                                                    ) : (
                                                        <div className="px-3 py-2 text-sm text-muted-foreground">
                                                            {t("general_module.no_guards_found")}
                                                        </div>
                                                    )}
                                                </SelectContent>
                                            </Select>
                                            <ErrorMessage name="guardId" component="p" className="text-red-600 text-sm mt-1" />
                                        </div>

                                        <div>
                                            <label htmlFor="type" className="block text-sm font-medium mb-1">
                                                {t("task.type")}
                                            </label>
                                            <Select
                                                value={values.type.toString()}
                                                onValueChange={(value) => {
                                                    setFieldValue("type", Number(value));
                                                }}
                                            >
                                                <SelectTrigger className="input-class text-muted h-10 text-sm">
                                                    {/* <SelectValue placeholder={t("task.select_type")} /> */}
                                                    <SelectValue placeholder="Select Type" />
                                                </SelectTrigger>

                                                <SelectContent>
                                                    <SelectGroup>
                                                        <SelectLabel>{t("task.select_type")}</SelectLabel>
                                                        <SelectItem value="1">DAILY</SelectItem>
                                                        <SelectItem value="2">WEEKLY </SelectItem>
                                                        <SelectItem value="3">MONTHLY </SelectItem>
                                                    </SelectGroup>
                                                </SelectContent>
                                            </Select>
                                            <ErrorMessage
                                                name="type"
                                                component="span"
                                                className="text-red-600 text-sm mt-1"
                                            />
                                        </div>
                                    </div>

                                    {/* Start Date and End Date - One Row */}
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label htmlFor="startDate" className="block text-sm font-medium mb-1">
                                                {t("task.startDate")}
                                            </label>
                                            <AdvanceDatePicker
                                                date={values.startDate ? new Date(values.startDate) : undefined}
                                                onDateChange={handleStartDateChange}
                                                placeholder="dd/mm/yyyy"
                                                minDate={new Date(todayDate)}
                                            // disabledFuture={true}
                                            />
                                            <ErrorMessage
                                                name="startDate"
                                                component="div"
                                                className="text-red-500 text-sm mt-1"
                                            />
                                        </div>

                                        <div>
                                            <label htmlFor="endDate" className="block text-sm font-medium mb-1">
                                                {t("task.endDate")}
                                            </label>
                                            <AdvanceDatePicker
                                                date={values.endDate ? new Date(values.endDate) : undefined}
                                                onDateChange={handleEndDateChange}
                                                placeholder="dd/mm/yyyy"
                                                minDate={new Date(todayDate)}
                                            // disabledFuture={true}
                                            />
                                            <ErrorMessage
                                                name="endDate"
                                                component="div"
                                                className="text-red-500 text-sm mt-1"
                                            />
                                        </div>
                                    </div>

                                    {/* Description - One Row */}
                                    <div>
                                        <label htmlFor="description" className="block text-sm font-medium mb-1">
                                            {t("task.description")}
                                        </label>
                                        <ReactQuill
                                            id="description"
                                            theme="snow"
                                            value={values.description}
                                            onChange={(value) => setFieldValue('description', value)}
                                            placeholder={t("task.enter_description")}
                                            className="[&_.ql-editor]:h-[100px]"
                                        />
                                        <ErrorMessage
                                            name="description"
                                            component="span"
                                            className="pt-10 text-red-600 text-sm"
                                        />
                                    </div>

                                    {/* Images - One Row */}
                                    <div>
                                        <label className="block text-sm font-medium mb-1">Upload Images</label>
                                        <input type="file" accept="image/*" multiple onChange={handleFileChange} />

                                        <div className="flex flex-wrap mt-2 gap-2">
                                            {(formik.values.taskDocument || []).map((file: any, idx: any) => (
                                                <div key={idx} className="relative w-24 h-24 border rounded overflow-hidden">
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
                                    </div>

                                    <div className="border-border pt-9">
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
export default TaskModal;