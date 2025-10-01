"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FC, useState, useMemo, useEffect, useRef } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader, X, Search, Eye } from "lucide-react";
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
import FileUploader from "@/components/ui/FileUploader";
import IconPdf from "@/components/icons/IconPdf";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";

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
    removeTaskDocument?: any
}

interface Props {
    open: boolean;
    close: () => void;
    editData: TaskData | null;
    t: (key: string) => string;
    viewMode?: boolean;
}

const TaskModal: FC<Props> = ({
    open,
    close,
    editData,
    t,
    viewMode = false
}) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const [searchText, setSearchText] = useState("")
    const [currentPage, setCurrentPage] = useState(1)
    const [limit, setLimit] = useState(10)
    const [hasMoreData, setHasMoreData] = useState(true);
    const [listSiteData, setListSiteData] = useState<any>([]);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [imagePreviewModal, setImagePreviewModal] = useState(false)
    const [imagePreviewLink, setImagePreviewLink] = useState<string>("")
    const listInnerRef = useRef<HTMLDivElement>(null);
    const schemaAdd = taskAddValidationSchema(t);
    const schema = schemaAdd;

    const { data: guardData, isFetching: guardFetching } = useQuery(
        useMemo(() => ["guard-list"], []),
        async () => {
            const isPermission = true
            const response = await getGuardList({ isActive: "1", isPermission: isPermission })
            return response?.data
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        },
    )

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
            return await editTaskApi(payload);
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
                setBtnLoading(false);
            },
        }
    );

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            taskId: editData?._id ?? "",
            guardId: editData?.guard?._id ?? "",
            startDate: editData?.startDate ?? "",
            title: editData?.title ?? "",
            endDate: editData?.endDate ?? "",
            type: editData?.type ? editData.type.toString() : "2",
            description: editData?.description ?? "",
            taskDocument: editData?.taskDocument ?? [],
            removeTaskDocument: editData?.removeTaskDocument ?? [],
        },
        validateOnBlur: false,
        validate: viewMode ? undefined : createZodValidator(schema),
        onSubmit: async (values) => {
            if (viewMode) return;

            setBtnLoading(true);

            let uploadedFileObjects: any = [];
            const newFiles = values.taskDocument.filter(
                (item: any) => item.file && item.file instanceof File
            );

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

            const payload: any = {
                ...values,
                type: Number(values.type),
                taskDocument: [...uploadedFileObjects],
            };

            if (editData) {
                await editTaskData(payload)
                setBtnLoading(false)
            } else {
                await addTaskData(payload);
            }
        },
    });

    const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, handleChange, handleBlur, values, errors } = formik;

    // Helper function to determine if field should be disabled
    const isFieldDisabled = (fieldName?: string) => {
        if (viewMode) return true;
        if (editData && values.startDate && new Date(values.startDate) < new Date(todayDate)) {
            return fieldName === 'guardId' || fieldName === 'startDate';
        }
        return false;
    };

    const isEndDateDisabled = (fieldName?: string) => {
        if (viewMode) return true;
        if (editData && values.endDate && new Date(values.endDate) < new Date(todayDate)) {
            return fieldName === 'guardId' || fieldName === 'startDate' || fieldName === 'endDate';
        }
        return false;
    };

    const handleClose = () => {
        close();
        resetForm();
        setBtnLoading(false);
        setCurrentPage(1);
        setListSiteData([]);
        setSearchText("");
        setHasMoreData(true);
    };

    useEffect(() => {
        if (editData?.taskDocument && editData.taskDocument.length > 0) {
            const formattedImages = editData.taskDocument.map((doc: any) => {
                const imagePath = `${BASE_URL}/${doc.fileUrl}`;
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
        if (viewMode) return;
        const dateString = date ? moment(date).format("YYYY-MM-DD") : ""
        setFieldValue("startDate", dateString)
        setFieldError("startDate", "")
        if (values.endDate && date && moment(date).isAfter(moment(values.endDate))) {
            setFieldValue("endDate", "");
        }
    }

    const handleEndDateChange = (date: Date | undefined) => {
        if (viewMode) return;
        const dateString = date ? moment(date).format("YYYY-MM-DD") : ""
        setFieldValue("endDate", dateString)
        setFieldError("endDate", "")
    }

    const fileInputRef = useRef<HTMLInputElement | null>(null);

    // const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const handleFileChange = async (files: File[]) => {
        if (files.length === 0) return;
        if (viewMode) return;
        // const files = Array.from(e.target.files || []);
        const selectedFiles = formik.values.taskDocument || [];
        const allowedTypes = [
            "image/jpeg",
            "image/jpg",
            "image/png",
            "image/webp",
            "application/pdf",
        ]
        // File validation logic
        if (files.length + selectedFiles.length > 5) {
            toast.error(t("leave.max_file_limit"));
            return;
        }

        const hasInvalidType = files.some(file => !allowedTypes.includes(file.type));
        if (hasInvalidType) {
            toast.error(t("task.invalid_file_type"));
            return;
        }

        // File size check (5 MB = 5 * 1024 * 1024 bytes)
        const maxFileSize = 5 * 1024 * 1024;
        const hasOversizedFile = files.some(file => file.size > maxFileSize);
        if (hasOversizedFile) {
            toast.error(t("common.file_too_large")); // e.g. "Each file must be less than 5 MB."
            return;
        }

        const uploadedDocs = files.map((file: File) => ({
            file,
            name: file.name,
            size: file.size,
            type: file.type,
            path: URL.createObjectURL(file),
            thumbnail: null,
        }));

        formik.setFieldValue('taskDocument', [
            ...(formik.values.taskDocument || []),
            ...uploadedDocs,
        ]);

        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const isPDF = (file: any) => {
        const fileName = file?.name || file?.path || "";
        const pdfExt = fileName?.toLowerCase().endsWith(".pdf");
        if (pdfExt) {
            return true
        } else {
            return false
        }
    };

    const handleRemoveImage = (removeIndex: number) => {
        if (viewMode) return;

        const removedItem = formik.values.taskDocument[removeIndex];
        if (removedItem && removedItem._id) {
            const updatedRemoveDocs = [...(formik.values.removeTaskDocument || []), removedItem._id];
            formik.setFieldValue("removeTaskDocument", updatedRemoveDocs);
        }

        const updatedDocs = formik.values.taskDocument.filter(
            (_: any, i: number) => i !== removeIndex
        );
        formik.setFieldValue("taskDocument", updatedDocs);
    };

    // Get modal title based on mode
    const getModalTitle = () => {
        if (viewMode) return t("task.view_task");
        if (editData) return t("task.edit_task");
        return t("task.add_task");
    };

    // Get button text based on mode
    const getButtonText = () => {
        if (viewMode) return t("task.close");
        return editData ? t("common.update") : t("common.submit");
    };

    // Helper function to get guard name
    const getGuardName = () => {
        if (!values.guardId || !guardData) return "N/A";
        const guard = guardData.find((g: any) => g._id === values.guardId);
        return guard ? guard.name : "N/A";
    };

    // Helper function to get type label
    const getTypeLabel = () => {
        return values.type === "1" ? "DAILY" : "WEEKLY";
    };

    // Helper function to format date
    const formatDate = (dateString: string) => {
        if (!dateString) return "N/A";
        return moment(dateString).format("DD/MM/YYYY");
    };
    const handleClickImage = (imageUrl: string) => {
        setImagePreviewLink(imageUrl)
        setImagePreviewModal(true)
    }

    // Handle image modal close
    const handleImageModalClose = () => {
        setImagePreviewLink("")
        setImagePreviewModal(false)
    }
    return (
        <>
            <Dialog open={open} as="div" className="relative z-20 focus:outline-none" onClose={handleClose}>
                <DialogBackdrop className="fixed inset-0 bg-black/60" />
                <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
                    <div className="fixed inset-0 flex justify-center items-start mt-10">
                        <DialogPanel
                            transition
                            className="w-full max-w-xl overflow-y-auto rounded-xl shadow-lg dark:shadow-secondary/30 bg-white dark:bg-[#050505] backdrop-blur-2xl duration-300 ease-out data-[closed]:transform-[scale(95%)] data-[closed]:opacity-0"
                        >
                            <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                                <DialogTitle as="h3" className="text-lg font-semibold leading-none tracking-tight flex items-center gap-2">
                                    {getModalTitle()}
                                </DialogTitle>

                                <Button onClick={close} variant={"outline"} className="absolute end-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg">
                                    <X className="h-3 w-3" />
                                </Button>
                            </div>
                            <div className="dialog-body">
                                {viewMode ? (
                                    // View Mode - Display data using HTML tags without input fields
                                    <div className="space-y-6 px-6 py-4">
                                        {/* Task Details Header */}
                                        <div className="border-b border-gray-200 dark:border-gray-700 pb-4">
                                            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                                                {values.title || "Untitled Task"}
                                            </h2>
                                            <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
                                                <span className="bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-2 py-1 rounded-full">
                                                    {getTypeLabel()}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Task Information */}
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            {/* Guard Information */}
                                            <div>
                                                <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-2">
                                                    {t("task.guard")}
                                                </h3>
                                                <p className="text-gray-600 dark:text-gray-400 text-base">
                                                    {getGuardName()}
                                                </p>
                                            </div>

                                            {/* Task Type */}
                                            <div>
                                                <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-2">
                                                    {t("task.type")}
                                                </h3>
                                                <p className="text-gray-600 dark:text-gray-400 text-base">
                                                    {getTypeLabel()}
                                                </p>
                                            </div>

                                            {/* Start Date */}
                                            <div>
                                                <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-2">
                                                    {t("task.startDate")}
                                                </h3>
                                                <p className="text-gray-600 dark:text-gray-400 text-base">
                                                    {formatDate(values.startDate)}
                                                </p>
                                            </div>

                                            {/* End Date */}
                                            <div>
                                                <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-2">
                                                    {t("task.endDate")}
                                                </h3>
                                                <p className="text-gray-600 dark:text-gray-400 text-base">
                                                    {formatDate(values.endDate)}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Description */}
                                        {values.description && (
                                            <div>
                                                <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-3">
                                                    {t("task.description")}
                                                </h3>
                                                <p className="text-gray-600 dark:text-gray-400 text-base leading-relaxed whitespace-pre-wrap bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                                                    {values.description}
                                                </p>
                                            </div>
                                        )}

                                        {/* Images Gallery */}
                                        {values.taskDocument && values.taskDocument.length > 0 && (
                                            <div>
                                                <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-3">
                                                    Task Images ({values.taskDocument.length})
                                                </h3>
                                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                                                    {values.taskDocument.map((file: any, idx: any) => (
                                                        <div key={idx} className="relative aspect-square border-2 border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden hover:border-blue-300 dark:hover:border-blue-600 transition-colors">
                                                            {isPDF(file) ? (
                                                                <IconPdf handleClick={() => window.open(file?.path, '_blank')} />
                                                            ) : (
                                                                <Image
                                                                    src={file.path}
                                                                    alt={`Task image ${idx + 1}`}
                                                                    className="object-cover hover:scale-105 transition-transform duration-200"
                                                                    fill
                                                                    onClick={() =>
                                                                        handleClickImage(
                                                                            file.path
                                                                                ? file.path
                                                                                : "/assets/images/user-dummy.jpg",
                                                                        )
                                                                    }
                                                                />
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {/* Action Button */}
                                        {/* <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
                                            <Button
                                                type="button"
                                                onClick={handleClose}
                                                className="w-full bg-gray-600 hover:bg-gray-700 text-white"
                                            >
                                                {getButtonText()}
                                            </Button>
                                        </div> */}
                                    </div>
                                ) : (
                                    // Edit/Add Mode - Display form inputs
                                    <FormikProvider value={formik}>
                                        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
                                            <div className="p-4 max-h-[500px] overflow-y-auto overflow-x-visible space-y-2.5">
                                                {/* Title */}
                                                <div>
                                                    <label htmlFor="name" className="block text-sm font-medium mb-1">
                                                        {t("task.title")}<span className='text-red-600'>*</span>
                                                    </label>
                                                    <Input
                                                        id="name"
                                                        type="text"
                                                        placeholder={t("task.enter_title")}
                                                        // labelText={t("task.title")}
                                                        {...getFieldProps("title")}
                                                    />
                                                    <ErrorMessage
                                                        name="title"
                                                        component="span"
                                                        className="pt-1 text-red-600 text-sm"
                                                    />
                                                </div>

                                                {/* Guard and Type */}
                                                <div className="grid md:grid-cols-2 grid-cols-1 gap-4">
                                                    <div>
                                                        <label htmlFor="guardId" className="block text-sm font-medium mb-1">
                                                            {t("task.guard")}<span className='text-red-600'>*</span>
                                                        </label>
                                                        <Select
                                                            value={getFieldProps("guardId").value}
                                                            onValueChange={(value) => setFieldValue("guardId", value)}
                                                            disabled={isFieldDisabled('guardId')}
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
                                                            {t("task.type")}<span className='text-red-600'>*</span>
                                                        </label>
                                                        <Select
                                                            value={values.type.toString()}
                                                            onValueChange={(value) => setFieldValue("type", Number(value))}
                                                            disabled={!!editData?.type}
                                                        >
                                                            <SelectTrigger className="input-class text-muted h-10 text-sm">
                                                                <SelectValue placeholder={t("task.select_type")} />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                <SelectGroup>
                                                                    <SelectLabel>{t("task.select_type")}</SelectLabel>
                                                                    <SelectItem value="1"> {t("task.daily")}</SelectItem>
                                                                    <SelectItem value="2"> {t("task.weekly")}</SelectItem>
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

                                                {/* Start Date and End Date */}
                                                <div className="grid md:grid-cols-2 grid-cols-1 gap-4">
                                                    <div>
                                                        <label htmlFor="startDate" className="block text-sm font-medium mb-1">
                                                            {t("task.startDate")}<span className='text-red-600'>*</span>
                                                        </label>
                                                        <AdvanceDatePicker
                                                            date={values.startDate ? new Date(values.startDate) : undefined}
                                                            onDateChange={handleStartDateChange}
                                                            placeholder="dd/mm/yyyy"
                                                            minDate={new Date(todayDate)}
                                                            disabled={isFieldDisabled('startDate')}
                                                        />
                                                        <ErrorMessage
                                                            name="startDate"
                                                            component="div"
                                                            className="text-red-500 text-sm mt-1"
                                                        />
                                                    </div>

                                                    <div>
                                                        <label htmlFor="endDate" className="block text-sm font-medium mb-1">
                                                            {t("task.endDate")}<span className='text-red-600'>*</span>
                                                        </label>
                                                        <AdvanceDatePicker
                                                            date={values.endDate ? new Date(values.endDate) : undefined}
                                                            onDateChange={handleEndDateChange}
                                                            placeholder="dd/mm/yyyy"
                                                            minDate={
                                                                values.startDate
                                                                    ? new Date(new Date(values.startDate).setDate(new Date(values.startDate).getDate()))
                                                                    : new Date(new Date(todayDate).setDate(new Date(todayDate).getDate()))
                                                            }
                                                            // minDate={new Date(new Date(todayDate).setDate(new Date(todayDate).getDate() + 1))}
                                                            disabled={isEndDateDisabled('endDate')}
                                                        />
                                                        <ErrorMessage
                                                            name="endDate"
                                                            component="div"
                                                            className="text-red-500 text-sm mt-1"
                                                        />
                                                    </div>
                                                </div>

                                                {/* Description */}
                                                <div>
                                                    <label htmlFor="description" className="block text-sm font-medium mb-1">
                                                        {t("task.description")}<span className='text-red-600'>*</span>
                                                    </label>
                                                    <textarea
                                                        id="description"
                                                        name="description"
                                                        value={values.description}
                                                        onChange={handleChange}
                                                        onBlur={handleBlur}
                                                        placeholder={t("task.enter_description")}
                                                        className="w-full h-[100px] p-3 border border-border rounded-md resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-secondary"
                                                    />
                                                    <ErrorMessage
                                                        name="description"
                                                        component="span"
                                                        className="pt-1 text-red-600 text-sm"
                                                    />
                                                </div>

                                                {/* Images */}
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">
                                                        {t("task.upload_image")}
                                                    </label>
                                                    <FileUploader
                                                        // ref={fileInputRef}
                                                        onChange={handleFileChange}
                                                        multiple
                                                        maxFiles={5}
                                                        accept="image/*"
                                                        className="my-custom-class"
                                                        selectedFiles={values.taskDocument
                                                            .filter((file: any) => file?.file instanceof File)
                                                            .map((doc: any) => doc.file)} // Extract the File objects
                                                        selectFileText={t("common.select_image")}
                                                        selectedFilesText={t("common.image_selected")}
                                                        fileTypeText={t("common.supported_guard_file_types")}
                                                    />
                                                    <ErrorMessage name="taskDocument" component="span" className="block mt-1 pt-1  text-red-500 text-sm" />

                                                    <div className="flex flex-wrap mt-2 gap-2">
                                                        {(formik.values.taskDocument || []).map((file: any, idx: any) => (
                                                            <div key={idx} className="relative w-24 h-24 border rounded overflow-hidden">
                                                                {isPDF(file) ? (
                                                                    <IconPdf />
                                                                ) : (
                                                                    <Image
                                                                        src={file.path}
                                                                        alt={`preview - ${idx}`}
                                                                        className="object-cover"
                                                                        fill
                                                                    />
                                                                )}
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
                                            </div>

                                            <div className="px-4 py-2 border-t border-primary/50 flex items-center justify-end gap-2">
                                                <Button
                                                    type="submit"
                                                    disabled={btnLoading}
                                                    className="w-full"
                                                >
                                                    {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : getButtonText()}
                                                </Button>
                                            </div>
                                        </form>
                                    </FormikProvider>
                                )}
                            </div>
                        </DialogPanel>
                    </div>
                </div>
            </Dialog>
            {imagePreviewModal && (
                <ImagePreviewModal
                    modalOpen={imagePreviewModal}
                    modelClose={handleImageModalClose}
                    imagePreview={imagePreviewLink}
                />
            )}
        </>
    );
};

export default TaskModal