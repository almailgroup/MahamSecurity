"use client";
import { Button } from "@/components/ui/button";
import { FC, useState } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader, X } from "lucide-react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { manualClockInUpdateValidationSchema } from "@/validation/validations";
import { AttendanceData } from "@/components/common/attendance/AttendanceListItem";
import { updateManualAttendance, UpdateManualAttendancePayload } from "@/actions/attendanceAction";
import TimeInput from "@/components/ui/TimeInput";
import moment from "moment";
import { convertToEnglishNumerals } from "@/utils/numeralUtils";

interface Props {
    open: boolean;
    close: () => void;
    editData: AttendanceData | null;
    t: (key: string) => string
    lng: string
}

const AttendanceUpdateModal: FC<Props> = ({
    open,
    close,
    editData, t, lng
}) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const schema = manualClockInUpdateValidationSchema(t);

    const { mutateAsync: updateManualAttendanceApi } = useMutation(
        async (data: UpdateManualAttendancePayload) => {
            return await updateManualAttendance(data);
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
                    queryClient.invalidateQueries(['attendance-list']);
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
            attendanceId: editData?._id ?? "",
            date: editData?.date ? convertToEnglishNumerals(moment(editData.date).format("YYYY-MM-DD"), lng) : "",
            type: editData?.type === 1 ? 1 : 2,  // 1 for check-in, 2 for check-out
            time: ""
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            try {
                await updateManualAttendanceApi(values)
            } catch (error) {
                setBtnLoading(false);
            }
        },
    });

    const handleClose = () => {
        close();
        resetForm();
        setBtnLoading(false);
    };

    const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values } = formik;
    const titleKey = editData?.type === 1 ? "attendance.update_checkin" : "attendance.update_checkout";
    const labelKey = editData?.type === 1 ? "attendance.check_in_time" : "attendance.check_out_time";
    const placeholderKey = "attendance.select_time";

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
                                    {t(titleKey)}
                                </DialogTitle>

                                <Button onClick={close} variant={"outline"} className="absolute right-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg">
                                    <X className="h-3 w-3" />
                                </Button>
                            </div>
                            <div className="dialog-body">
                                <FormikProvider value={formik}>
                                    <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
                                        <div>
                                            <TimeInput
                                                label={t(labelKey)}
                                                value={values.time}
                                                onChange={(value) => setFieldValue('time', value)}
                                                placeholder={t(placeholderKey)}
                                                t={t}
                                                lng={lng}
                                            />
                                            <ErrorMessage
                                                name="time"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>
                                        <div className="border-t border-border pt-4">
                                            <Button type="submit" disabled={btnLoading} className="w-full">
                                                {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("common.update")}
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
export default AttendanceUpdateModal;