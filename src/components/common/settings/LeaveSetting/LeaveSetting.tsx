"use client";

import { createLeaveSettings, CreateLeaveSettingsPayload, getLeaveSetting } from "@/actions/profileAction";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { leaveSettingValidationSchema } from "@/validation/validations";
// import { leaveSettingsValidationSchema } from "@/validation/validations";
import { ErrorMessage, FormikProvider, useFormik } from "formik";
import { Loader } from "lucide-react";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import Loading2 from "../../loader2";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";

const LeaveSettings = ({ t }: { t: (key: string) => string }) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const [btnLoading, setBtnLoading] = useState(false);
    const queryClient = useQueryClient();

    const { data: leaveSettingData, isFetching } = useQuery(
        useMemo(() => ["getLeaveSettingData"], []),
        async () => {
            const response = await getLeaveSetting({});
            if (response?.status == 2) {
                handleApiError(response);
            }
            return response?.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    const schema = leaveSettingValidationSchema(t);
    const { mutateAsync: createLeaveSettingsApi, isLoading: isLeaveSettingLoading } = useMutation(
        async (data: CreateLeaveSettingsPayload) => {
            const response = await createLeaveSettings(data);
            return response;
        },
        {
            onSuccess: (response) => {
                const errorStatus = response?.status;
                if (errorStatus == 2) {
                    handleApiError(response?.error, setFieldError);
                } else {
                    toast.success(response.message);
                    // Reset form dirty state after successful save
                    formik.resetForm({
                        values: formik.values,
                    });
                    // Optionally refetch the data to get updated values from server
                    queryClient.invalidateQueries(["getLeaveSettingData"]);
                }
                setBtnLoading(false);
            },
            onError: (error: any) => {
                console.log(error);
                setBtnLoading(false);
            },
            onSettled: () => {
                setBtnLoading(false);
            },
        }
    );

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            annualPaidLeave: leaveSettingData?.annualPaidLeave ?? "",
            annualCompOffsLeave: leaveSettingData?.annualCompOffsLeave ?? "",
            annualFloaterLeave: leaveSettingData?.annualFloaterLeave ?? "",
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            try {
                await createLeaveSettingsApi(values);
            } catch (error) {
                setBtnLoading(false);
            }
        },
    });

    const { handleSubmit, getFieldProps, setFieldError, setFieldValue, values } = formik;

    return (
        <div className="flex justify-start">
            <Card className="w-full max-w-md">
                {isFetching || isLeaveSettingLoading ? (
                    <Loading2 />
                ) : (
                    <>
                        <CardContent>
                            <FormikProvider value={formik}>
                                <form onSubmit={handleSubmit} className="">
                                    <div className="space-y-4">
                                        <div>
                                            <label htmlFor="annualPaidLeave" className="block text-sm font-medium mb-2">
                                                {t("leaveSettings.annualPaidLeave")}
                                            </label>
                                            <Input
                                                id="annualPaidLeave"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                placeholder={t("leaveSettings.annualPaidLeavePlaceholder")}
                                                {...getFieldProps("annualPaidLeave")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    // Only allow integers (no decimal points)
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("annualPaidLeave", value === "" ? "" : parseInt(value));
                                                    }
                                                }}
                                            />
                                            <ErrorMessage
                                                name="annualPaidLeave"
                                                component="span"
                                                className="text-red-600 text-sm"
                                            />
                                        </div>

                                        <div>
                                            <label htmlFor="annualCompOffsLeave" className="block text-sm font-medium mb-2">
                                                {t("leaveSettings.annualCompOffsLeave")}
                                            </label>
                                            <Input
                                                id="annualCompOffsLeave"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                placeholder={t("leaveSettings.annualCompOffsLeave")}
                                                {...getFieldProps("annualCompOffsLeave")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    // Only allow integers (no decimal points)
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("annualCompOffsLeave", value === "" ? "" : parseInt(value));
                                                    }
                                                }}
                                            />
                                            <ErrorMessage
                                                name="annualCompOffsLeave"
                                                component="span"
                                                className="text-red-600 text-sm"
                                            />
                                        </div>

                                        <div>
                                            <label htmlFor="annualFloaterLeave" className="block text-sm font-medium mb-2">
                                                {t("leaveSettings.annualFloaterLeave")}
                                            </label>
                                            <Input
                                                id="annualFloaterLeave"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                placeholder={t("leaveSettings.annualFloaterLeavePlaceholder")}
                                                {...getFieldProps("annualFloaterLeave")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    // Only allow integers (no decimal points)
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("annualFloaterLeave", value === "" ? "" : parseInt(value));
                                                    }
                                                }}
                                            />
                                            <ErrorMessage
                                                name="annualFloaterLeave"
                                                component="span"
                                                className="text-red-600 text-sim"
                                            />
                                        </div>
                                        {([UserType.COMPANY].includes(adminData.userType) ||
                                            ([UserType.SUPERVISOR].includes(adminData.userType) &&
                                                permissions.includes("leave_setting_update"))) && (
                                                <Button type="submit" disabled={btnLoading || !formik.dirty} className="w-full">
                                                    {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("auth.save")}
                                                </Button>
                                            )}
                                    </div>
                                </form>
                            </FormikProvider>
                        </CardContent>
                    </>
                )}
            </Card>
        </div>
    );
};

export default LeaveSettings;
