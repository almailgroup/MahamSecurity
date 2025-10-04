"use client"
import { Button } from "@/components/ui/button"
import { type FC, useEffect, useMemo, useState } from "react"
import { useFormik, FormikProvider, ErrorMessage } from "formik"
import { useMutation, useQuery, useQueryClient } from "react-query"
import { toast } from "react-toastify"
import { Loader, X } from "lucide-react"
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react"
import { createZodValidator, handleApiError } from "@/lib/validation"
import { manualCreateAttendanceValidationSchema } from "@/validation/validations"
import type { AttendanceData } from "@/components/common/attendance/AttendanceListItem"
import { createManualAttendance, type CreateManualAttendancePayload } from "@/actions/attendanceAction"
import TimeInput from "@/components/ui/TimeInput"
import { getGuardList } from "@/actions/authAction"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { schedulingListApi } from "@/actions/schedulingAction"
import moment from "moment"
import { SingleDatePicker } from "@/components/ui/CustomDatePicker"
import { set } from "date-fns"
import { Input } from "@/components/ui/input"

interface Props {
    open: boolean
    close: () => void
    editData: AttendanceData | null
    t: (key: string) => string
    lng: string
}

const AttendanceCreateModal: FC<Props> = ({ open, close, editData, t, lng }) => {
    const queryClient = useQueryClient()
    const [btnLoading, setBtnLoading] = useState(false)
    const [selectedSchedule, setSelectedSchedule] = useState<any>(null)
    const schema = manualCreateAttendanceValidationSchema(t)

    // const { data: guardData, isFetching: guardFetching } = useQuery(
    //     useMemo(() => ["guard-list"], []),
    //     async () => {
    //         const response = await getGuardList({ isActive: "1" })
    //         return response?.data
    //     },
    //     {
    //         enabled: true,
    //         refetchOnWindowFocus: false,
    //     },
    // )

    useEffect(() => {
        console.log({ editData });

        if (editData?.guard?._id) {
            setFieldValue("guardName", editData?.guard?.name)
            const formattedSchedleName = `${editData?.site?.name || ""} (${editData?.shifting?.shiftName || ""} ${editData?.shifting?.startTime || ""} - ${editData?.shifting?.endTime || ""})` +
                `${editData?.schedule?.fromDate ? ` - ${moment(editData?.schedule.fromDate).format("DD/MM/YYYY")}` : ""}` +
                `${editData?.schedule?.toDate ? ` to ${moment(editData?.schedule.toDate).format("DD/MM/YYYY")}` : ""}`;

            setFieldValue("scheduleName", formattedSchedleName)
        }
    }, [editData])

    // useEffect(() => {
    //     if (guardData?._id) {
    //         setSelectedGuardId(guardData?._id)
    //     }
    // }, [guardData])

    // const { data: schedulingData, isFetching: schedulingIsFetching } = useQuery(
    //     useMemo(() => ["scheduling-list", selectedGuardId], [selectedGuardId]),
    //     async () => {
    //         if (selectedGuardId) {
    //             const response = await schedulingListApi({ guardId: selectedGuardId, isCancel: "1" })
    //             if (response?.status == 2) {
    //                 handleApiError(response)
    //             }
    //             return response?.data
    //         }
    //         return null
    //     },
    //     {
    //         enabled: !!selectedGuardId,
    //         refetchOnWindowFocus: false,
    //     },
    // )

    const { mutateAsync: createManualAttendanceApi } = useMutation(
        async (data: CreateManualAttendancePayload) => {
            return await createManualAttendance(data)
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
                    queryClient.invalidateQueries(["attendance-list"])
                }
                setBtnLoading(false)
            },
            onError: (error) => {
                setBtnLoading(false)
            },
        },
    )

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            guardId: editData?.guard?._id ?? "",
            schedulingId: editData?.schedule?._id ?? "",
            date: editData?.date ? moment(editData.date).format("YYYY-MM-DD") : "",
            checkInTime: "",
            checkOutTime: "",
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true)
            try {
                await createManualAttendanceApi(values)
            } catch (error) {
                setBtnLoading(false)
            }
        },
    })

    const handleClose = () => {
        close()
        resetForm()
        setBtnLoading(false)
        setSelectedSchedule(null) // Reset selected schedule
    }

    const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values, setFieldTouched } = formik

    // const handleGuardChange = (guardId: string) => {
    //     setSelectedGuardId(guardId)
    //     setFieldValue("guardId", guardId)
    //     setFieldError("guardId", "")
    //     setFieldTouched("guardId", false)
    //     setFieldValue("schedulingId", "") // Reset scheduling when guard changes
    //     setSelectedSchedule(null) // Reset selected schedule
    //     setFieldValue("date", "") // Reset date when guard changes
    //     setFieldValue("checkInTime", "") // Reset check-in time
    //     setFieldValue("checkOutTime", "") // Reset check-out time

    // }

    // const handleScheduleChange = (scheduleId: string) => {
    //     setFieldValue("schedulingId", scheduleId)
    //     setFieldError("schedulingId", "")
    //     setFieldTouched("schedulingId", false)
    //     const schedule = schedulingData?.find((s: any) => s._id === scheduleId)
    //     setSelectedSchedule(schedule)
    //     setFieldValue("date", "")
    //     setFieldValue("checkInTime", "")
    //     setFieldValue("checkOutTime", "")
    // }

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
                                <DialogTitle as="h3" className="text-lg font-semibold leading-none tracking-tight rtl:text-right">
                                    {t("attendance.create_attendance")}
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
                                            <label htmlFor="guardId" className="block text-sm font-medium mb-1">
                                                {t("scheduling.guard")}
                                            </label>
                                            <Input
                                                type="text"
                                                value={getFieldProps("guardName").value}
                                                placeholder={t("bank_details.enter_bonus")}
                                                disabled={true}
                                            />
                                            {/* <Select
                                                value={getFieldProps("guardId").value}
                                                onValueChange={handleGuardChange}
                                                disabled={editData?.guard?._id ? true : false}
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
                                            </Select> */}
                                            <ErrorMessage name="guardId" component="p" className="text-red-600 text-sm mt-1" />
                                        </div>

                                        <div>
                                            <label htmlFor="schedulingId" className="block text-sm font-medium mb-1">
                                                {t("attendance.schedule")}
                                            </label>

                                            <textarea
                                                value={getFieldProps("scheduleName").value}
                                                disabled={true}
                                                className="w-full px-3 py-2 rounded-md bg-lightPrimary-20 text-sm resize-none min-h-[50px] text-gray-400 dark:bg-primary/5 border"
                                                rows={2}
                                                style={{ wordWrap: 'break-word', whiteSpace: 'pre-wrap' }}
                                            />
                                            {/* <Select
                                                value={getFieldProps("schedulingId").value}
                                                onValueChange={handleScheduleChange}
                                                disabled={editData?.schedule?._id ? true : false}
                                            >
                                                <SelectTrigger className="input-class h-10 text-sm">
                                                    <SelectValue placeholder={t("attendance.select_schedule")} />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {!schedulingData || schedulingData.length === 0 ? (
                                                        <div className="px-3 py-2 text-sm text-muted-foreground">
                                                            {t("attendance.no_schedule_found")}
                                                        </div>
                                                    ) : (
                                                        schedulingData.map((schedule: any) => {
                                                            const start = moment(schedule?.shift?.startTime, "HH:mm").format("hh:mm A")
                                                            const end = moment(schedule?.shift?.endTime, "HH:mm").format("hh:mm A")

                                                            return (
                                                                <SelectItem key={schedule._id} value={schedule._id} className="text-sm">
                                                                    {schedule?.site?.name} ({schedule?.shift?.shiftName} {start} - {end})
                                                                    {schedule?.fromDate && ` - ${moment(schedule.fromDate).format("DD/MM/YYYY")}`}
                                                                    {schedule?.toDate && ` to ${moment(schedule.toDate).format("DD/MM/YYYY")}`}
                                                                </SelectItem>
                                                            )
                                                        })
                                                    )}
                                                </SelectContent>
                                            </Select> */}
                                            <ErrorMessage name="schedulingId" component="p" className="text-red-600 text-sm mt-1" />
                                        </div>

                                        <div>
                                            <label htmlFor="date" className="block text-sm font-medium mb-1">
                                                {t("attendance.date")}
                                            </label>
                                            <Input
                                                type="text"
                                                value={values.date ? moment(values.date, "YYYY-MM-DD").format("DD/MM/YYYY") : ""}
                                                placeholder={t("date_time_picker.placeholder")}
                                                disabled={true}
                                                readOnly
                                            />
                                            {/* <SingleDatePicker
                                                date={values.date ? moment(values.date).format("DD-MM-YYYY") : undefined}
                                                onDateChange={(date) => {
                                                    const formattedDate = date ? moment(date).format("YYYY-MM-DD") : ""
                                                    setFieldValue("date", formattedDate)
                                                }}
                                                placeholder={t("date_time_picker.placeholder")}
                                                minDate={selectedSchedule?.fromDate ? new Date(selectedSchedule.fromDate) : undefined}
                                                maxDate={selectedSchedule?.toDate ? new Date(selectedSchedule.toDate) : undefined}
                                                disabled={editData?.date ? true : false}
                                            /> */}
                                            <ErrorMessage name="date" component="p" className="text-red-600 text-sm mt-1" />
                                        </div>

                                        <div>
                                            <label htmlFor="checkInTime" className="block text-sm font-medium mb-1">
                                                {t("attendance.select_time")}<span className='text-red-600'>*</span>
                                            </label>
                                            <TimeInput
                                                // label={t("attendance.check_in_time")}
                                                value={values.checkInTime}
                                                onChange={(value) => setFieldValue("checkInTime", value)}
                                                placeholder={t("attendance.select_time")}
                                                t={t}
                                                lng={lng}
                                            />
                                            <ErrorMessage name="checkInTime" component="span" className="pt-1 text-red-600 text-sm" />
                                        </div>

                                        <div>
                                            <label htmlFor="checkOutTime" className="block text-sm font-medium mb-1">
                                                {t("attendance.select_time")}<span className='text-red-600'>*</span>
                                            </label>
                                            <TimeInput
                                                // label={t("attendance.check_out_time")}
                                                value={values.checkOutTime}
                                                onChange={(value) => setFieldValue("checkOutTime", value)}
                                                placeholder={t("attendance.select_time")}
                                                t={t}
                                                lng={lng}
                                            />
                                            <ErrorMessage name="checkOutTime" component="span" className="pt-1 text-red-600 text-sm" />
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
                </div>
            </Dialog>
        </>
    )
}
export default AttendanceCreateModal
