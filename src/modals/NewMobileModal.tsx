"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FC, useState, useMemo } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader, X } from "lucide-react";
import { subAdminValidationSchema, editSubAdminValidationSchema } from "@/validation/validations";
import { Description, Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { InputPassWord } from "@/components/ui/input-password"
import { addSubAdmin, editSubAdmin, rolesList } from "@/actions/authAction";
import PhoneInput from "@/components/ui/phone-input"
import { AddSubAdmin, EditSubAdmin } from "@/Constant";
import { InputIcon } from "@/components/ui/input-icon"
import { Mail } from "lucide-react"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";

interface SubAdminModalProps {
    open: boolean;
    close: () => void;
    setVerifyOtpModalOpen?: any;
}

const NewMobileModal: FC<SubAdminModalProps> = ({
    open,
    close,
    setVerifyOtpModalOpen,
}) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            id: editSubAdminData?._id ?? "",
            name: editSubAdminData?.name ?? "",
            email: editSubAdminData?.email ?? "",
            mobile: editSubAdminData?.mobile ?? "",
            password: "",
            roleId: editSubAdminData?.roleId?._id ?? "",
        },
        validateOnBlur: false,
        validate: async (values) => {
            try {
                const schema = editSubAdminData ? editSubAdminValidationSchema : subAdminValidationSchema;
                schema.parse(values);
                return {};
            } catch (error: any) {
                return error.errors.reduce((acc: any, curr: any) => {
                    acc[curr.path[0]] = curr.message;
                    return acc;
                }, {});
            }
        },
        onSubmit: async (values) => {
            setBtnLoading(true);
            if (editSubAdminData) {
                const dataToSend = { ...values } as Partial<typeof values>;
                if (!values.password) {
                    delete dataToSend.password;
                }
                await subAdminEdit(dataToSend);
            } else {
                await subAdminAdd(values);
            }
        },
    });


    const { mutateAsync: subAdminAdd } = useMutation(
        async (data: any) => {
            return await addSubAdmin(data);
        },
        {
            onSuccess: () => {
                toast.success("Sub admin added successfully.");
                handleClose();
                queryClient.invalidateQueries(["subAdminList"]);
            },
            onError: (error: any) => {
                setBtnLoading(false);
                const errorData = error?.data.error;
                const errorMessage = error?.data?.message;
                if (errorData) {
                    Object.keys(errorData).forEach((key) => {
                        setFieldError(key, errorData[key]);
                    });
                } else if (errorMessage) {
                    toast.error(errorMessage);
                } else {
                    toast.error("Something went wrong! Please try again");
                }
            },
        }
    );

    const { mutateAsync: subAdminEdit } = useMutation(
        async (data: any) => {
            return await editSubAdmin(data, editSubAdminData?._id);
        },
        {
            onSuccess: () => {
                toast.success("Sub admin updated successfully.");
                handleClose();
                queryClient.invalidateQueries(["subAdminList"]);
            },
            onError: (error: any) => {
                setBtnLoading(false);
                const errorData = error?.data.error;
                const errorMessage = error?.data?.message;
                if (errorData) {
                    Object.keys(errorData).forEach((key) => {
                        setFieldError(key, errorData[key]);
                    });
                } else if (errorMessage) {
                    toast.error(errorMessage);
                } else {
                    toast.error("Something went wrong! Please try again");
                }
            },
        }
    );

    const queryKey = useMemo(() => ["roleList"], []);

    const {
        data: roles,
        refetch,
        isFetching: isLoading,
    } = useQuery(
        queryKey,
        async () => {
            const response = await rolesList({
                params: {
                    isAll: 1,
                },
            });
            return response?.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    const handleClose = () => {
        close();
        resetForm();
        setBtnLoading(false);
    };

    const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values } = formik;
    return (
        <>
            <Dialog open={open} as="div" className="relative z-20 focus:outline-none" onClose={handleClose}>
                <DialogBackdrop className="fixed inset-0 bg-black/60" />
                <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
                    <div className="flex min-h-full items-center justify-center p-4">
                        <DialogPanel
                            transition
                            className="w-full max-w-md rounded-xl shadow-lg  dark:shadow-secondary/30 bg-white dark:bg-[#050505] backdrop-blur-2xl duration-300 ease-out data-[closed]:transform-[scale(95%)] data-[closed]:opacity-0"
                        >
                            <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                                <DialogTitle as="h3" className="text-lg font-semibold leading-none tracking-tight">
                                    {editSubAdminData ? EditSubAdmin : AddSubAdmin}
                                </DialogTitle>
                                <Description className={'text-sm text-muted-foreground'}>
                                    {editSubAdminData
                                        ? "Update the sub-admin details below."
                                        : "Fill out the form below to add a new sub-admin."}
                                </Description>
                                <Button onClick={close} variant={"outline"} className="absolute right-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg">
                                    <X className="h-3 w-3" />
                                    <span className="sr-only">Close</span>
                                </Button>
                            </div>
                            <div className="dialog-body">
                                <FormikProvider value={formik}>
                                    <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
                                        <label htmlFor="name" className="block text-sm font-medium">
                                            Sub Admin Name
                                        </label>
                                        <div>
                                            <Input
                                                id="name"
                                                type="text"
                                                placeholder="Enter sub admin name"
                                                {...getFieldProps("name")}
                                            />
                                            <ErrorMessage
                                                name="name"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>
                                        <div>
                                            <InputIcon type="email" prefixIcon={<Mail className="text-primary" />} labelText={'Email Address'} placeholder="Enter Email Address" {...getFieldProps("email")} />
                                            <ErrorMessage
                                                name="email"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>

                                        <label htmlFor="mobile" className="block text-sm font-medium">
                                            Mobile
                                        </label>
                                        <div>
                                            <PhoneInput
                                                field={{
                                                    name: "mobile",
                                                    value: formik.values.mobile,
                                                    onChange: (value: string) => formik.setFieldValue("mobile", value),
                                                    onBlur: () => formik.setFieldTouched("mobile", true),
                                                }}
                                            />
                                            <ErrorMessage
                                                name="mobile"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>

                                        <div>
                                            <InputPassWord type="password" labelText={'Password'} placeholder="Enter password (leave empty if unchanged)" {...getFieldProps("password")} />
                                            <ErrorMessage
                                                name="password"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>

                                        <label htmlFor="name" className="block text-sm font-medium">
                                            Select Role
                                        </label>
                                        <Select
                                            value={getFieldProps("roleId").value}
                                            onValueChange={(value) => setFieldValue("roleId", value)}
                                        >
                                            <SelectTrigger className="input-class text-muted text-xs h-[32px]">
                                                <SelectValue placeholder="Select Role" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    <SelectLabel className="text-xs">Select Role</SelectLabel>
                                                    {roles?.map((role: any) => (
                                                        <SelectItem key={role?._id} className="text-xs" value={role?._id}>
                                                            {role?.roleName}
                                                        </SelectItem>
                                                    ))}
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                        <ErrorMessage
                                            name="roleId"
                                            component="span"
                                            className="pt-1 text-red-600 text-sm"
                                        />
                                        <div className="border-t border-border pt-4">
                                            <Button type="submit" disabled={btnLoading} className="w-full">
                                                {btnLoading ? <Loader /> : "Submit"}
                                            </Button>
                                        </div>
                                    </form>
                                </FormikProvider>
                            </div>
                        </DialogPanel>
                    </div>
                </div>
            </Dialog>
        </>
    );
};

export default NewMobileModal;
