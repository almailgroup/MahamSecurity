import { google2faCheck } from "@/actions/authAction";
import { Button } from "@/components/ui/button";
import CustomInputOtp from "@/components/ui/custom-input-otp";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { twoFaValidationSchema } from "@/validation/validations";
import { FormikProvider, useFormik } from "formik";
import { Loader, X } from "lucide-react";
import { useState } from "react";
import { useMutation, useQueryClient } from "react-query";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { toast } from "react-toastify";

type GoogleAuthenticatorModalProps = {
    isOpen: boolean;
    setIsOpen: any;
    adminData: any;
    close: () => void;
    messageStatus: number;
    t: (key: string) => string;
};

export function GoogleAuthenticatorModal({
    isOpen,
    setIsOpen,
    close,
    adminData,
    messageStatus,
    t,
}: GoogleAuthenticatorModalProps) {
    const schema = twoFaValidationSchema(t);
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);

    const { mutateAsync: google2faCheckApi } = useMutation(
        async (data: any) => {
            const response = await google2faCheck(data);
            return response;
        },
        {
            onSuccess: async (data) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    toast.success(data.message);
                    queryClient.invalidateQueries(["adminProfile"]);
                    setBtnLoading(false);
                    setIsOpen(false);
                }
                setBtnLoading(false);
            },
            onError: (error: any) => {
                setBtnLoading(false);
            },
        }
    );

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            otp: "",
            email: adminData.email ?? "",
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            try {
                await google2faCheckApi(values);
            } catch (error) {
                setBtnLoading(false);
            }
        },
    });

    const { handleSubmit, values, setFieldError } = formik;

    useHeadlessDialogEscapeClose(isOpen, close);

    return (
        <Dialog open={isOpen} as="div" className="relative z-20 focus:outline-none" onClose={() => {}}>
            <DialogBackdrop className="fixed inset-0 bg-black/60" />
            <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
                <div className="flex min-h-full items-center justify-center p-4">
                    <DialogPanel
                        transition
                        className="w-full max-w-md rounded-xl shadow-lg dark:shadow-secondary/30 bg-white dark:bg-[#050505] backdrop-blur-2xl duration-300 ease-out data-[closed]:transform-[scale(95%)] data-[closed]:opacity-0"
                    >
                        <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                            <DialogTitle as="h3" className="text-lg font-semibold leading-none tracking-tight text-center">
                                {messageStatus == 0
                                    ? t("authenticator.enable")
                                    : messageStatus == 1
                                        ? t("authenticator.disable")
                                        : t("authenticator.enter_code")}
                            </DialogTitle>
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
                                    <div className="grid grid-cols-1 gap-5 mb-3 mt-5">
                                        <div className="">
                                            <CustomInputOtp
                                                errorClassName="w-full flex items-center justify-center pt-4"
                                                className=""
                                                formik={formik}
                                                handleSubmit={handleSubmit}
                                            />
                                        </div>
                                        <Button type="submit" disabled={true} size="sm">
                                            {btnLoading ? <Loader /> : t("auth.verify")}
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
}
