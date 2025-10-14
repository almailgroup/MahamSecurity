"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState, useMemo } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery } from "react-query";
import { toast } from "react-toastify";
import { ArrowLeft, Loader } from "lucide-react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { addRole, AddRolePayload, permissionList } from "@/actions/roleAction";
import { roleValidationSchema } from "@/validation/validations";
import Loading2 from "../loader2";
import { useAppNavigation } from "@/hooks/useAppNavigation";

type Permission = {
    _id: string;
    showName: string;
};

type PermissionModule = {
    [key: string]: Permission[];
};

const RoleAdd = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const { navigateTo } = useAppNavigation();
    const [btnLoading, setBtnLoading] = useState(false);
    const router = useRouter();
    const schema = roleValidationSchema(t);

    // permission list
    const { data: permissionData, isFetching: isLoading } = useQuery<PermissionModule>(
        useMemo(() => ["permissionList"], []),
        async () => {
            const isPermission = true;
            const response = await permissionList(isPermission);
            return response?.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            roleName: "",
            permissionIds: [] as string[],
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            try {
                await addRoleApi(values);
            } catch (error) {
                setBtnLoading(false);
            }
        },
    });

    // Add role
    const { mutateAsync: addRoleApi } = useMutation(
        async (data: AddRolePayload) => {
            return await addRole(data);
        },
        {
            onSuccess: async (data) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    toast.success(data.message);
                    router.push(`list`);
                }
                setBtnLoading(false);
            },
            onError: (error) => {
                setBtnLoading(false);
            },
        }
    );

    const { handleSubmit, getFieldProps, setFieldError, setFieldValue, values } = formik;

    const handleModuleSelectChange = (permissions: Permission[], isChecked: boolean) => {
        const permissionIds = permissions.map((perm) => perm._id);
        setFieldValue(
            "permissionIds",
            isChecked
                ? [...values.permissionIds, ...permissionIds.filter((id) => !values.permissionIds.includes(id))]
                : values.permissionIds.filter((id) => !permissionIds.includes(id))
        );
    };

    return (
        <Card className="mb-6">
            {isLoading ? (
                <Loading2 />
            ) : (
                <>
                    <CardHeader className="flex-row justify-end items-center space-y-0 flex-wrap gap-4">
                        <div className="flex justify-end items-center gap-2">
                            <Button className={"ps-2"} size={"sm"} onClick={() => navigateTo("role/list")}>
                                <ArrowLeft className="me-1" /> {t("general_module.back")}
                            </Button>
                        </div>
                    </CardHeader>
                    <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
                        <div className="dialog-body">
                            <FormikProvider value={formik}>
                                <form onSubmit={handleSubmit} className="space-y-6 px-6 py-4">
                                    <label className="block text-sm font-medium">
                                        {t("role.role_name")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <div>
                                        <Input
                                            id="name"
                                            type="text"
                                            placeholder={t("role.enter_role_name")}
                                            {...getFieldProps("roleName")}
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
                                        <ErrorMessage name="roleName" component="span" className="pt-1 text-red-600 text-sm" />
                                    </div>

                                    <div>
                                        {/* Global Select All Permissions Checkbox */}
                                        <div className="flex items-center justify-between mb-4">
                                            <div className="flex items-center">
                                                <Input
                                                    type="checkbox"
                                                    id="permission-select-all"
                                                    checked={Object.values(permissionData || {})
                                                        .flat()
                                                        .every((perm) => values.permissionIds.includes(perm._id))}
                                                    onChange={(e) => {
                                                        const isChecked = e.target.checked;
                                                        const allPermissions = Object.values(permissionData || {}).flatMap(
                                                            (permissions) => permissions.map((perm) => perm._id)
                                                        );
                                                        setFieldValue(
                                                            "permissionIds",
                                                            isChecked
                                                                ? [
                                                                    ...values.permissionIds,
                                                                    ...allPermissions.filter(
                                                                        (id) => !values.permissionIds.includes(id)
                                                                    ),
                                                                ]
                                                                : values.permissionIds.filter((id) => !allPermissions.includes(id))
                                                        );
                                                    }}
                                                />
                                                <label htmlFor="permission-select-all" className="ms-2 block text-sm font-medium">
                                                    {t("role.select_all_permission")}
                                                    <span className="text-red-600">*</span>
                                                </label>
                                            </div>
                                        </div>

                                        {/* Module Permissions */}
                                        {Object.entries(permissionData || {}).map(
                                            ([moduleName, permissions]: [string, Permission[]]) => (
                                                <div key={moduleName} className="mb-4 border-b pb-2">
                                                    {/* Module Name with Select All */}

                                                    <div className="flex items-center justify-between mb-4">
                                                        <div className="flex items-center">
                                                            <Input
                                                                type="checkbox"
                                                                checked={permissions.every((perm) =>
                                                                    values.permissionIds.includes(perm._id)
                                                                )}
                                                                onChange={(e) =>
                                                                    handleModuleSelectChange(permissions, e.target.checked)
                                                                }
                                                            />
                                                            <h3 className="block text-sm font-bold ms-2">{moduleName}</h3>
                                                        </div>
                                                    </div>

                                                    {/* Permissions List */}
                                                    <div>
                                                        <div className="flex flex-wrap">
                                                            {permissions.map((permission, index) => (
                                                                <div key={permission._id} className="flex items-center w-1/4 mb-2">
                                                                    <Input
                                                                        type="checkbox"
                                                                        value={permission._id}
                                                                        checked={values.permissionIds.includes(permission._id)}
                                                                        onChange={(e) => {
                                                                            const isChecked = e.target.checked;
                                                                            setFieldValue(
                                                                                "permissionIds",
                                                                                isChecked
                                                                                    ? [...values.permissionIds, permission._id]
                                                                                    : values.permissionIds.filter(
                                                                                        (id) => id !== permission._id
                                                                                    )
                                                                            );
                                                                        }}
                                                                    />
                                                                    <span className="block text-sm font-medium ms-2">
                                                                        {permission.showName}
                                                                    </span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>
                                            )
                                        )}
                                        <ErrorMessage
                                            name="permissionIds"
                                            component="span"
                                            className="pt-1 text-red-600 text-sm"
                                        />
                                    </div>

                                    {/* Submit Button */}
                                    <CardFooter className="p-0 xl:p-0 flex items-center justify-end">
                                        <Button disabled={btnLoading} type="submit" className="min-w-28">
                                            {btnLoading ? <Loader /> : t("site.submit")}
                                        </Button>
                                    </CardFooter>
                                </form>
                            </FormikProvider>
                        </div>
                    </CardContent>
                </>
            )}
        </Card>
    );
};

export default RoleAdd;
