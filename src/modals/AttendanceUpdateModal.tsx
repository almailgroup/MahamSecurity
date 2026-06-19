"use client";
import { Button } from "@/components/ui/button";
import { FC, useState } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQueryClient } from "react-query";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { toast } from "react-toastify";
import { Loader, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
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
   t: (key: string) => string;
   lng: string;
}

const AttendanceUpdateModal: FC<Props> = ({ open, close, editData, t, lng }) => {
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
               queryClient.invalidateQueries(["attendance-list"]);
            }
            setBtnLoading(false);
         },
         onError: () => {
            setBtnLoading(false);
         },
      }
   );

   const formik = useFormik({
      enableReinitialize: true,
      initialValues: {
         attendanceId: editData?._id ?? "",
         date: editData?.date ? convertToEnglishNumerals(moment(editData.date).format("YYYY-MM-DD"), lng) : "",
         type: editData?.type === 1 ? 1 : 2,
         time: "",
      },
      validateOnBlur: false,
      validate: createZodValidator(schema),
      onSubmit: async (values) => {
         setBtnLoading(true);
         try {
            await updateManualAttendanceApi(values);
         } catch {
            setBtnLoading(false);
         }
      },
   });

   const { setFieldError, handleSubmit } = formik;

   const handleClose = () => {
      close();
      setBtnLoading(false);
   };

   useHeadlessDialogEscapeClose(open, handleClose);

   return (
      <Dialog open={open} onOpenChange={(value) => !value && handleClose()}>
         <DialogContent className="sm:max-w-md">
            <DialogHeader>
               <DialogTitle>
                  {editData?.type === 1
                     ? t("attendance.edit_check_in")
                     : t("attendance.edit_check_out")}
               </DialogTitle>
            </DialogHeader>
            <FormikProvider value={formik}>
               <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                     <TimeInput
                        label={t("attendance.time")}
                        value={formik.values.time}
                        onChange={(value) => formik.setFieldValue("time", value)}
                        t={t}
                        lng={lng}
                     />
                     <ErrorMessage name="time" component="div" className="text-red-500 text-sm mt-1" />
                  </div>
                  <DialogFooter className="gap-2">
                     <Button type="button" variant="outline" onClick={handleClose} disabled={btnLoading}>
                        <X className="w-4 h-4 mr-1" />
                        {t("common.cancel")}
                     </Button>
                     <Button type="submit" disabled={btnLoading}>
                        {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("common.save")}
                     </Button>
                  </DialogFooter>
               </form>
            </FormikProvider>
         </DialogContent>
      </Dialog>
   );
};

export default AttendanceUpdateModal;
