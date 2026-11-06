"use client";

import { getAdminSetting, updateAdminSetting } from "@/actions/adminSettingAction";
import { UserType } from "@/actions/clientCommon";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import permissionProvider from "@/context/PermissionProvider";
import { useAuthStore } from "@/hooks/useAuthStore";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { adminCommonSettingValidationSchema } from "@/validation/validations";
import { ErrorMessage, FormikProvider, useFormik } from "formik";
import { Loader } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import Loading2 from "../loader2";

const DEFAULT_REMINDER_INTERVAL = 1440;
const DEFAULT_ESCALATION_INTERVAL = 2880;

const AdminSetting = ({ t }: { t: (key: string) => string }) => {
    const queryClient = useQueryClient();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const canUpdate =
        Number(adminData?.userType) === UserType.ADMIN ||
        permissions.includes("common_setting_update");

    const { data: setting, isFetching } = useQuery(
        ["adminSetting"],
        async () => {
            const response = await getAdminSetting();
            if (response?.status === 2) {
                handleApiError(response);
                return null;
            }
            return response?.data;
        },
        { refetchOnWindowFocus: false }
    );

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            supportTicketReminderInterval:
                setting?.supportTicketReminderInterval ?? DEFAULT_REMINDER_INTERVAL,
            supportTicketEscalationInterval:
                setting?.supportTicketEscalationInterval ?? DEFAULT_ESCALATION_INTERVAL,
        },
        validateOnBlur: false,
        validate: createZodValidator(adminCommonSettingValidationSchema(t)),
        onSubmit: async (values) => {
            await saveSetting(values);
        },
    });

    const { mutateAsync: saveSetting, isLoading } = useMutation(updateAdminSetting, {
        onSuccess: (response) => {
            if (response?.status === 2) {
                handleApiError(response, formik.setFieldError);
                return;
            }
            toast.success(response?.message);
            formik.resetForm({ values: formik.values });
            queryClient.invalidateQueries(["adminSetting"]);
        },
    });

    const setNumericField = (
        field: "supportTicketReminderInterval" | "supportTicketEscalationInterval",
        value: string
    ) => {
        if (/^\d*$/.test(value)) {
            formik.setFieldValue(field, value === "" ? "" : Number(value));
        }
    };

    if (isFetching) return <Loading2 />;

    return (
        <div className="grid grid-cols-12">
            <Card className="col-span-12 md:col-span-6 lg:col-span-4">
                <CardContent>
                    <FormikProvider value={formik}>
                        <form onSubmit={formik.handleSubmit}>
                            <div className="space-y-4">
                                <div>
                                    <label
                                        htmlFor="supportTicketReminderInterval"
                                        className="block text-md font-medium mb-2"
                                    >
                                        {t("admin_support_setting.reminder_interval")}
                                    </label>
                                    <Input
                                        readOnly={!canUpdate}
                                        id="supportTicketReminderInterval"
                                        type="text"
                                        inputMode="numeric"
                                        pattern="\d*"
                                        maxLength={5}
                                        value={formik.values.supportTicketReminderInterval}
                                        placeholder={t(
                                            "admin_support_setting.enter_reminder_interval"
                                        )}
                                        onChange={(event) =>
                                            setNumericField(
                                                "supportTicketReminderInterval",
                                                event.target.value
                                            )
                                        }
                                    />
                                    <p className="text-xs text-gray-500 mt-1">
                                        {t("admin_support_setting.reminder_note")}
                                    </p>
                                    <ErrorMessage
                                        name="supportTicketReminderInterval"
                                        component="span"
                                        className="text-red-600 text-sm block mt-1"
                                    />
                                </div>

                                <div>
                                    <label
                                        htmlFor="supportTicketEscalationInterval"
                                        className="block text-md font-medium mb-2"
                                    >
                                        {t("admin_support_setting.escalation_interval")}
                                    </label>
                                    <Input
                                        readOnly={!canUpdate}
                                        id="supportTicketEscalationInterval"
                                        type="text"
                                        inputMode="numeric"
                                        pattern="\d*"
                                        maxLength={5}
                                        value={formik.values.supportTicketEscalationInterval}
                                        placeholder={t(
                                            "admin_support_setting.enter_escalation_interval"
                                        )}
                                        onChange={(event) =>
                                            setNumericField(
                                                "supportTicketEscalationInterval",
                                                event.target.value
                                            )
                                        }
                                    />
                                    <p className="text-xs text-gray-500 mt-1">
                                        {t("admin_support_setting.escalation_note")}
                                    </p>
                                    <ErrorMessage
                                        name="supportTicketEscalationInterval"
                                        component="span"
                                        className="text-red-600 text-sm block mt-1"
                                    />
                                </div>

                                {canUpdate && (
                                    <Button
                                        type="submit"
                                        className="w-full"
                                        disabled={isLoading || !formik.dirty}
                                    >
                                        {isLoading ? (
                                            <Loader className="w-4 h-4 animate-spin" />
                                        ) : (
                                            t("auth.save")
                                        )}
                                    </Button>
                                )}
                            </div>
                        </form>
                    </FormikProvider>
                </CardContent>
            </Card>
        </div>
    );
};

export default AdminSetting;
