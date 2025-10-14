"use client";

import {
    createAttendanceSettings,
    CreateAttendanceSettingsPayload,
    getAttandanceSetting,
} from "@/actions/profileAction";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { adminSettingValidationSchema } from "@/validation/validations";
import { ErrorMessage, FormikProvider, useFormik } from "formik";
import { Loader } from "lucide-react";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import Loading2 from "../../loader2";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";

const CommonSetting = ({ t }: { t: (key: string) => string }) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const [btnLoading, setBtnLoading] = useState(false);
    const queryClient = useQueryClient();

    const { data: attendanceSettingData, isFetching } = useQuery(
        useMemo(() => ["getAttendanceSettingData"], []),
        async () => {
            const response = await getAttandanceSetting();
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

    const schema = adminSettingValidationSchema(t);
    const { mutateAsync: createLeaveSettingsApi, isLoading: isLeaveSettingLoading } = useMutation(
        async (data: CreateAttendanceSettingsPayload) => {
            const response = await createAttendanceSettings(data);
            return response;
        },
        {
            onSuccess: (response) => {
                const errorStatus = response?.status;
                if (errorStatus == 2) {
                    handleApiError(response, setFieldError);
                } else {
                    toast.success(response.message);
                    // Reset form dirty state after successful save
                    formik.resetForm({
                        values: formik.values,
                    });
                    // Optionally refetch the data to get updated values from server
                    queryClient.invalidateQueries(["getAttendanceSettingData"]);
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
            type: attendanceSettingData?.[0]?.type ?? 1,
            days: attendanceSettingData?.[0]?.days ?? "",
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
                                            <label htmlFor="days" className="block text-md font-medium mb-2">
                                                {t("common_setting.attendance_days")}
                                            </label>
                                            <Input
                                                id="days"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                placeholder={t("common_setting.enter_days")}
                                                {...getFieldProps("days")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    // Only allow integers (no decimal points)
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("days", value === "" ? "" : parseInt(value));
                                                    }
                                                }}
                                            />
                                            <ErrorMessage name="days" component="span" className="text-red-600 text-sim" />
                                        </div>
                                        {([UserType.COMPANY].includes(adminData.userType) ||
                                            ([UserType.SUPERVISOR].includes(adminData.userType) &&
                                                permissions.includes("common_setting_update"))) && (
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

export default CommonSetting;
