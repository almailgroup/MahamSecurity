"use client"

import type React from "react"
import { useEffect, useMemo, useState } from "react"
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react"
import { X, Timer, Loader } from "lucide-react"
import DateItem, { type LeaveDate } from "../pages/DateItem"
import { Button } from "@/components/ui/button"
import { useMutation, useQuery, useQueryClient } from "react-query"
import { applyLeave, type ApplyLeavePayload, type LeavePayload } from "@/actions/leaveAction"
import { createZodValidator, handleApiError } from "@/lib/validation"
import { toast } from "react-toastify"
import { useFormik, FormikProvider, ErrorMessage } from "formik"
import { getGuardList } from "@/actions/authAction"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { getLeaveSetting } from "@/actions/profileAction"
import { Textarea } from "@/components/ui/textarea"
import { SingleDatePicker } from "@/components/ui/CustomDatePicker"
import { format, eachDayOfInterval, isValid } from "date-fns"
import { applyLeaveValidationSchema } from "@/validation/validations"
import Image from "next/image"
import { uploadMultipleFiles } from "@/helpers/uploadImageHelper"
import IconPdf from "@/components/icons/IconPdf"
import { usePathname, useRouter } from "next/navigation"
import moment from "moment"
import { AdvanceDatePicker } from "@/components/ui/AdvanceDatePicker"
import FileUploader from "@/components/ui/FileUploader"
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL

type ApplyLeaveModalProps = {
    open: boolean
    close: () => void
    editData: LeavePayload | null
    t: TranslationFunction
}

