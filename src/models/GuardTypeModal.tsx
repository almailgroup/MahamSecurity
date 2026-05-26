"use client";;
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Description } from "@headlessui/react";
import { Input } from "@/components/ui/input";
import { FC, useState } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader, X } from "lucide-react";
import { addGuardTypeApi, AddGuardTypePayload, editGuardTypeApi, EditGuardTypePayload } from "@/actions/authAction";
import { guardTypeValidationSchema } from "@/validation/validations";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";

interface AddGuardTypeData {
   _id: string;
   title?: string;
   guardTypeId?: string;
}

interface Props {
   open: boolean;
   close: () => void;
   editGuardTypeData: AddGuardTypeData | null;
   t: (key: string) => string;
}

const GuardTypeModal: FC<Props> = ({ open, close, editGuardTypeData, t }) => {
   const queryClient = useQueryClient();
   const [btnLoading, setBtnLoading] = useState(false);
   const guardTypeSchema = guardTypeValidationSchema(t);

   const formik = useFormik({
      enableReinitialize: true,
      initialValues: {
         _id: editGuardTypeData?.guardTypeId ?? "",
         title: editGuardTypeData?.title ?? "",
      },
      validateOnBlur: false,
      validate: createZodValidator(guardTypeSchema),
      onSubmit: async (values) => {
         setBtnLoading(true);

         if (editGuardTypeData) {
            await editGuardTypeApiData(values);
         } else {
            await addGuardTypeApiData(values);
         }
      },
   });

   const { mutateAsync: addGuardTypeApiData } = useMutation(
      async (data: AddGuardTypePayload) => {
         return await addGuardTypeApi(data);
      },
      {
         onSuccess: async (data) => {
            const errorStatus = data?.status;
            if (errorStatus == 2) {
               handleApiError(data?.error, setFieldError);
            } else {
               const message = data?.message;
               toast.success(message);
               setBtnLoading(false);
               handleClose();
               queryClient.invalidateQueries(["guardTypeList"]);
            }
            setBtnLoading(false);
         },
         onError: (error: any) => {
            setBtnLoading(false);
         },
      }
   );

   const { mutateAsync: editGuardTypeApiData } = useMutation(
      async (data: EditGuardTypePayload) => {
         return await editGuardTypeApi(data);
      },
      {
         onSuccess: async (data) => {
            const errorStatus = data?.status;
            if (errorStatus == 2) {
               handleApiError(data?.error, setFieldError);
            } else {
               const message = data?.message;
               toast.success(message);
               setBtnLoading(false);
               handleClose();
               queryClient.invalidateQueries(["guardTypeList"]);
            }
            setBtnLoading(false);
         },
         onError: (error: any) => {
            setBtnLoading(false);
         },
      }
   );

   const handleClose = () => {
      close();
      resetForm();
      setBtnLoading(false);
   };

   const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values, errors, setFieldTouched } =
      formik;

   useHeadlessDialogEscapeClose(open, handleClose);

   return (
      <Dialog
         open={open}
         onOpenChange={v => {
            if (!v) {
               (() => {})();
            }
         }}>
         {/* <div className="flex min-h-full items-center justify-center p-4"> */}
         
            <DialogContent>
               <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                  <DialogHeader><DialogTitle>
                        {" "}
                        {editGuardTypeData
                           ? t("guard_type_module.edit_guard_type")
                           : t("guard_type_module.add_guard_type")}
                     </DialogTitle></DialogHeader>
                  <Description className="text-sm text-muted-foreground">
                     {/* {editResellerData
                                 ? "Update the reseller details below."
                                 : "Fill out the form below to add a new reseller."} */}
                  </Description>
                  <Button
                     onClick={close}
                     variant="outline"
                     className="absolute end-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg"
                  >
                     <X className="h-3 w-3" />
                     <span className="sr-only">Close</span>
                  </Button>
               </div>
               <div className="dialog-body">
                  <FormikProvider value={formik}>
                     <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
                        {editGuardTypeData && <input type="hidden" {...getFieldProps("_id")} />}
                        <label htmlFor="title" className="block text-sm font-medium">
                           {t("guard_type_module.guard_type")}
                           <span className="text-red-600">*</span>
                        </label>
                        <div>
                           <Input
                              id="title"
                              type="text"
                              placeholder={t("guard_type_module.enter_guard_type")}
                              {...getFieldProps("title")}
                           />
                           <ErrorMessage name="title" component="span" className="pt-1 text-red-600 text-sm" />
                        </div>
                        <div className="border-t border-border pt-4">
                           <Button type="submit" disabled={btnLoading} className="w-full">
                              {btnLoading ? <Loader /> : editGuardTypeData ? t("common.update") : t("common.submit")}
                           </Button>
                        </div>
                     </form>
                  </FormikProvider>
               </div>
            </DialogContent>
         </Dialog>
   );
};

export default GuardTypeModal;
