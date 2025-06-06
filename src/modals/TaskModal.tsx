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
    viewMode?: boolean; // Add viewMode prop
}

const TaskModal: FC<Props> = ({
    open,
    close,
    editData,
    t,
    viewMode = false // Default to false for backward compatibility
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
    const schema = schemaAdd;

    // Determine if fields should be disabled
    const isViewMode = viewMode;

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
        validate: isViewMode ? undefined : createZodValidator(schema), // Skip validation in view mode
        onSubmit: async (values) => {
            if (isViewMode) return; // Prevent submission in view mode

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

    // Helper function to determine if field should be disabled (after formik is initialized)
    const isFieldDisabled = (fieldName?: string) => {
        if (isViewMode) return true;
        if (editData && values.startDate && new Date(values.startDate) < new Date(todayDate)) {
            // Only disable certain fields for past dates
            return fieldName === 'guardId' || fieldName === 'startDate';
        }
        return false;
    };

    const isEndDateDisabled = (fieldName?: string) => {
        if (isViewMode) return true;
        if (editData && values.endDate && new Date(values.endDate) < new Date(todayDate)) {
            // Only disable certain fields for past dates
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
        if (isViewMode) return; // Prevent changes in view mode
        const dateString = date ? moment(date).format("YYYY-MM-DD") : ""
        setFieldValue("startDate", dateString)
        setFieldError("startDate", "")
    }

    const handleEndDateChange = (date: Date | undefined) => {
        if (isViewMode) return; // Prevent changes in view mode
        const dateString = date ? moment(date).format("YYYY-MM-DD") : ""
        setFieldValue("endDate", dateString)
        setFieldError("endDate", "")
    }

    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (isViewMode) return; // Prevent file changes in view mode

        const files = Array.from(e.target.files || []);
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

    const handleRemoveImage = (removeIndex: number) => {
        if (isViewMode) return; // Prevent removal in view mode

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
        if (isViewMode) return t("task.view_task");
        if (editData) return t("task.edit_task");
        return t("task.add_task");
    };

    // Get button text based on mode
    const getButtonText = () => {
        if (isViewMode) return t("task.close");
        return t("site.submit");
    };

    return (
        <>
            <Dialog open={open} as="div" className="relative z-20 focus:outline-none" onClose={handleClose}>
                <DialogBackdrop className="fixed inset-0 bg-black/60" />
                <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
                    <div className="fixed inset-0 flex justify-center items-start mt-10">
                        <DialogPanel
                            transition
                            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-xl shadow-lg dark:shadow-secondary/30 bg-white dark:bg-[#050505] backdrop-blur-2xl duration-300 ease-out data-[closed]:transform-[scale(95%)] data-[closed]:opacity-0"
                        >
                            <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                                <DialogTitle as="h3" className="text-lg font-semibold leading-none tracking-tight flex items-center gap-2">
                                    {isViewMode}
                                    {getModalTitle()}
                                </DialogTitle>

                                <Button onClick={close} variant={"outline"} className="absolute right-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg">
                                    <X className="h-3 w-3" />
                                </Button>
                            </div>
                            <div className="dialog-body">
                                <FormikProvider value={formik}>
                                    <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
                                        {/* Title */}
                                        <div>
                                            <Input
                                                id="name"
                                                type="text"
                                                placeholder={t("task.enter_title")}
                                                labelText={t("task.title")}
                                                {...getFieldProps("title")}
                                                disabled={isViewMode}
                                                className={isViewMode ? "bg-gray-50 cursor-not-allowed" : ""}
                                            />
                                            {!isViewMode && (
                                                <ErrorMessage
                                                    name="title"
                                                    component="span"
                                                    className="pt-1 text-red-600 text-sm"
                                                />
                                            )}
                                        </div>

                                        {/* Guard and Type */}
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <label htmlFor="guardId" className="block text-sm font-medium mb-1">
                                                    {t("task.guard")}
                                                </label>
                                                <Select
                                                    value={getFieldProps("guardId").value}
                                                    onValueChange={(value) => !isViewMode && setFieldValue("guardId", value)}
                                                    disabled={isFieldDisabled('guardId')}
                                                >
                                                    <SelectTrigger className={`input-class h-10 text-sm ${isViewMode ? 'bg-gray-50 cursor-not-allowed' : ''}`}>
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
                                                {!isViewMode && (
                                                    <ErrorMessage name="guardId" component="p" className="text-red-600 text-sm mt-1" />
                                                )}
                                            </div>

                                            <div>
                                                <label htmlFor="type" className="block text-sm font-medium mb-1">
                                                    {t("task.type")}
                                                </label>
                                                <Select
                                                    value={values.type.toString()}
                                                    onValueChange={(value) => !isViewMode && setFieldValue("type", Number(value))}
                                                    disabled={isViewMode}
                                                >
                                                    <SelectTrigger className={`input-class text-muted h-10 text-sm ${isViewMode ? 'bg-gray-50 cursor-not-allowed' : ''}`}>
                                                        <SelectValue placeholder="Select Type" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectGroup>
                                                            <SelectLabel>{t("task.select_type")}</SelectLabel>
                                                            <SelectItem value="1">DAILY</SelectItem>
                                                            <SelectItem value="2">WEEKLY</SelectItem>
                                                        </SelectGroup>
                                                    </SelectContent>
                                                </Select>
                                                {!isViewMode && (
                                                    <ErrorMessage
                                                        name="type"
                                                        component="span"
                                                        className="text-red-600 text-sm mt-1"
                                                    />
                                                )}
                                            </div>
                                        </div>

                                        {/* Start Date and End Date */}
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <label htmlFor="startDate" className="block text-sm font-medium mb-1">
                                                    {t("task.startDate")}
                                                </label>
                                                <AdvanceDatePicker
                                                    date={values.startDate ? new Date(values.startDate) : undefined}
                                                    onDateChange={handleStartDateChange}
                                                    placeholder="dd/mm/yyyy"
                                                    minDate={new Date(new Date(todayDate).setDate(new Date(todayDate).getDate() + 1))}
                                                    disabled={isFieldDisabled('startDate')}
                                                />
                                                {!isViewMode && (
                                                    <ErrorMessage
                                                        name="startDate"
                                                        component="div"
                                                        className="text-red-500 text-sm mt-1"
                                                    />
                                                )}
                                            </div>

                                            <div>
                                                <label htmlFor="endDate" className="block text-sm font-medium mb-1">
                                                    {t("task.endDate")}
                                                </label>
                                                <AdvanceDatePicker
                                                    date={values.endDate ? new Date(values.endDate) : undefined}
                                                    onDateChange={handleEndDateChange}
                                                    placeholder="dd/mm/yyyy"
                                                    minDate={
                                                        values.startDate
                                                            ? new Date(new Date(values.startDate).setDate(new Date(values.startDate).getDate() + 1))
                                                            : new Date(new Date(todayDate).setDate(new Date(todayDate).getDate() + 1))
                                                    }
                                                    // minDate={new Date(new Date(todayDate).setDate(new Date(todayDate).getDate() + 1))}
                                                    disabled={isEndDateDisabled('endDate')}
                                                // disabled={isViewMode}
                                                />
                                                {!isViewMode && (
                                                    <ErrorMessage
                                                        name="endDate"
                                                        component="div"
                                                        className="text-red-500 text-sm mt-1"
                                                    />
                                                )}
                                            </div>
                                        </div>

                                        {/* Description */}
                                        <div>
                                            <label htmlFor="description" className="block text-sm font-medium mb-1">
                                                {t("task.description")}
                                            </label>
                                            <textarea
                                                id="description"
                                                name="description"
                                                value={values.description}
                                                onChange={handleChange}
                                                onBlur={handleBlur}
                                                placeholder={t("task.enter_description")}
                                                className={`w-full h-[100px] p-3 border border-gray-300 rounded-md resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${isViewMode ? 'bg-gray-50 cursor-default' : 'bg-white'
                                                    }`}
                                                readOnly={isViewMode}
                                                disabled={isViewMode}
                                            />
                                            {!isViewMode && (
                                                <ErrorMessage
                                                    name="description"
                                                    component="span"
                                                    className="pt-1 text-red-600 text-sm"
                                                />
                                            )}
                                        </div>

                                        {/* Images */}
                                        <div>
                                            {((formik.values.taskDocument && formik.values.taskDocument.length > 0) || !isViewMode) && (
                                                <label className="block text-sm font-medium mb-1">
                                                    {isViewMode ? "Images" : "Upload Images"}
                                                </label>
                                            )}

                                            {!isViewMode && (
                                                <input
                                                    ref={fileInputRef}
                                                    type="file"
                                                    accept="image/*"
                                                    multiple
                                                    onChange={handleFileChange}
                                                />
                                            )}

                                            <div className="flex flex-wrap mt-2 gap-2">
                                                {(formik.values.taskDocument || []).map((file: any, idx: any) => (
                                                    <div key={idx} className="relative w-24 h-24 border rounded overflow-hidden">
                                                        <Image
                                                            src={file.path}
                                                            alt={`preview-${idx}`}
                                                            className="object-cover"
                                                            fill
                                                        />
                                                        {!isViewMode && (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleRemoveImage(idx)}
                                                                className="absolute top-1 right-1 bg-white rounded-full p-1 shadow"
                                                            >
                                                                <X className="w-4 h-4 text-red-600" />
                                                            </button>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="border-border pt-9">
                                            <Button
                                                type={isViewMode ? "button" : "submit"}
                                                onClick={isViewMode ? handleClose : undefined}
                                                disabled={btnLoading}
                                                className="w-full"
                                                variant={isViewMode ? "secondary" : "default"}
                                            >
                                                {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : getButtonText()}
                                            </Button>
                                        </div>
                                    </form>
                                </FormikProvider>
                            </div>
                        </DialogPanel>
                    </div>
                </div>
            </Dialog>
        </>
    );
};

export default TaskModal;