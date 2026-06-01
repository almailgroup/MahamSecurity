"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState, useMemo } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery } from "react-query";
import { toast } from "react-toastify";
import { ArrowLeft, Loader } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { roleValidationSchema } from "@/validation/validations";
import { editRole, EditRolePayload, getOneRoleDetails, permissionList } from "@/actions/roleAction";
import Error404Container from "@/components/Other/Error/Error404";
import Loading2 from "../loader2";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";

type Permission = {
    _id: string;
    showName: string;
};

type PermissionModule = {
    [key: string]: Permission[];
};

const RoleEdit = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const { navigateTo } = useAppNavigation();
    const [btnLoading, setBtnLoading] = useState(false);
    const router = useRouter();
    const schema = roleValidationSchema(t);
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const roleId: any = searchParams.get("id");
    const [showError404, setShowError404] = useState(false);
    const useStore = useAuthStore();
    const { adminData } = useStore();

    // Get role details
    const { data: roleData, isFetching: roleFetching } = useQuery(
        useMemo(() => ["get-role-details"], []),
        async () => {
            const response = await getOneRoleDetails(roleId);
            if (response?.status == 2) {
                handleApiError(response);
            }
            if (response?.errorCode == 400 || response?.errorCode == 404) {
                setShowError404(true);
            }

            return response?.data;
        },
        {
            enabled: !!roleId,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    // country list
    const { data: permissionData, isFetching: isLoading } = useQuery<PermissionModule>(
        useMemo(() => ["permissionList"], []),
        async () => {
            const isPermission = true;
            const response = await permissionList(isPermission);
            
            // Override moduleName for "Change Company Password" to move it to "Company" section
            const data = response?.data;
            if (data) {
                const remappedData: PermissionModule = {};
                
                Object.entries(data).forEach(([moduleName, permissions]) => {
                    // Type assertion for permissions array
                    const permissionsArray = permissions as Permission[];
                    
                    permissionsArray.forEach((permission) => {
                        // Check if this is the "Change Company Password" permission
                        const isChangeCompanyPassword = 
                            permission.showName === "Change Company Password" ||
                            permission.showName === "تغيير كلمة مرور الشركة" ||
                            permission.showName === "कंपनी पासवर्ड बदलें" ||
                            permission.showName === "کمپنی پاس ورڈ تبدیل کریں";
                        
                        // Determine the target module name
                        let targetModuleName = moduleName;
                        
                        // Remap "Change Company Password" to "Company" section
                        if (isChangeCompanyPassword) {
                            // Map to appropriate "Company" translation based on current module name language
                            if (moduleName === "ملف الشركة") {
                                targetModuleName = "الشركة"; // Arabic: Company
                            } else if (moduleName === "कंपनी प्रोफ़ाइल") {
                                targetModuleName = "कंपनी"; // Hindi: Company
                            } else if (moduleName === "کمپنی پروفائل") {
                                targetModuleName = "کمپنی"; // Urdu: Company
                            } else {
                                targetModuleName = "Company"; // English: Company
                            }
                        }
                        
                        // Check if this is the "Change Sub Admin Password" permission
                        const isChangeSubAdminPassword = 
                            permission.showName === "Change Sub Admin Password" ||
                            permission.showName === "Change Sub-Admin Password" ||
                            permission.showName === "تغيير كلمة مرور المسؤول الفرعي" ||
                            permission.showName === "उप-व्यवस्थापक पासवर्ड बदलें" ||
                            permission.showName === "ذیلی منتظم پاس ورڈ تبدیل کریں";
                        
                        // Remap "Change Sub Admin Password" to existing "Roles & Permission" section (Admin and Sub-Admin only)
                        if (isChangeSubAdminPassword && [UserType.ADMIN, UserType.SUB_ADMIN].includes(adminData.userType)) {
                            // Find the existing "Roles & Permission" module name in the data
                            // by looking for any role-related permission's module
                            const existingRoleModule = Object.entries(data).find(([modName, perms]) => {
                                const permsArray = perms as Permission[];
                                return permsArray.some(p => 
                                    p.showName.includes("Role") || 
                                    p.showName.includes("الدور") || 
                                    p.showName.includes("भूमिका") || 
                                    p.showName.includes("کردار")
                                );
                            });
                            
                            if (existingRoleModule) {
                                // Use the exact module name from the existing role permissions
                                targetModuleName = existingRoleModule[0];
                            } else {
                                // Fallback: use language-appropriate name if no existing module found
                                if (moduleName === "المسؤول الفرعي" || moduleName.includes("المسؤول")) {
                                    targetModuleName = "الأدوار والأذونات";
                                } else if (moduleName === "उप-व्यवस्थापक" || moduleName.includes("व्यवस्थापक")) {
                                    targetModuleName = "भूमिकाएँ और अनुमतियाँ";
                                } else if (moduleName === "ذیلی منتظم" || moduleName.includes("منتظم")) {
                                    targetModuleName = "کردار اور اجازتیں";
                                } else {
                                    targetModuleName = "Roles & Permission";
                                }
                            }
                        }
                        
                        // Remap "Guard" module to "Employee"
                        if (moduleName === "Guard" || moduleName === "الحارس" || moduleName === "गार्ड" || moduleName === "گارڈ") {
                            if (moduleName === "الحارس") {
                                targetModuleName = "الموظف"; // Arabic: Employee
                            } else if (moduleName === "गार्ड") {
                                targetModuleName = "कर्मचारी"; // Hindi: Employee
                            } else if (moduleName === "گارڈ") {
                                targetModuleName = "ملازم"; // Urdu: Employee
                            } else {
                                targetModuleName = "Employee"; // English: Employee
                            }
                        }
                        
                        // Remap "Guard Type" module to "Employee Type"
                        if (moduleName === "Guard Type" || moduleName === "نوع الحارس" || moduleName === "गार्ड प्रकार" || moduleName === "گارڈ قسم") {
                            if (moduleName === "نوع الحارس") {
                                targetModuleName = "نوع الموظف"; // Arabic: Employee Type
                            } else if (moduleName === "गार्ड प्रकार") {
                                targetModuleName = "कर्मचारी प्रकार"; // Hindi: Employee Type
                            } else if (moduleName === "گارڈ قسم") {
                                targetModuleName = "ملازم قسم"; // Urdu: Employee Type
                            } else {
                                targetModuleName = "Employee Type"; // English: Employee Type
                            }
                        }
                        
                        // Add permission to the target module
                        if (!remappedData[targetModuleName]) {
                            remappedData[targetModuleName] = [];
                        }
                        remappedData[targetModuleName].push(permission);
                    });
                });
                
                return remappedData;
            }
            
            return data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            roleId: roleData?.allPermission?._id,
            roleName: roleData?.allPermission?.roleName || "",
            permissionIds: roleData?.allPermission?.permissions?.map((p: any) => p._id) || [],
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            try {
                await editRoleApi(values);
            } catch (error) {
                setBtnLoading(false);
            }
        },
    });

    // Add role
    const { mutateAsync: editRoleApi } = useMutation(
        async (data: EditRolePayload) => {
            return await editRole(data);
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
                : values.permissionIds.filter((id: any) => !permissionIds.includes(id))
        );
    };

    if (showError404 || (!roleId && !roleFetching)) {
        return <Error404Container />;
    }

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
                                                                : values.permissionIds.filter((id: any) => !allPermissions.includes(id))
                                                        );
                                                    }}
                                                />
                                                <label htmlFor="permission-select-all" className="ml-2 block text-sm font-medium">
                                                    {t("role.select_all_permission")}
                                                    <span className="text-red-600">*</span>
                                                </label>
                                            </div>
                                        </div>

                                        {/* Module Permissions */}
                                        {Object.entries(permissionData || {}).map(
                                            ([moduleName, permissions]: [string, Permission[]]) => {
                                                // Filter out "Change Company Password" for Company and Supervisor users
                                                const isCompanyOrSupervisor = [UserType.COMPANY, UserType.SUPERVISOR].includes(adminData.userType);
                                                
                                                const filteredPermissions = permissions.filter((permission) => {
                                                    // Check if this is the "Change Company Password" permission
                                                    const isChangeCompanyPassword = 
                                                        permission.showName === "Change Company Password" ||
                                                        permission.showName === "تغيير كلمة مرور الشركة" ||
                                                        permission.showName === "कंपनी पासवर्ड बदलें" ||
                                                        permission.showName === "کمپنی پاس ورڈ تبدیل کریں";
                                                    
                                                    // Hide it for Company and Supervisor users
                                                    if (isChangeCompanyPassword && isCompanyOrSupervisor) {
                                                        return false;
                                                    }
                                                    
                                                    // Check if this is the "Change Admin Password" permission
                                                    const isChangeAdminPassword = 
                                                        permission.showName === "Change Admin Password" ||
                                                        permission.showName === "تغيير كلمة مرور المسؤول" ||
                                                        permission.showName === "व्यवस्थापक पासवर्ड बदलें" ||
                                                        permission.showName === "ایڈمن پاس ورڈ تبدیل کریں";
                                                    
                                                    // Hide "Change Admin Password" for Company and Supervisor users
                                                    if (isChangeAdminPassword && [UserType.COMPANY, UserType.SUPERVISOR].includes(adminData.userType)) {
                                                        return false;
                                                    }
                                                    
                                                    return true;
                                                });

                                                // Skip rendering the module if no permissions remain after filtering
                                                if (filteredPermissions.length === 0) {
                                                    return null;
                                                }

                                                return (
                                                    <div key={moduleName} className="mb-4 border-b pb-2">
                                                        {/* Module Name with Select All */}

                                                        <div className="flex items-center justify-between mb-4">
                                                            <div className="flex items-center">
                                                                <Input
                                                                    type="checkbox"
                                                                    checked={filteredPermissions.every((perm) =>
                                                                        values.permissionIds.includes(perm._id)
                                                                    )}
                                                                    onChange={(e) =>
                                                                        handleModuleSelectChange(filteredPermissions, e.target.checked)
                                                                    }
                                                                />
                                                                <h3 className="block text-sm font-bold ml-2">{moduleName}</h3>
                                                            </div>
                                                        </div>

                                                        {/* Permissions List */}
                                                        <div>
                                                            <div className="flex flex-wrap">
                                                                {filteredPermissions.map((permission, index) => (
                                                                    <div
                                                                        key={permission._id}
                                                                        className="flex items-center space-x-2 w-1/4 mb-2"
                                                                    >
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
                                                                                            (id: any) => id !== permission._id
                                                                                        )
                                                                                );
                                                                            }}
                                                                        />
                                                                        <span className="block text-sm font-medium">
                                                                            {permission.showName}
                                                                        </span>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            }
                                        )}
                                        <ErrorMessage
                                            name="permissionIds"
                                            component="span"
                                            className="pt-1 text-red-500 text-md"
                                        />
                                    </div>

                                    {/* Submit Button */}
                                    <CardFooter className="p-0 xl:p-0 flex items-center justify-end">
                                        <Button disabled={btnLoading} type="submit" className="min-w-28">
                                            {btnLoading ? <Loader /> : t("common.update")}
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

export default RoleEdit;
