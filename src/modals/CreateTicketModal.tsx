"use client"
import { Button } from "@/components/ui/button"
import type React from "react"
import { Input } from "@/components/ui/input"
import { type FC, useState } from "react"
import { useFormik, FormikProvider, ErrorMessage } from "formik"
import { useMutation, useQueryClient } from "react-query"
import { toast } from "react-toastify"
import { Loader, X } from "lucide-react"
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react"
import { createZodValidator, handleApiError } from "@/lib/validation"
import "react-time-picker/dist/TimePicker.css"
import { Textarea } from "@/components/ui/textarea"
import { CreateTicketValidationSchema } from "@/validation/validations"
import { createSupportTicket, type CreateTicketPayload } from "@/actions/supportTicketAction"
import Image from "next/image"
import IconPdf from "@/components/icons/IconPdf"
import { uploadMultipleFiles } from "@/helpers/uploadImageHelper"
import FileUploader from "@/components/ui/FileUploader"

interface Props {
    open: boolean
    close: () => void
    t: (key: string) => string
}

const CreateTicketModal: FC<Props> = ({ open, close, t }) => {
    const queryClient = useQueryClient()
    const [btnLoading, setBtnLoading] = useState(false)
    const schema = CreateTicketValidationSchema(t)

    const isImage = (filename: string) =>
        [".jpeg", ".jpg", ".png", ".gif", ".webp"].some((ext) => filename?.toLowerCase().endsWith(ext))
    const isPDF = (filename: string) =>
        [".pdf"].some((ext) => filename?.toLowerCase().endsWith(ext))

    const isVideo = (filename: string) =>
        [".mp4", ".mov", ".avi", ".mkv", ".webm"].some((ext) =>
            filename?.toLowerCase().endsWith(ext),
        )

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            subject: "",
            msgType: 1,
            message: "",
            mediaMessage: [],
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true)
            try {
                let uploadedFilePaths: string[] = []
                // Handle file uploads if any
                if (values.mediaMessage && values.mediaMessage.length > 0) {
                    const filesToUpload = values.mediaMessage.map((item: any) => item.file)
                    try {
                        const uploadedFiles = await uploadMultipleFiles(filesToUpload, "support")
                        uploadedFilePaths = uploadedFiles.map((uploaded: any) => uploaded.path)
                    } catch (uploadError: any) {
                        toast.error(uploadError.message || "Failed to upload files.")
                        setBtnLoading(false)
                        return
                    }
                }

                let msgType = 1 // Default to text
                if (uploadedFilePaths.length > 0) {
                    // Check the first file to determine the message type
                    const firstFile = uploadedFilePaths[0]
                    if (firstFile) {
                        if (isImage(firstFile)) {
                            msgType = 2
                        } else if (isVideo(firstFile)) {
                            msgType = 3
                        } else if (isPDF(firstFile)) {
                            msgType = 4
                        }
                    }
                }

                // Create the final payload
                const payload: CreateTicketPayload = {
                    subject: values.subject,
                    msgType: msgType,
                    message: values.message,
                    mediaMessage: uploadedFilePaths, // Send as array of strings
                }

                await createTicketApi(payload)
            } catch (error) {
                toast.error("An error occurred while creating the ticket.")
                setBtnLoading(false)
            }
        },
    })

    const { mutateAsync: createTicketApi } = useMutation(
        async (data: CreateTicketPayload) => {
            const result = await createSupportTicket(data)
            return result
        },
        {
            onSuccess: (data) => {
                const errorStatus = data?.status
                if (errorStatus === 2) {
                    handleApiError(data?.error, formik.setFieldError)
                } else {
                    const message = data?.message
                    toast.success(message)
                    handleClose()
                    queryClient.invalidateQueries(["admin-ticket-list"])
                    queryClient.invalidateQueries(["company-site-ticket-list"])
                }
                setBtnLoading(false)
            },
            onError: (error) => {
                toast.error("Failed to create ticket. Please try again.")
                setBtnLoading(false)
            },
        },
    )

    const handleClose = () => {
        close()
        formik.resetForm()
        setBtnLoading(false)
    }

    const handleFileChange = async (files: File[]) => {
        if (files.length === 0) return;
        const selectedFiles = formik.values.mediaMessage || []
        const allowedTypes = ["application/pdf", "image/jpeg", "image/jpg", "image/png", "image/webp"]

        if (files.length + selectedFiles.length > 5) {
            toast.error(t("leave.max_file_limit"));
            return;
        }

        const hasInvalidType = files.some(file => !allowedTypes.includes(file.type));
        if (hasInvalidType) {
            toast.error(t("leave.invalid_file_type"));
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
            file, // Actual File object for uploading
            name: file.name,
            size: file.size,
            type: file.type,
            path: URL.createObjectURL(file), // For preview only
            thumbnail: null,
        }))

        formik.setFieldValue("mediaMessage", [...selectedFiles, ...uploadedDocs])
    }

    const handleRemoveImage = (index: number) => {
        const updatedImages = [...formik.values.mediaMessage]
        updatedImages.splice(index, 1)
        formik.setFieldValue("mediaMessage", updatedImages)
    }

    const { handleSubmit, resetForm, getFieldProps, setFieldError, values } = formik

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
                            <div className="flex space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                                <DialogTitle as="h3" className="text-lg font-semibold leading-none tracking-tight rtl:text-right">
                                    {t("ticket.ticket_create")}
                                </DialogTitle>

                                <Button
                                    onClick={close}
                                    variant={"outline"}
                                    className="absolute end-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg"
                                >
                                    <X className="h-3 w-3" />
                                </Button>
                            </div>
                            <div className="dialog-body">
                                <FormikProvider value={formik}>
                                    <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
                                        <div>
                                            <label htmlFor="subject" className="block text-sm font-medium">
                                                {t("ticket.subject")}<span className='text-red-600'>*</span>
                                            </label>
                                            <Input
                                                id="subject"
                                                type="text"
                                                placeholder={t("ticket.enter_subject")}
                                                // labelText={t("ticket.subject")}
                                                {...getFieldProps("subject")}
                                                onKeyDown={(e) => {
                                                    const allowedRegex = /^[a-zA-Z0-9 ]$/;
                                                    if (
                                                        // allow control keys
                                                        e.key.length === 1 &&
                                                        !allowedRegex.test(e.key)
                                                    ) {
                                                        e.preventDefault();
                                                    }
                                                }}
                                            />
                                            <ErrorMessage name="subject" component="span" className="pt-1 text-red-600 text-sm" />
                                        </div>

                                        <div>
                                            <label htmlFor="message" className="block text-sm font-medium mb-2">
                                                {t("ticket.write_msg")}<span className='text-red-600'>*</span>
                                            </label>
                                            <Textarea
                                                id="message"
                                                placeholder={t("ticket.enter_msg")}
                                                rows={4}
                                                {...getFieldProps("message")}
                                                className="w-full p-2 border border-border rounded-md"
                                            />
                                            <ErrorMessage name="message" component="span" className="pt-1 text-red-600 text-sm" />
                                        </div>

                                        <div className="mt-4">
                                            <label className="block text-sm">{t("leave.upload_file")}</label>
                                            {/* <input type="file" accept="image/*,.pdf" multiple onChange={handleFileChange} /> */}

                                            <FileUploader
                                                onChange={handleFileChange}
                                                multiple
                                                maxFiles={5}
                                                accept="image/*,.pdf"
                                                className="my-custom-class"
                                                selectedFiles={values.mediaMessage
                                                    .filter((file: any) => file?.file instanceof File)
                                                    .map((doc: any) => doc.file)} // Extract the File objects
                                                selectFileText={t("common.select_image")}
                                                selectedFilesText={t("common.image_selected")}
                                                fileTypeText={t("common.support_img_pdf_file_types")}
                                            />

                                            <div className="flex flex-wrap mt-3 gap-2">
                                                {formik.values.mediaMessage.map((file: any, index: number) => (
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
                                            <Button
                                                type="submit"
                                                disabled={btnLoading}
                                                className="w-full"
                                            >
                                                {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("site.submit")}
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
    )
}

export default CreateTicketModal
