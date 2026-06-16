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
import type { ManualAttendanceApprovalRequestSummary } from "@/modals/ManualAttendanceApprovalPromptModal";
import { normalizeManualApprovalRequests } from "@/helpers/attendanceManualApprovalHelper";

interface Props {
   open: boolean;
   close: () => void;
   editData: AttendanceData | null;
   t: (key: string) => string;
   lng: string;
   onApprovalRequired?: (approvalRequests: ManualAttendanceApprovalRequestSummary[]) => void;
}

const AttendanceUpdateModal: FC<Props> = ({ open, close, editData, t, lng, onApprovalRequired }) => {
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
               const responseData = data?.data;
               const approvalRequests = responseData?.approvalRequests;
               handleClose();
               queryClient.invalidateQueries(["attendance-list"]);
               queryClient.invalidateQueries(["attendance-approval-list"]);
               if (approvalRequests?.length) {
                  window.setTimeout(() => {
                     onApprovalRequired?.(normalizeManualApprovalRequests(approvalRequests));
                  }, 0);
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
         attendanceId: editData?._id ?? "",
         date: editData?.date ? convertToEnglishNumerals(moment(editData.date).format("YYYY-MM-DD"), lng) : "",
         type: editData?.type === 1 ? 1 : 2, // 1 for check-in, 2 for check-out
         time: "",
      },
      validateOnBlur: false,
      validate: createZodValidator(schema),
      onSubmit: async (values) => {
         setBtnLoading(true);
         try {
            await updateManualAttendanceApi(values);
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

   useHeadlessDialogEscapeClose(open, handleClose);

   return (
      <>
         <Dialog
            open={open}
            onOpenChange={v => {
               if (!v) {
                  close();
               }
            }}>


            
               <DialogContent>
                  <DialogHeader><DialogTitle>
                        {t(titleKey)}
                     </DialogTitle></DialogHeader>
                  <div className="dialog-body">
                     <FormikProvider value={formik}>
                        <form onSubmit={handleSubmit} className="flex flex-col"><div className="px-6 pt-5 pb-4 space-y-4">
                              <div>
                                 <TimeInput
                                    label={t(labelKey)}
                                    value={values.time}
                                    onChange={(value) => setFieldValue("time", value)}
                                    placeholder={t(placeholderKey)}
                                    t={t}
                                    lng={lng}
                                 />
                                 <ErrorMessage name="time" component="span" className="pt-1 text-red-600 text-sm" />
                              </div>

                           </div><DialogFooter>
                              <Button type="submit" disabled={btnLoading} className="w-full">
                                 {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("common.update")}
                              </Button>
                           </DialogFooter></form>
                     </FormikProvider>
                  </div>
               </DialogContent>
            </Dialog>
      </>
   );
};
export default AttendanceUpdateModal;
