"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FC, useState, useMemo, useEffect, useRef } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader, X } from "lucide-react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { createZodValidator, handleApiError } from "@/lib/validation";
import 'react-time-picker/dist/TimePicker.css';
import { Textarea } from "@/components/ui/textarea";
import { ComplainReplyValidationSchema, ComplainValidationSchema } from "@/validation/validations";
import { ComplainPayload, ReplyComplainPayload, replyComplainStatus } from "@/actions/complainAction";
import { uploadMultipleFiles } from "@/helpers/uploadImageHelper";
import Image from "next/image";
import IconPdf from "@/components/icons/IconPdf";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePathname, useRouter } from "next/navigation";
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL


interface Props {
    open: boolean;
    close: () => void;
    editData: ComplainPayload | null;
    t: (key: string) => string
}

const ComplainReplayModal: FC<Props> = ({
    open,
    close,
    editData, t
}) => {

    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const pathname = usePathname()
    const router = useRouter()

    const isImage = (filename: string) =>
        [".jpeg", ".jpg", ".png", ".gif", ".webp"].some((ext) => filename?.toLowerCase().endsWith(ext))
    const schema = ComplainReplyValidationSchema(t);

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
                        router.push("/complain")
                    } else {
                        queryClient.invalidateQueries(["complain-list"])
                    }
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
                            thumbnail: null,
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
                const imagePath = `${BASE_URL}/${doc.fileUrl}`
                return {
                    path: imagePath,
                    name: doc.name,
                    _id: doc._id,
                }
            })

            formik.setFieldValue("replyDocument", formattedImages)
        }
    }, [editData])

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        const selectedFiles = formik.values.replyDocument || [];
        const allowedTypes = [
            "application/pdf",
            "image/jpeg",
            "image/jpg",
            "image/png",
            "image/webp",
        ]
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

        const uploadedDocs = files.map((file: File) => ({
            file, // include actual File object here for uploading
            name: file.name,
            size: file.size,
            type: file.type,
            path: URL.createObjectURL(file), // only for preview
            thumbnail: null,
        }))

        formik.setFieldValue("replyDocument", [...(formik.values.replyDocument || []), ...uploadedDocs])
    }

    const handleRemoveImage = (removeIndex: number) => {
        const removedItem: any = formik.values.replyDocument[removeIndex]

        if (removedItem && removedItem._id) {
            // Append the _id of removed image to removeDocument array
            const updatedRemoveDocs = [...(formik.values.removereplyDocument || []), removedItem._id]
            formik.setFieldValue("removereplyDocument", updatedRemoveDocs)
        }

        // Remove from replyDocument array
        const updatedDocs = formik.values.replyDocument.filter((_: any, i: number) => i !== removeIndex)

        formik.setFieldValue("replyDocument", updatedDocs)
    }



    const handleClose = () => {
        close();
        resetForm();
        setBtnLoading(false);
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
                                    {t("complain.reply_complain")}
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
                                                {t("general_module.status")}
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
                                                {t("complain.reply")}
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

                                        {/* File Upload */}
                                        <div className="mt-4">
                                            <label className="block text-sm">{t("leave.upload_file")}</label>
                                            <input type="file" accept="image/*,.pdf" multiple onChange={handleFileChange} />

                                            <div className="flex flex-wrap mt-3 gap-2">
                                                {formik.values.replyDocument.map((file: any, index: number) => (
                                                    <div key={index} className="relative w-24 h-24 border rounded-lg bg-gray-50 dark:bg-gray-800">
                                                        {isImage(file.name) ? (
                                                            <Image
                                                                src={file.path || "/placeholder.svg"}
                                                                alt={`preview-${index}`}
                                                                className="object-cover w-full h-full rounded-lg"
                                                                fill
                                                                sizes="96px"
                                                            />
                                                        ) : (
                                                            <div className="flex flex-col items-center justify-center h-full p-2">
                                                                <IconPdf className="w-100" />
                                                            </div>
                                                        )}

                                                        {/* Remove button */}
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRemoveImage(index)}
                                                            className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 shadow-md hover:bg-red-600 transition-colors"
                                                        >
                                                            <X className="w-3 h-3" />
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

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
export default ComplainReplayModal;