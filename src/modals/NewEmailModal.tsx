import { FC, useState, useEffect } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { toast } from "react-toastify";
import { Loader, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { InputIcon } from "@/components/ui/input-icon";
import { changeCredential } from "@/actions/authAction";
import { getNewEmailSchema } from "@/validation/validations";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useAuthStore } from "@/hooks/useAuthStore";

interface NewEmailModalProps {
    open: boolean;
    close: () => void;
    setVerifyOtpModalOpen: any;
    t: (key: string) => string
}

const NewEmailModal: FC<NewEmailModalProps> = ({
    open,
    close,
    setVerifyOtpModalOpen, t
}) => {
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
                        emailToken: response?.data?.token // Store token for later use in profile update
                    });

                    setBtnLoading(false);
                    handleClose();
                    setVerifyOtpModalOpen(true);
                }
            } catch (error: any) {
                toast.error("Something went wrong! Please try again.");
                setBtnLoading(false);
            }
        }
    });

    // Update token when modal opens or userAuthData changes
    useEffect(() => {
        if (open && userAuthData?.token) {
            formik.setFieldValue('token', userAuthData.token);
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
                formik.setFieldValue('token', userAuthData.token);
            }
        }
    }, [open]);

    const { handleSubmit, getFieldProps } = formik;

    return (
        <Dialog open={open} as="div" className="relative z-20 focus:outline-none" onClose={handleClose}>
            <DialogBackdrop className="fixed inset-0 bg-black/60" />
            <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
                <div className="flex min-h-full items-center justify-center p-4">
                    <DialogPanel
                        transition
                        className="w-full max-w-md rounded-xl shadow-lg dark:shadow-secondary/30 bg-white dark:bg-[#050505] backdrop-blur-2xl duration-300 ease-out data-[closed]:transform-[scale(95%)] data-[closed]:opacity-0"
                    >
                        <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                            <DialogTitle as="h3" className="text-lg font-semibold leading-none tracking-tight text-center">
                                {t("general_module.new_email")}
                            </DialogTitle>
                            <Button onClick={close} variant={"outline"} className="absolute right-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg">
                                <X className="h-3 w-3" />
                            </Button>
                        </div>
                        <div className="dialog-body">
                            <FormikProvider value={formik}>
                                <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
                                    <div className="grid grid-cols-1 gap-5 mb-3 mt-1">
                                        <div>
                                             <label htmlFor="email" className="block text-sm font-medium mb-2">
                                                {t("general_module.new_email_address")}<span className='text-red-600'>*</span>
                                            </label>
                                            <InputIcon
                                                type="email"
                                                placeholder={t("general_module.enter_email_address")}
                                                {...getFieldProps("email")}
                                            />
                                            <ErrorMessage
                                                name="email"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>

                                        <Button type="submit" disabled={btnLoading} size="sm">
                                            {btnLoading ? <Loader /> : t("general_module.send_otp")}
                                        </Button>
                                    </div>
                                </form>
                            </FormikProvider>
                        </div>
                    </DialogPanel>
                </div>
            </div>
        </Dialog>
    );
};

export default NewEmailModal;