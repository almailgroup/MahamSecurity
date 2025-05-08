import { google2faCheck } from "@/actions/authAction";
import { Button } from "@/components/ui/button"
import CustomInputOtp from "@/components/ui/custom-input-otp";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { authStore } from "@/context/AuthProvider";
import { twoFaValidationSchema } from "@/validation/validations";
import { fail } from "assert";
import { FormikProvider, useFormik, ErrorMessage } from "formik";
import { useMutation, useQueryClient } from "react-query";
import { toast } from "react-toastify";


type GoogleAuthenticatorModalProps = {
    isOpen: boolean;
    setIsOpen: any;
    adminData: any;
    messageStatus: number;
}

export function GoogleAuthenticatorModal({ isOpen, setIsOpen, adminData, messageStatus }: GoogleAuthenticatorModalProps) {
    const queryClient = useQueryClient();

    const { mutateAsync: google2faCheckApi } = useMutation(
        async (data: any) => {
            const response = await google2faCheck(data);
            return response;
        },
        {
            onSuccess: async (data) => {
                toast.success(data.message);
                queryClient.invalidateQueries(["adminProfile"]);
                setIsOpen(false);
            },
            onError: (error: any) => {
                const errorData = error?.data?.error;
                if (errorData) {
                    toast.error(errorData);
                } else {
                    toast.error("Something went wrong! Please try again");
                }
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
        validate: async (values) => {
            try {
                twoFaValidationSchema.parse(values);
                return {};
            } catch (error: any) {
                return error.errors.reduce((acc: any, curr: any) => {
                    acc[curr.path[0]] = curr.message;
                    return acc;
                }, {});
            }
        },
        onSubmit: async (values) => {
            try {
                await google2faCheckApi(values);
            } catch (error) {
            }
        },
    });

    const { handleSubmit, getFieldProps, setFieldError } = formik;

    return (
        <Dialog open={isOpen} onOpenChange={(open) => { if (!open) setIsOpen(false); }}>
            <DialogContent className="xsm:max-w-[530px]" onPointerDownOutside={(e) => e.preventDefault()}>
                <DialogHeader>
                    <DialogTitle>
                        {messageStatus == 0
                            ? "Enable Google Authenticator"
                            : messageStatus == 1
                                ? "Disable Google Authenticator"
                                : "Enter Your Authenticator Code"}
                    </DialogTitle>
                </DialogHeader>
                <div className="">
                    <FormikProvider value={formik}>
                        <form onSubmit={handleSubmit}>
                            <div className="grid grid-cols-1 gap-5 mb-3 mt-5">
                                <div className="mb-6">
                                    {/* Custom OTP Input - Auto submits when last digit is entered */}
                                    <CustomInputOtp errorClassName="ms-14" className="" formik={formik} handleSubmit={handleSubmit} />
                                </div>
                            </div>
                        </form>
                    </FormikProvider>
                </div>
            </DialogContent>
        </Dialog>
    )
}
