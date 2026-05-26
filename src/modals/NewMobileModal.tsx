import { FC, useState, useEffect } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { toast } from "react-toastify";
import { Loader, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { changeCredential } from "@/actions/authAction";
import PhoneInput from "@/components/ui/phone-input";
import { getNewMobileSchema } from "@/validation/validations";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { useMutation } from "react-query";
import { useAuthStore } from "@/hooks/useAuthStore";
interface NewMobileModalProps {
   open: boolean;
   close: () => void;
   setVerifyOtpModalOpen: any;
   t: (key: string) => string;
}

const NewMobileModal: FC<NewMobileModalProps> = ({ open, close, setVerifyOtpModalOpen, t }) => {
   const [btnLoading, setBtnLoading] = useState(false);
   const useStore = useAuthStore();
   const { userAuthData, updateUserAuthData } = useStore();
   const mobileSchema = getNewMobileSchema(t);

   // Setup Formik
   const formik = useFormik({
      initialValues: {
         mobile: "",
         type: 1, // Type 1 for mobile change
         token: userAuthData?.token ?? "",
      },
      validateOnBlur: false,
      validate: createZodValidator(mobileSchema),
      onSubmit: async (values) => {
         setBtnLoading(true);
         try {
            await changeCredentialApi(values);
         } catch (error) {
            setBtnLoading(false);
         }
      },
   });

   const { mutateAsync: changeCredentialApi } = useMutation(
      async (data: any) => {
         const response = await changeCredential(data);
         return response;
      },
      {
         onSuccess: async (data: any) => {
            const errorStatus = data?.status;
            if (errorStatus == 2) {
               handleApiError(data?.error, setFieldError);
            } else {
               if (data.message) {
                  toast.success(data.message);

                  // Update auth data with new mobile and token
                  updateUserAuthData({
                     ...userAuthData,
                     mobile: values.mobile,
                     token: data?.data?.token,
                     verifyType: data?.data?.verifyType,
                     mobileToken: data?.data?.token, // Store token for later use in profile update
                  });

                  setBtnLoading(false);
                  handleClose();
                  setVerifyOtpModalOpen(true);
               }
            }
            setBtnLoading(false);
         },
         onError: (error: any) => {
            setBtnLoading(false);
         },
      }
   );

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

   const { handleSubmit, setFieldValue, setFieldTouched, setFieldError, values } = formik;

   useHeadlessDialogEscapeClose(open, handleClose);

   return (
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
                     {t("general_module.new_mobile_number")}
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
                     <div className="grid grid-cols-1 gap-5 mb-3 mt-1">
                        <div>
                           <label htmlFor="mobile" className="block text-sm font-medium mb-2">
                              {t("general_module.new_mobile_number")}
                              <span className="text-red-600">*</span>
                           </label>
                           <PhoneInput
                              field={{
                                 name: "mobile",
                                 value: formik.values.mobile,
                                 onChange: (value: string) => setFieldValue("mobile", value),
                                 onBlur: () => setFieldTouched("mobile", true),
                              }}
                           />
                           <ErrorMessage name="mobile" component="span" className="pt-1 text-red-600 text-sm" />
                        </div>

                        <Button type="submit" disabled={btnLoading} size="sm">
                           {btnLoading ? <Loader /> : t("general_module.send_otp")}
                        </Button>
                     </div>
                  </form>
               </FormikProvider>
            </div>
         </DialogContent>
      </Dialog>
   );
};

export default NewMobileModal;
