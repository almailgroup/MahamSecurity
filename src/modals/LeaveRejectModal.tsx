"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FC, useState } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { approveRejectLeave, approveRejectLeavePayload, LeavePayload } from "@/actions/leaveAction";
import { leaveRejectValidationSchema } from "@/validation/validations";

interface Props {
   open: boolean;
   close: () => void;
   editData: LeavePayload | null;
   t: (key: string) => string;
}

const LeaveRejectedModal: FC<Props> = ({ open, close, editData, t }) => {
   const queryClient = useQueryClient();
   const [btnLoading, setBtnLoading] = useState(false);
   const schema = leaveRejectValidationSchema(t);

   const { mutateAsync: rejectLeaveApi } = useMutation(
      async (data: approveRejectLeavePayload) => {
         return await approveRejectLeave(data);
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
               queryClient.invalidateQueries(["leave-list"]);
               queryClient.invalidateQueries(["bulk-leave-list"]);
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
         leaveId: editData?._id ?? "",
         status: 3, // 3 for rejected
         rejectionReason: "",
      },
      validateOnBlur: false,
      validate: createZodValidator(schema),
      onSubmit: async (values) => {
         setBtnLoading(true);
         try {
            await rejectLeaveApi(values);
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

   const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values, setFieldTouched } = formik;

   useHeadlessDialogEscapeClose(open, handleClose);

   return (
      <>
         <Dialog
            open={open}
            onOpenChange={v => {
               if (!v) {
                  (() => {})();
               }
            }}>


            
               <DialogContent>
                  <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                     <DialogHeader><DialogTitle>
                           {t("leave.reject_reason")}
                        </DialogTitle></DialogHeader>

                     <Button
                        onClick={close}
                        variant={"outline"}
                        className="absolute right-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg"
                     >
                        <X className="h-3 w-3" />
                     </Button>
                  </div>
                  <div className="dialog-body">
                     <FormikProvider value={formik}>
                        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
                           <div>
                              <Input
                                 id="rejectionReason"
                                 type="text"
                                 placeholder={t("leave.enter_reason")}
                                 {...getFieldProps("rejectionReason")}
                              />
                              <ErrorMessage
                                 name="rejectionReason"
                                 component="span"
                                 className="pt-1 text-red-600 text-sm"
                              />
                           </div>

                           <div className="border-t border-border pt-4">
                              <Button type="submit" disabled={btnLoading} className="w-full">
                                 {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("site.submit")}
                              </Button>
                           </div>
                        </form>
                     </FormikProvider>
                  </div>
               </DialogContent>
            </Dialog>
      </>
   );
};
export default LeaveRejectedModal;
