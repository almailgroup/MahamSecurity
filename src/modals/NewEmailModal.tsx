import { FC, useState, useEffect } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { toast } from "react-toastify";
import { Loader, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { InputIcon } from "@/components/ui/input-icon";
import { changeCredential } from "@/actions/authAction";
import { getNewEmailSchema } from "@/validation/validations";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";

interface NewEmailModalProps {
   open: boolean;
   close: () => void;
   setVerifyOtpModalOpen: any;
   t: (key: string) => string;
}

const NewEmailModal: FC<NewEmailModalProps> = ({ open, close, setVerifyOtpModalOpen, t }) => {
   const useStore = useAuthStore();
   const [btnLoading, setBtnLoading] = useState(false);
   const { userAuthData, updateUserAuthData } = useStore();
   const emailSchema = getNewEmailSchema(t);

   const formik = useFormik({
      initialValues: {
         email: "",
         type: 2, // Type 2 for email change
         token: userAuthData?.token ?? "",
      },
      validateOnBlur: false,
      validate: createZodValidator(emailSchema),
      onSubmit: async (values) => {
         setBtnLoading(true);
         try {
            const response = await changeCredential(values);
            setBtnLoading(false);

            const errorStatus = response?.status;
            if (errorStatus == 2) {
               handleApiError(response?.error);
            }

            if (response.message) {
               toast.success(response.message);

               // Update auth data with new email and token
               updateUserAuthData({
                  ...userAuthData,
                  email: values.email,
                  token: response?.data?.token,
                  verifyType: response?.data?.verifyType,
                  emailToken: response?.data?.token, // Store token for later use in profile update
               });

               setBtnLoading(false);
               handleClose();
               setVerifyOtpModalOpen(true);
            }
         } catch (error: any) {
            toast.error("Something went wrong! Please try again.");
            setBtnLoading(false);
         }
      },
   });

   // Update token when modal opens or userAuthData changes
   useEffect(() => {
      if (open && userAuthData?.token) {
         formik.setFieldValue("token", userAuthData.token);
      }
   }, [open, userAuthData?.token]);

   const handleClose = () => {
      close();
      formik.resetForm();
      setBtnLoading(false);
   };

   // Reset form when modal opens
   useEffect(() => {
      if (open) {
         formik.resetForm();
         if (userAuthData?.token) {
            formik.setFieldValue("token", userAuthData.token);
         }
      }
   }, [open]);

   const { handleSubmit, getFieldProps } = formik;

   useHeadlessDialogEscapeClose(open, handleClose);

   return (
      <Dialog
         open={open}
         onOpenChange={v => {
            if (!v) {
               close();
            }
         }}>
         <DialogContent>
            <DialogHeader><DialogTitle>
                  {t("general_module.new_email")}
               </DialogTitle></DialogHeader>
            <div className="dialog-body">
               <FormikProvider value={formik}>
                  <form onSubmit={handleSubmit} className="flex flex-col"><div className="px-6 pt-5 pb-4 space-y-4">
                        <div className="grid grid-cols-1 gap-5 mb-3 mt-1">
                           <div>
                              <label htmlFor="email" className="block text-sm font-medium mb-2">
                                 {t("general_module.new_email_address")}
                                 <span className="text-red-600">*</span>
                              </label>
                              <InputIcon
                                 type="email"
                                 placeholder={t("general_module.enter_email_address")}
                                 {...getFieldProps("email")}
                              />
                              <ErrorMessage name="email" component="span" className="pt-1 text-red-600 text-sm" />
                           </div>

                           <Button type="submit" disabled={btnLoading} size="sm">
                              {btnLoading ? <Loader /> : t("general_module.send_otp")}
                           </Button>
                        </div>
                     </div></form>
               </FormikProvider>
            </div>
         </DialogContent>
      </Dialog>
   );
};

export default NewEmailModal;
