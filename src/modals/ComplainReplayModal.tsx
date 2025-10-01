"use client";
import { Button } from "@/components/ui/button";
import { FC, useState, useEffect, useRef } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader, Play, X } from "lucide-react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { createZodValidator, handleApiError } from "@/lib/validation";
import 'react-time-picker/dist/TimePicker.css';
import { Textarea } from "@/components/ui/textarea";
import { ComplainReplyValidationSchema, ComplainValidationSchema } from "@/validation/validations";
import { ComplainPayload, ReplyComplainPayload, replyComplainStatus } from "@/actions/complainAction";
import { uploadMultipleFiles } from "@/helpers/uploadImageHelper";
import Image from "next/image";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useParams, usePathname, useRouter } from "next/navigation";
import FileUploader from "@/components/ui/FileUploader";

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

interface Props {
    open: boolean;
    close: () => void;
    editData: ComplainPayload | null;
    t: (key: string) => string;
}

const ComplainReplayModal: FC<Props> = ({
    open,
    close,
    editData, t
}) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const [uploadingFiles, setUploadingFiles] = useState(false);
    const pathname = usePathname();
    const router = useRouter();
    const params = useParams() as { lng: string; webUser: string };
    const { lng, webUser } = params;


    const isImage = (filename: string) =>
        [".jpeg", ".jpg", ".png", ".gif", ".webp"].some((ext) => filename?.toLowerCase().endsWith(ext));
    const isVideo = (filename: string) =>
        [".mp4", ".mov", ".avi", ".mkv", ".webm"].some((ext) => filename?.toLowerCase().endsWith(ext));

    // Function to generate video thumbnail (same as before)
    const generateVideoThumbnail = (file: File): Promise<string> => {
        return new Promise((resolve, reject) => {
            const video = document.createElement("video");
            const canvas = document.createElement("canvas");
            const ctx = canvas.getContext("2d");

            video.crossOrigin = "anonymous";
            video.currentTime = 1;

            video.onloadedmetadata = () => {
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
            };

            video.onseeked = () => {
                if (ctx) {
                    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                    const thumbnailDataUrl = canvas.toDataURL("image/jpeg", 0.8);
                    resolve(thumbnailDataUrl);
                }
            };

            video.onerror = () => {
                reject(new Error("Failed to generate video thumbnail"));
            };

            video.src = URL.createObjectURL(file);
        });
    };

    const { mutateAsync: replyComplainApi } = useMutation(
        async (data: ReplyComplainPayload) => {
            return await replyComplainStatus(data);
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

                    if (pathname?.includes("/complain/details")) {
                        router.push(`/${lng}/${webUser}/complain`);
                    } else {
                        queryClient.invalidateQueries(["complain-list"]);
                    }
                }
                setBtnLoading(false);
            },
            onError: (error) => {
                setBtnLoading(false);
            },
        }
    );

    const schema = ComplainReplyValidationSchema(t);
    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            complainId: editData?._id ?? "",
            status: editData?.status ? String(editData.status) : "",
            reply: editData?.reply ?? "",
            replyDocument: editData?.replyDocuments || [],
            removereplyDocument: [],
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);

            try {
                let uploadedFileObjects: any[] = [];

                // 1. Filter out new files (File instances only)
                const newFiles = values.replyDocument.filter((item: any) => item?.file && item?.file instanceof File);
                const filesToUpload = newFiles.map((item: any) => item.file);

                // 2. Upload new files (if any)
                if (filesToUpload.length > 0) {
                    try {
                        const uploadedFiles = await uploadMultipleFiles(filesToUpload, "document");

                        const uploadedFileData = uploadedFiles.map((uploaded: any, index: number) => ({
                            name: filesToUpload[index].name,
                            size: filesToUpload[index].size,
                            type: filesToUpload[index].type,
                            path: uploaded.path,
                            thumbnail: uploaded.thumbnail || null,
                        }));

                        uploadedFileObjects = [...uploadedFileObjects, ...uploadedFileData];
                    } catch (uploadError: any) {
                        toast.error(uploadError.message || "Failed to upload files.");
                        setBtnLoading(false);
                        return;
                    }
                }

                const payload: any = {
                    ...values,
                    replyDocument: [...uploadedFileObjects],
                };

                await replyComplainApi(payload);

            } catch (error) {
                console.error("Error during complain submission", error);
                setBtnLoading(false);
            }
        }
    });

    useEffect(() => {
        if (editData?.replyDocuments && editData?.replyDocuments.length > 0) {
            const formattedImages = editData?.replyDocuments.map((doc: any) => {
                const imagePath = `${BASE_URL}/${doc.fileUrl}`;
                const videoPath = `${BASE_URL}/${doc.thumbnail}`;
                return {
                    path: imagePath,
                    name: doc.name,
                    _id: doc._id,
                    thumbnail: videoPath || null,
                };
            });

            formik.setFieldValue("replyDocument", formattedImages);
        }
    }, [editData]);

    const handleFileUpload = async (files: File[]) => {
        if (files.length === 0) return;

        const selectedFiles = formik.values.replyDocument || [];
        const allowedTypes = [
            "image/jpeg",
            "image/jpg",
            "image/png",
            "image/webp",
            "video/mp4",
            "video/mov",
            "video/avi",
            "video/mkv",
            "video/webm",
        ];

        // File validation logic
        if (files.length + selectedFiles.length > 5) {
            toast.error(t("leave.max_file_limit"));
            return;
        }

        const hasInvalidType = files.some(file => !allowedTypes.includes(file.type));
        if (hasInvalidType) {
            toast.error(t("complain.invalid_file_type"));
            return;
        }

        const maxImageSize = 5 * 1024 * 1024;     // 5 MB
        const maxVideoSize = 30 * 1024 * 1024;    // 30 MB

        const oversizedImage = files.find(file =>
            file.type.startsWith("image/") && file.size > maxImageSize
        );
        if (oversizedImage) {
            toast.error(t("common.image_too_large")); // "Each image must be under 5 MB."
            return;
        }
        const oversizedVideo = files.find(file =>
            file.type.startsWith("video/") && file.size > maxVideoSize
        );
        if (oversizedVideo) {
            toast.error(t("common.video_too_large")); // "Each video must be under 30 MB."
            return;
        }

        setUploadingFiles(true);

        try {
            const processedFiles = await Promise.all(
                files.map(async (file: File) => {
                    let thumbnail = null;

                    // Generate thumbnail for video files
                    if (isVideo(file.name)) {
                        try {
                            thumbnail = await generateVideoThumbnail(file);
                        } catch (error) {
                            console.error("Failed to generate video thumbnail:", error);
                        }
                    }

                    return {
                        file, // include actual File object here for uploading
                        name: file.name,
                        size: file.size,
                        type: file.type,
                        path: URL.createObjectURL(file), // only for preview
                        thumbnail,
                    };
                }),
            );

            formik.setFieldValue("replyDocument", [...(formik.values.replyDocument || []), ...processedFiles]);
        } catch (error) {
            console.error("Error processing files:", error);
            toast.error("Failed to process files");
        } finally {
            setUploadingFiles(false);
        }
    };

    const handleRemoveImage = (removeIndex: number) => {
        const removedItem: any = formik.values.replyDocument[removeIndex];

        if (removedItem && removedItem._id) {
            // Append the _id of removed image to removeDocument array
            const updatedRemoveDocs = [...(formik.values.removereplyDocument || []), removedItem._id];
            formik.setFieldValue("removereplyDocument", updatedRemoveDocs);
        }

        // Remove from replyDocument array
        const updatedDocs = formik.values.replyDocument.filter((_: any, i: number) => i !== removeIndex);
        formik.setFieldValue("replyDocument", updatedDocs);
    };

    const handleClose = () => {
        close();
        resetForm();
        setBtnLoading(false);
        setUploadingFiles(false);
    };

    const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values } = formik;

    return (
        <Dialog open={open} as="div" className="relative z-20 focus:outline-none" onClose={handleClose}>
            <DialogBackdrop className="fixed inset-0 bg-black/60" />
            <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
                <div className="fixed inset-0 flex justify-center items-start mt-10">
                    <DialogPanel
                        transition
                        className="w-full max-w-md rounded-xl shadow-lg dark:shadow-secondary/30 bg-white dark:bg-[#050505] backdrop-blur-2xl duration-300 ease-out data-[closed]:transform-[scale(95%)] data-[closed]:opacity-0"
                    >
                        <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                            <DialogTitle as="h3" className="text-lg font-semibold leading-none tracking-tight rtl:text-right">
                                {t("complain.reply_complain")}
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
                                            {t("general_module.status")}<span className='text-red-600'>*</span>
                                        </label>

                                        <Select
                                            value={getFieldProps("status").value}
                                            onValueChange={(value) => { setFieldValue("status", value) }}
                                        >
                                            <SelectTrigger className="input-class h-10 text-sm">
                                                <SelectValue placeholder={t("common.select_status")} />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    <SelectItem value="1">{t("complain.pending")}</SelectItem>
                                                    <SelectItem value="2">{t("complain.in_progress")}</SelectItem>
                                                    <SelectItem value="3">{t("complain.resolved")}</SelectItem>
                                                    <SelectItem value="4">{t("complain.closed")}</SelectItem>
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                        <ErrorMessage
                                            name="status"
                                            component="span"
                                            className="pt-1 text-red-600 text-sm"
                                        />
                                    </div>

                                    <div>
                                        <label htmlFor="description" className="block text-sm font-medium">
                                            {t("complain.reply")}<span className='text-red-600'>*</span>
                                        </label>
                                        <Textarea
                                            id="reply"
                                            placeholder={t("complain.enter_reply")}
                                            rows={4}
                                            {...getFieldProps("reply")}
                                            className="w-full p-2 border border-border rounded-md"
                                        />
                                        <ErrorMessage name="reply" component="span" className="pt-1 text-red-600 text-sm" />
                                    </div>

                                    {/* File Upload - Using FileUploader component */}
                                    <div className="mt-4">
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                            {t("leave.upload_file")}
                                        </label>

                                        <FileUploader
                                            onChange={handleFileUpload}
                                            multiple
                                            maxFiles={5}
                                            accept="image/*,video/*"
                                            disabled={uploadingFiles}
                                            className="my-custom-class"
                                            selectedFiles={values.replyDocument
                                                .filter((file: any) => file?.file instanceof File)
                                                .map((doc: any) => doc.file)} // Extract the File objects
                                            selectFileText={t("common.select_image")}
                                            selectedFilesText={t("common.image_selected")}
                                            fileTypeText={t("common.support_img_video_file_types")}
                                        />

                                        {/* Show loading message when processing files */}
                                        {uploadingFiles && (
                                            <div className="flex items-center gap-2 mt-2 text-sm text-blue-600 dark:text-blue-400">
                                                <Loader className="w-4 h-4 animate-spin" />
                                                <span>Processing video files...</span>
                                            </div>
                                        )}

                                        <div className="flex flex-wrap gap-2 mt-3">
                                            {formik.values.replyDocument.map((file: any, index: number) => (
                                                <div
                                                    key={index}
                                                    className="relative w-24 h-24 border rounded-lg bg-gray-50 dark:bg-gray-800 overflow-hidden"
                                                >
                                                    {/* Image Preview */}
                                                    {isImage(file.name) ? (
                                                        <Image
                                                            src={file.path || "/placeholder.svg"}
                                                            alt={`preview-${index}`}
                                                            className="object-cover w-full h-full"
                                                            fill
                                                            sizes="96px"
                                                        />
                                                    ) : isVideo(file.name) ? (
                                                        <div className="relative w-full h-full">
                                                            {file.thumbnail ? (
                                                                <Image
                                                                    src={file.thumbnail}
                                                                    alt={`video-thumbnail-${index}`}
                                                                    className="object-cover w-full h-full"
                                                                    fill
                                                                    sizes="96px"
                                                                />
                                                            ) : (
                                                                <div className="flex items-center justify-center w-full h-full bg-gray-200 dark:bg-gray-700">
                                                                    <Play className="w-8 h-8 text-gray-500" />
                                                                </div>
                                                            )}

                                                            {/* Centered Video Play Icon Overlay */}
                                                            <div className="absolute inset-0 flex items-center justify-center">
                                                                <div className="bg-black bg-opacity-60 rounded-full p-2 hover:bg-opacity-80 transition-all duration-200">
                                                                    <Play className="w-6 h-6 text-white fill-white" />
                                                                </div>
                                                            </div>
                                                        </div>
                                                    ) : null}

                                                    {/* Remove Button */}
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveImage(index)}
                                                        className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 shadow-md hover:bg-red-600 transition-colors z-10"
                                                    >
                                                        <X className="w-3 h-3" />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="border-t border-border pt-4">
                                        <Button
                                            type="submit"
                                            disabled={btnLoading || uploadingFiles}
                                            className="w-full"
                                        >
                                            {btnLoading ? (
                                                <><Loader className="w-4 h-4 animate-spin mr-2" /> {editData ? t("common.update") : t("common.submit")}</>
                                            ) : uploadingFiles ? (
                                                <><Loader className="w-4 h-4 animate-spin mr-2" /> Processing...</>
                                            ) : (
                                                editData ? t("common.update") : t("common.submit")
                                            )}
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

export default ComplainReplayModal;