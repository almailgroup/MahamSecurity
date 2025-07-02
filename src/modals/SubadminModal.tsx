"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FC, useState, useMemo } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader, X } from "lucide-react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { subadminAddValidationSchema, subadminEditValidationSchema } from "@/validation/validations";
import { addSubadmin, editSubadmin, SubadminPayload } from "@/actions/subadminAction";
import { roleList } from "@/actions/roleAction";
import PhoneInput from "@/components/ui/phone-input";
import { InputPassWord } from "@/components/ui/input-password";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";

interface Props {
    open: boolean;
    close: () => void;
    editData: SubadminPayload | null;
    t: (key: string) => string
}

const SubadminModal: FC<Props> = ({
    open,
    close,
    editData, t
}) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const schemaAdd = subadminAddValidationSchema(t);
    const schemaEdit = subadminEditValidationSchema(t);
    const schema = editData ? schemaEdit : schemaAdd;

    const { data: roleData, refetch: listRoleIsFetching, isFetching } = useQuery(
        useMemo(() => ["roleList"], []),
        async () => {
            const response = await roleList({isPermission : true})
            if (response?.status == 2) {
                handleApiError(response)
            }
            return response?.data
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        },
    )

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            id: editData?._id ?? "",
            roleId: editData?.roleId?._id ?? "",
            name: editData?.name ?? "",
            email: editData?.email ?? "",
            mobile: editData?.mobile ?? "",
            password: "",
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            if (editData) {
                const dataToSend = { ...values } as Partial<typeof values>;
                if (!values.password) {
                    delete dataToSend.password;
                }
                await editSubadmingApi(dataToSend)
                setBtnLoading(false)
            } else {
                await addSubadminApi(values);
            }
        },
    });

    const { mutateAsync: addSubadminApi } = useMutation(
        async (data: any) => {
            return await addSubadmin(data);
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
                    queryClient.invalidateQueries(['subadmin-list']);
                    queryClient.invalidateQueries(['supervisor-list']);
                }
                setBtnLoading(false);
            },
            onError: (error) => {
                setBtnLoading(false);
            },
        }
    );

    const { mutateAsync: editSubadmingApi } = useMutation(
        async (data: any) => {
            return await editSubadmin(data);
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
                    queryClient.invalidateQueries(['subadmin-list']);
                    queryClient.invalidateQueries(['supervisor-list']);
                }
                setBtnLoading(false);
            },
            onError: (error) => {
                setBtnLoading(false);
            },
        }
    );

    const handleClose = () => {
        close();
        resetForm();
        setBtnLoading(false);
    };

    const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values, setFieldTouched } = formik;

    return (
        <>
            <Dialog open={open} as="div" className="relative z-20 focus:outline-none" onClose={handleClose}>
                <DialogBackdrop className="fixed inset-0 bg-black/60" />
                <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
                    <div className="fixed inset-0 flex justify-center items-start mt-10">
                        <DialogPanel
                            transition
                            className="w-full max-w-md rounded-xl shadow-lg dark:shadow-secondary/30 bg-white dark:bg-[#050505] backdrop-blur-2xl duration-300 ease-out data-[closed]:transform-[scale(95%)] data-[closed]:opacity-0"
                        >
                            <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                                <DialogTitle as="h3" className="text-lg font-semibold leading-none tracking-tight">
                                    {adminData.userType === UserType.ADMIN || adminData.userType === UserType.SUB_ADMIN
                                        ? (editData ? t("subadmin.edit_subadmin") : t("subadmin.add_subadmin"))
                                        : (editData ? t("subadmin.edit_supervisor") : t("subadmin.add_supervisor"))}
                                </DialogTitle>

                                <Button onClick={close} variant={"outline"} className="absolute right-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg">
                                    <X className="h-3 w-3" />
                                </Button>
                            </div>
                            <div className="dialog-body">
                                <FormikProvider value={formik}>
                                    <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">

                                        <div>
                                            <label htmlFor="name" className="block text-sm font-medium mb-1">
                                                {t("subadmin.names")}<span className='text-red-600'>*</span>
                                            </label>
                                            <Input
                                                id="name"
                                                type="text"
                                                placeholder={t("subadmin.enter_name")}
                                                {...getFieldProps("name")}
                                                onKeyDown={(e) => {
                                                    const allowedRegex = /^[a-zA-Z0-9 ]$/;
                                                    if (
                                                        // allow control keys
                                                        e.key.length === 1 &&
                                                        !allowedRegex.test(e.key)
                                                    ) {
                                                        e.preventDefault();
                                                    }
                                                }}
                                            />
                                            <ErrorMessage
                                                name="name"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>

                                        <div>
                                            <label htmlFor="email" className="block text-sm font-medium mb-2">
                                                {t("auth.email")}<span className='text-red-600'>*</span>
                                            </label>
                                            <Input
                                                type="email"
                                                id="email"
                                                placeholder={t("subadmin.enter_email")}
                                                {...getFieldProps("email")}
                                            />
                                            <ErrorMessage
                                                name="email"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>

                                        <div>
                                            <label htmlFor="mobile" className="block text-sm font-medium mb-2">
                                                {t("auth.mobile_no")}<span className='text-red-600'>*</span>
                                            </label>
                                            <PhoneInput
                                                field={{
                                                    name: "mobile",
                                                    value: formik.values.mobile,
                                                    onChange: (value: string) => setFieldValue("mobile", value),
                                                    onBlur: () => setFieldTouched("mobile", true),
                                                }}
                                            />
                                            <ErrorMessage
                                                name="mobile"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>

                                        {!editData && (
                                            <div>
                                                <label htmlFor="name" className="block text-sm font-medium mb-1">
                                                    {t("auth.Password")}<span className='text-red-600'>*</span>
                                                </label>
                                                <InputPassWord
                                                    type="password"
                                                    {...getFieldProps("password")}
                                                    placeholder={t("subadmin.enter_password")}
                                                    autoComplete="new-password"
                                                    id="password"
                                                />
                                                <ErrorMessage
                                                    name="password"
                                                    component="span"
                                                    className="pt-1 text-red-600 text-sm"
                                                />
                                            </div>
                                        )}

                                        <div>
                                            <label htmlFor="name" className="block text-sm font-medium mb-1">
                                                {t("subadmin.role")}<span className='text-red-600'>*</span>
                                            </label>
                                            <Select
                                                value={getFieldProps("roleId").value}
                                                onValueChange={(value) => setFieldValue("roleId", value)}
                                            >
                                                <SelectTrigger className="input-class h-10 text-sm">
                                                    <SelectValue placeholder={t("subadmin.select_role")} />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {roleData && roleData.length > 0 ? (
                                                        roleData.map((role: any) => (
                                                            <SelectItem key={role._id} value={role._id} className="text-sm">
                                                                {role.roleName}
                                                            </SelectItem>
                                                        ))
                                                    ) : (
                                                        <div className="px-3 py-2 text-sm text-muted-foreground">
                                                            {t("subadmin.no_role_found")}
                                                        </div>
                                                    )}
                                                </SelectContent>
                                            </Select>

                                            <ErrorMessage
                                                name="roleId"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>

                                        <div className="border-t border-border pt-4">
                                            <Button type="submit" disabled={btnLoading} className="w-full">
                                                {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : editData ? t("common.update") : t("common.submit")}
                                            </Button>
                                        </div>
                                    </form>
                                </FormikProvider>
                            </div>
                        </DialogPanel>
                    </div>
                </div >
            </Dialog >
        </>
    );
};
export default SubadminModal;