const ApplyLeaveModal: React.FC<ApplyLeaveModalProps> = ({ open, close, editData, t }) => {
    const queryClient = useQueryClient()
    const [loading, setLoading] = useState(false)
    const [status, setStatus] = useState<"Fullday" | "Custom">("Fullday")
    const [daysDifference, setDaysDifference] = useState<number>(0)
    const [leaveData, setLeaveData] = useState<LeaveDate[]>([])
    const [btnLoading, setBtnLoading] = useState(false)
    const [selectedGuardId, setSelectedGuardId] = useState<string>("")
    const [fromDate, setFromDate] = useState<Date | undefined>(undefined)
    const [toDate, setToDate] = useState<Date | undefined>(undefined)
    const [dateRange, setDateRange] = useState<string[]>([])
    const [isInitialized, setIsInitialized] = useState(false)
    const pathname = usePathname()
    const router = useRouter()

    const isImage = (filename: string) =>
        [".jpeg", ".jpg", ".png", ".gif", ".webp"].some((ext) => filename?.toLowerCase().endsWith(ext))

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

    useEffect(() => {
        if (editData?.userId?._id) {
            setSelectedGuardId(editData?.userId?._id)
        }
    }, [editData])

    useEffect(() => {
        if (guardData?._id && !editData) {
            setSelectedGuardId(guardData?._id)
        }
    }, [guardData, editData])

    const { data: leaveSettingData, isFetching } = useQuery(
        useMemo(() => ["getLeaveSettingData", selectedGuardId], [selectedGuardId]),
        async () => {
            if (selectedGuardId) {
                const isPermission = true
                const response = await getLeaveSetting({ guardId: selectedGuardId, isPermission: isPermission })
                if (response?.status == 2) {
                    handleApiError(response)
                }
                return response?.data
            }
            return null
        },
        {
            enabled: !!selectedGuardId,
            refetchOnWindowFocus: false,
        },
    )

    // Initialize form with edit data
    useEffect(() => {
        if (editData && open && !isInitialized) {
            // Set form values from editData
            setFieldValue("guardId", editData.userId?._id || "")
            setFieldValue("leaveType", String(editData.leaveType || ""))
            setFieldValue("reason", editData.reason || "")

            if (editData.leaveDate && editData.leaveDate.length > 0) {
                // Set leave data first
                setLeaveData(editData.leaveDate)

                // Set date range from leaveDate
                const dates = editData.leaveDate.map((item) => item.date).sort()
                const dateStrings = dates
                setDateRange(dateStrings)
                setFromDate(new Date(dates[0]))
                setToDate(new Date(dates[dates.length - 1]))

                // Determine if it's fullday or custom
                const hasCustomDuration = editData.leaveDate.some((item) => item.durationType !== 3)
                setStatus(hasCustomDuration ? "Custom" : "Fullday")

                // Calculate days difference from editData - FIXED CALCULATION
                const totalDays = editData.leaveDate.reduce((total, item) => {
                    if (item.durationType === 3) return total + 1 // Full day
                    if (item.durationType === 1) return total + 0.5 // First half
                    if (item.durationType === 2) return total + 0.5 // Second half
                    return total // Default case
                }, 0)

                setDaysDifference(totalDays)
            }
            setIsInitialized(true)
        } else if (!editData && open) {
            // Reset for new leave application
            setIsInitialized(false)
        }
    }, [editData, open, isInitialized])

    // Generate date range when from and to dates change
    useEffect(() => {
        if (fromDate && toDate && isValid(fromDate) && isValid(toDate)) {
            if (fromDate <= toDate) {
                const dates = eachDayOfInterval({ start: fromDate, end: toDate })
                const dateStrings = dates.map((date) => format(date, "yyyy-MM-dd"))
                setDateRange(dateStrings)

                // Update form fields
                setFieldValue("fromDate", format(fromDate, "yyyy-MM-dd"))
                setFieldValue("toDate", format(toDate, "yyyy-MM-dd"))

                // If Full day mode, automatically set all dates to durationType 3
                if (status === "Fullday") {
                    const fullDayLeaveData = dateStrings.map((date) => ({
                        date,
                        durationType: 3,
                    }))
                    setLeaveData(fullDayLeaveData)
                    setDaysDifference(dateStrings.length)
                } else {
                    // For Custom mode, preserve existing durations or set to full day for new dates
                    const newLeaveData = dateStrings.map((date) => {
                        const existingData = leaveData.find((item) => item.date === date)
                        return existingData || { date, durationType: 3 }
                    })
                    setLeaveData(newLeaveData)

                    // Recalculate days difference for custom mode
                    const totalDays = newLeaveData.reduce((total, item) => {
                        if (item.durationType === 3) return total + 1
                        if (item.durationType === 1 || item.durationType === 2) return total + 0.5
                        return total
                    }, 0)
                    setDaysDifference(totalDays)
                }
            } else {
                // Clear toDate if fromDate > toDate
                setToDate(undefined)
                setFieldValue("toDate", "")
                setDateRange([])
                setLeaveData([])
                setDaysDifference(0)
            }
        } else if (fromDate && !toDate) {
            // Only fromDate is set
            setDateRange([])
            setLeaveData([])
            setDaysDifference(0)
        } else if (!fromDate && !toDate) {
            // Both dates cleared
            setDateRange([])
            setLeaveData([])
            setDaysDifference(0)
        }
    }, [fromDate, toDate, status])

    // Handle status change between Fullday and Custom
    useEffect(() => {
        if (dateRange.length > 0) {
            if (status === "Fullday") {
                const fullDayLeaveData = dateRange.map((date) => ({
                    date,
                    durationType: 3,
                }))
                setLeaveData(fullDayLeaveData)
                setDaysDifference(dateRange.length)
            } else {
                // For Custom mode, preserve existing data or set default
                const customLeaveData = dateRange.map((date) => {
                    const existingData = leaveData.find((item) => item.date === date)
                    return existingData || { date, durationType: 3 }
                })
                setLeaveData(customLeaveData)

                // Recalculate days difference for custom mode
                const totalDays = customLeaveData.reduce((total, item) => {
                    if (item.durationType === 3) return total + 1
                    if (item.durationType === 1 || item.durationType === 2) return total + 0.5
                    return total
                }, 0)
                setDaysDifference(totalDays)
            }
        }
    }, [status, dateRange])

    // Clear leave type if it becomes invalid due to insufficient days
    useEffect(() => {
        const currentLeaveType = values.leaveType
        if (currentLeaveType && daysDifference > 0 && leaveSettingData?.remaining) {
            let shouldClear = false

            switch (currentLeaveType) {
                case "1": // Paid
                    shouldClear = daysDifference > (leaveSettingData?.remaining.annualPaidLeave || 0)
                    break
                case "3": // Comp-Off
                    shouldClear = daysDifference > (leaveSettingData?.remaining.annualCompOffsLeave || 0)
                    break
                case "4": // Floater
                    shouldClear = daysDifference > (leaveSettingData?.remaining.annualFloaterLeave || 0)
                    break
            }

            if (shouldClear) {
                setFieldValue("leaveType", "")
            }
        }
    }, [daysDifference, leaveSettingData?.remaining])

    const { mutateAsync: applyLeaveApi } = useMutation(
        async (data: ApplyLeavePayload) => {
            return await applyLeave(data)
        },
        {
            onSuccess: (data) => {
                const errorStatus = data?.status
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError)
                } else {
                    const message = data?.message
                    toast.success(message)
                    handleClose()

                    // Check if current route is leave/details
                    if (pathname?.includes("/leave/details")) {
                        router.push("/leave")
                    } else {
                        queryClient.invalidateQueries(["leave-list"])
                    }
                }
                setBtnLoading(false)
            },
            onError: (error) => {
                setBtnLoading(false)
            },
        },
    )

    const schema = applyLeaveValidationSchema(t)
    const formik = useFormik({
        enableReinitialize: false,
        initialValues: {
            _id: editData?._id ?? "",
            guardId: editData?.userId?._id || selectedGuardId || "",
            leaveType: editData?.leaveType ? String(editData.leaveType) : "",
            reason: editData?.reason || "",
            leaveDate: leaveData,
            attachments: editData?.documents || [],
            removeAttachments: [],
            fromDate: editData?.leaveDate?.[0]?.date || "",
            toDate: editData?.leaveDate?.[editData.leaveDate.length - 1]?.date || "",
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true)
            try {
                setBtnLoading(true)

                let uploadedFileObjects: any = []

                // Filter new files - strictly ensure file is a File instance
                const newFiles = values.attachments.filter((item: any) => item.file && item.file instanceof File)

                const filesToUpload = newFiles.map((item: any) => item.file)

                if (filesToUpload.length > 0) {
                    try {
                        const uploadedFiles = await uploadMultipleFiles(filesToUpload, "document")

                        const uploadedFileData = uploadedFiles.map((uploaded: any, index: number) => ({
                            name: filesToUpload[index].name,
                            size: filesToUpload[index].size,
                            type: filesToUpload[index].type,
                            path: uploaded.path,
                            thumbnail: null,
                        }))

                        uploadedFileObjects = [...uploadedFileObjects, ...uploadedFileData]
                    } catch (uploadError: any) {
                        toast.error(uploadError.message || "Failed to upload files.")
                        setBtnLoading(false)
                        return
                    }
                }

                const payload: any = {
                    ...values,
                    leaveType: Number(values.leaveType),
                    leaveDate: leaveData,
                    guardId: values.guardId || selectedGuardId,
                    attachments: [...uploadedFileObjects],
                }
                await applyLeaveApi(payload)
            } catch (error) {
                setBtnLoading(false)
            }
        },
    })

    useEffect(() => {
        if (editData?.documents && editData?.documents.length > 0) {
            const formattedImages = editData?.documents.map((doc: any) => {
                const imagePath = `${BASE_URL}/${doc.fileUrl}`
                return {
                    path: imagePath,
                    name: doc.name,
                    _id: doc._id,
                }
            })

            formik.setFieldValue("attachments", formattedImages)
        }
    }, [editData])

    const handleFileChange = async (files: File[]) => {
        if (files.length === 0) return;
        const selectedFiles = formik.values.attachments || [];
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
            file, // include actual File object here for uploading
            name: file.name,
            size: file.size,
            type: file.type,
            path: URL.createObjectURL(file), // only for preview
            thumbnail: null,
        }))

        formik.setFieldValue("attachments", [...(formik.values.attachments || []), ...uploadedDocs])
    }

    const handleRemoveImage = (removeIndex: number) => {
        const removedItem: any = formik.values.attachments[removeIndex]

        if (removedItem && removedItem._id) {
            // Append the _id of removed image to removeDocument array
            const updatedRemoveDocs = [...(formik.values.removeAttachments || []), removedItem._id]
            formik.setFieldValue("removeAttachments", updatedRemoveDocs)
        }

        // Remove from attachments array
        const updatedDocs = formik.values.attachments.filter((_: any, i: number) => i !== removeIndex)

        formik.setFieldValue("attachments", updatedDocs)
    }

    const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values, setFieldTouched } = formik

    const handleClose = () => {
        close()
        resetForm()
        setBtnLoading(false)
        setFromDate(undefined)
        setToDate(undefined)
        setDateRange([])
        setLeaveData([])
        setDaysDifference(0)
        setStatus("Fullday")
        setIsInitialized(false)
    }

    // Handle fromDate change with validation
    const handleFromDateChange = (value: Date | undefined) => {
        setFromDate(value)

        // If fromDate is greater than toDate, clear toDate
        if (value && toDate && value > toDate) {
            setToDate(undefined)
            setFieldValue("toDate", "")
        }

        // Update form field
        setFieldValue("fromDate", value ? format(value, "yyyy-MM-dd") : "")
        setFieldTouched("fromDate", true)
    }

    // Handle toDate change
    const handleToDateChange = (value: Date | undefined) => {
        setToDate(value)
        setFieldValue("toDate", value ? format(value, "yyyy-MM-dd") : "")
        setFieldTouched("toDate", true)
    }

    const selectedGuardData = useMemo(() => {
        if (Array.isArray(guardData)) {
            return guardData.find((guard: any) => guard._id === selectedGuardId)
        } else if (guardData && guardData._id === selectedGuardId) {
            return guardData
        }
        return null
    }, [guardData, selectedGuardId])

    return (
        <Dialog open={open} as="div" className="relative z-20 focus:outline-none !top-10" onClose={handleClose}>
            <DialogBackdrop className="fixed inset-0 bg-black/60" />
            <div className="fixed inset-0 z-10 w-screen overflow-y-auto bg-black/40 p-4">
                <div className="flex min-h-full items-center justify-center">
                    <DialogPanel className="w-full max-w-xl rounded-xl bg-white dark:bg-sidebar backdrop-blur-2xl relative">
                        <DialogTitle
                            as="h3"
                            className="text-base rounded-t-xl font-medium text-dark bg-forground px-4 py-2 flex justify-between border-b border-primary/50"
                        >
                            <p className="text-xl text-primary font-semibold py-1 px-1">
                                {editData ? t("leave.edit_leave") : t("leave.apply_leave")}
                            </p>
                            <Button
                                onClick={handleClose}
                                variant={"outline"}
                                className="absolute right-4 top-4 mt-0 w-5 h-5 p-0 rounded-lg"
                            >
                                <X className="h-3 w-3" />
                            </Button>
                        </DialogTitle>
                        <div>
                            <FormikProvider value={formik}>
                                <form onSubmit={handleSubmit}>
                                    <div className="p-4 max-h-[500px] overflow-y-auto overflow-x-visible">
                                        <div className="mb-3">
                                            <label htmlFor="guardId" className="block text-sm font-medium mb-1">
                                                {t("scheduling.guard")}<span className='text-red-600'>*</span>
                                            </label>
                                            <Select
                                                value={getFieldProps("guardId").value}
                                                onValueChange={(value) => {
                                                    setFieldValue("guardId", value)
                                                    setSelectedGuardId(value)
                                                }}
                                                disabled={!!editData}
                                            >
                                                <SelectTrigger className="input-class h-10 text-sm">
                                                    <SelectValue placeholder={t("scheduling.select_guard")} />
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

                                        <div className="w-full flex items-center justify-between bg-[#fbfbff] dark:bg-secondary gap-2.5 sm:gap-4 border rounded-lg p-2 mb-2.5 relative z-50">
                                            <div className="flex items-start flex-col relative">
                                                <label className="text-sm text-gray-500 mb-1">{t("leave.from")}<span className='text-red-600'>*</span></label>
                                                <AdvanceDatePicker
                                                    // date={fromDate ? moment(fromDate).format("DD-MM-YYYY") : ""}
                                                    date={fromDate ? moment(fromDate).toDate() : undefined}
                                                    onDateChange={handleFromDateChange}
                                                    placeholder={t("leave.select_date")}
                                                    // minDate={moment().startOf("day").toDate()}
                                                    minDate={moment(selectedGuardData?.guard?.joinDate).startOf("day").toDate()}
                                                />
                                                <ErrorMessage name="fromDate" component="p" className="text-red-600 text-sm mt-1" />
                                            </div>
                                            <p className="bg-[#EAECF0] dark:bg-primary/60 text-xs py-1 px-1.5 rounded-md inline-block flex-shrink-0">
                                                {daysDifference} {t("leave.days")}
                                            </p>
                                            <div className="flex items-end flex-col relative">
                                                <label className="text-sm text-gray-500 mb-1">{t("leave.to")}<span className='text-red-600'>*</span></label>
                                                <AdvanceDatePicker
                                                    // date={toDate ? moment(toDate).format("DD-MM-YYYY") : ""}
                                                    date={toDate ? moment(toDate).toDate() : undefined}
                                                    onDateChange={handleToDateChange}
                                                    placeholder={t("leave.select_date")}
                                                    minDate={
                                                        fromDate ? moment(fromDate, "DD-MM-YYYY").toDate() : moment().startOf("day").toDate()
                                                    }
                                                />
                                                <ErrorMessage name="toDate" component="p" className="text-red-600 text-sm mt-1" />
                                            </div>
                                        </div>

                                        <div className="mb-3">
                                            <label htmlFor="leaveType" className="block text-sm font-medium mb-1">
                                                {t("leave.leave_type_title")}<span className='text-red-600'>*</span>
                                            </label>
                                            <Select
                                                value={String(getFieldProps("leaveType").value)}
                                                onValueChange={(value) => {
                                                    setFieldValue("leaveType", value);
                                                    setFieldTouched("leaveType", true);
                                                }}
                                                disabled={!selectedGuardId}
                                            >
                                                <SelectTrigger className="input-class h-10 text-sm">
                                                    <SelectValue placeholder={t("leave.select_leave_type")} />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {/* PAID LEAVE */}
                                                    <SelectItem
                                                        value="1"
                                                        disabled={
                                                            leaveSettingData?.remaining?.annualPaidLeave === 0 ||
                                                            (leaveSettingData?.remaining?.annualPaidLeave &&
                                                                daysDifference > leaveSettingData.remaining.annualPaidLeave)
                                                        }
                                                    >
                                                        {t("leave.type.paid")} (
                                                        {leaveSettingData?.remaining?.annualPaidLeave === 0
                                                            ? t("leave.not_available")
                                                            : daysDifference > (leaveSettingData?.remaining?.annualPaidLeave || 0)
                                                                ? t("leave.insufficient_days", { count: leaveSettingData?.remaining?.annualPaidLeave })
                                                                : t("leave.days_available", { count: leaveSettingData?.remaining?.annualPaidLeave })}
                                                        )
                                                    </SelectItem>

                                                    {/* UNPAID LEAVE */}
                                                    <SelectItem value="2">
                                                        {t("leave.type.unpaid")} ({t("leave.unlimited_days")})
                                                    </SelectItem>

                                                    {/* COMP OFFS */}
                                                    <SelectItem
                                                        value="3"
                                                        disabled={
                                                            leaveSettingData?.remaining?.annualCompOffsLeave === 0 ||
                                                            (leaveSettingData?.remaining?.annualCompOffsLeave &&
                                                                daysDifference > leaveSettingData.remaining.annualCompOffsLeave)
                                                        }
                                                    >
                                                        {t("leave.type.comp_offs")} (
                                                        {leaveSettingData?.remaining?.annualCompOffsLeave === 0
                                                            ? t("leave.not_available")
                                                            : daysDifference > (leaveSettingData?.remaining?.annualCompOffsLeave || 0)
                                                                ? t("leave.insufficient_days", { count: leaveSettingData?.remaining?.annualCompOffsLeave })
                                                                : t("leave.days_available", { count: leaveSettingData?.remaining?.annualCompOffsLeave })}
                                                        )
                                                    </SelectItem>

                                                    {/* FLOATER LEAVE */}
                                                    <SelectItem
                                                        value="4"
                                                        disabled={
                                                            leaveSettingData?.remaining?.annualFloaterLeave === 0 ||
                                                            (leaveSettingData?.remaining?.annualFloaterLeave &&
                                                                daysDifference > leaveSettingData.remaining.annualFloaterLeave)
                                                        }
                                                    >
                                                        {t("leave.type.floater")} (
                                                        {leaveSettingData?.remaining?.annualFloaterLeave === 0
                                                            ? t("leave.not_available")
                                                            : daysDifference > (leaveSettingData?.remaining?.annualFloaterLeave || 0)
                                                                ? t("leave.insufficient_days", { count: leaveSettingData?.remaining?.annualFloaterLeave })
                                                                : t("leave.days_available", { count: leaveSettingData?.remaining?.annualFloaterLeave })}
                                                        )
                                                    </SelectItem>
                                                </SelectContent>
                                            </Select>

                                            <ErrorMessage name="leaveType" component="p" className="text-red-600 text-sm mt-1" />
                                        </div>

                                        <div className="mb-2.5">
                                            <div className="bg-[#EAECF0] dark:bg-secondary rounded-md inline-flex gap-1 p-1">
                                                <Button
                                                    type="button"
                                                    className={`p-1 px-3 border rounded text-sm h-auto text-gray-500 hover:text-white shadow-none ${status === "Fullday" ? "bg-primary/50 dark:bg-primary/60 dark:text-white" : "bg-transparent"}`}
                                                    onClick={() => setStatus("Fullday")}
                                                >
                                                    {t("leave.full_days")}
                                                </Button>
                                                <Button
                                                    type="button"
                                                    className={`p-1 px-3 border rounded text-sm h-auto text-gray-500 hover:text-white shadow-none ${status === "Custom" ? "bg-primary/50 dark:bg-primary/60 dark:text-white" : "bg-transparent"}`}
                                                    onClick={() => setStatus("Custom")}
                                                >
                                                    {t("leave.custom")}
                                                </Button>
                                            </div>
                                            <div className="mt-1.5">
                                                {status === "Custom" && dateRange.length > 0 && (
                                                    <DateItem
                                                        dates={dateRange}
                                                        leaveData={leaveData}
                                                        setLeaveData={setLeaveData}
                                                        setDaysDifference={setDaysDifference}
                                                        editData={editData?.leaveDate || null}
                                                        isEditMode={!!editData}
                                                    />
                                                )}
                                                <div className="flex items-center gap-1 pt-1.5">
                                                    <span>
                                                        <Timer className="h-5 w-5 text-gray-500" />
                                                    </span>
                                                    <p className="text-sm text-gray-500">
                                                        {t("leave.requesting_days", { count: daysDifference })}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="mb-3">
                                            <label htmlFor="reason" className="block text-sm font-medium mb-1">
                                                {t("leave.reason")}<span className='text-red-600'>*</span>
                                            </label>
                                            <Textarea
                                                id="reason"
                                                placeholder={t("leave.enter_reasons")}
                                                rows={4}
                                                {...getFieldProps("reason")}
                                                className="w-full p-2 border border-border rounded-md"
                                            />
                                            <ErrorMessage name="reason" component="p" className="text-red-600 text-sm mt-1" />
                                        </div>

                                        {/* File Upload */}
                                        <div className="mt-4">
                                            <label className="block text-sm">{t("leave.upload_file")}</label>
                                            {/* <input type="file" accept="image/*,.pdf" multiple onChange={handleFileChange} /> */}
                                            <FileUploader
                                                onChange={handleFileChange}
                                                multiple
                                                maxFiles={5}
                                                accept="image/*,.pdf"
                                                className="my-custom-class"
                                                selectedFiles={values.attachments
                                                    .filter((file: any) => file?.file instanceof File)
                                                    .map((doc: any) => doc.file)} // Extract the File objects
                                                selectFileText={t("common.select_image")}
                                                selectedFilesText={t("common.image_selected")}
                                                fileTypeText={t("common.support_img_pdf_file_types")}
                                            />

                                            <div className="flex flex-wrap mt-3 gap-2">
                                                {formik.values.attachments.map((file: any, index: number) => (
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
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="px-4 py-2 border-t border-primary/50 flex items-center justify-end gap-2">
                                        <Button size={"sm"} variant="outline" type="button" onClick={handleClose}>
                                            {t("leave.cancel")}
                                        </Button>
                                        <Button type="submit" size={"sm"} disabled={btnLoading}>
                                            {btnLoading ? (
                                                <Loader className="w-4 h-4 animate-spin" />
                                            ) : editData ? (
                                                t("common.update")
                                            ) : (
                                                t("common.submit")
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
    )
}

export default ApplyLeaveModal
