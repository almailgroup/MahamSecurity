"use client";

/*
 * Legacy annual leave settings module (annualPaidLeave, annualCompOffsLeave, annualFloaterLeave)
 * removed — leave balances are managed via company leave policy per guard.
 *
 * Pending leave reminder settings UI temporarily disabled on frontend.
 */

const LeaveSettings = ({ t }: { t: (key: string) => string }) => {
    return null;

    /*
    import { getCompanySettings, updateLeaveReminderSetting } from "@/actions/profileAction";
    import { Button } from "@/components/ui/button";
    import { Card, CardContent } from "@/components/ui/card";
    import { Input } from "@/components/ui/input";
    import { handleApiError } from "@/lib/validation";
    import { Loader } from "lucide-react";
    import { useMemo, useState } from "react";
    import { useQuery, useQueryClient } from "react-query";
    import { toast } from "react-toastify";
    import Loading2 from "../../loader2";
    import { UserType } from "@/actions/clientCommon";
    import { useAuthStore } from "@/hooks/useAuthStore";
    import permissionProvider from "@/context/PermissionProvider";

    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const [reminderLoading, setReminderLoading] = useState(false);
    const [reminderMinutes, setReminderMinutes] = useState<string>("1440");
    const queryClient = useQueryClient();

    const canUpdateReminderSettings =
        [UserType.COMPANY].includes(adminData.userType) ||
        ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("company_setting_update"));

    const { isFetching: reminderFetching } = useQuery(
        useMemo(() => ["getCompanySettingData"], []),
        async () => {
            const response = await getCompanySettings();
            if (response?.status === 2) {
                handleApiError(response);
                return null;
            }
            return response?.data;
        },
        {
            enabled: [UserType.COMPANY, UserType.COMPANY_ROLE].includes(adminData.userType),
            refetchOnWindowFocus: false,
            onSuccess: (data) => {
                if (data?.leavePendingReminderIntervalMinutes != null) {
                    setReminderMinutes(String(data.leavePendingReminderIntervalMinutes));
                }
            },
        }
    );

    const handleSaveReminder = async () => {
        const minutes = Number(reminderMinutes);
        if (!minutes || minutes < 1) {
            toast.error(t("leaveSettings.reminderIntervalInvalid"));
            return;
        }
        setReminderLoading(true);
        try {
            const response = await updateLeaveReminderSetting(minutes);
            if (response?.status === 2) {
                handleApiError(response);
            } else {
                toast.success(response.message || t("leaveSettings.reminderSaved"));
                queryClient.invalidateQueries(["getCompanySettingData"]);
            }
        } finally {
            setReminderLoading(false);
        }
    };

    return (
        <div className="flex flex-col gap-6 justify-start max-w-md w-full">
            {[UserType.COMPANY, UserType.COMPANY_ROLE].includes(adminData.userType) && (
                <Card className="w-full">
                    <CardContent className="pt-6">
                        {reminderFetching ? (
                            <Loading2 />
                        ) : (
                            <div className="space-y-4">
                                <div>
                                    <h3 className="text-base font-semibold mb-1">{t("leaveSettings.reminderTitle")}</h3>
                                    <p className="text-sm text-muted-foreground mb-3">
                                        {t("leaveSettings.reminderDescription")}
                                    </p>
                                    <label htmlFor="leavePendingReminderIntervalMinutes" className="block text-sm font-medium mb-2">
                                        {t("leaveSettings.reminderIntervalMinutes")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <Input
                                        id="leavePendingReminderIntervalMinutes"
                                        type="number"
                                        min={1}
                                        value={reminderMinutes}
                                        onChange={(e) => setReminderMinutes(e.target.value)}
                                        placeholder={t("leaveSettings.reminderIntervalPlaceholder")}
                                    />
                                    <p className="text-xs text-muted-foreground mt-2">
                                        {t("leaveSettings.reminderIntervalHint")}
                                    </p>
                                </div>
                                {canUpdateReminderSettings && (
                                    <Button type="button" onClick={handleSaveReminder} disabled={reminderLoading} className="w-full">
                                        {reminderLoading ? (
                                            <Loader className="w-4 h-4 animate-spin" />
                                        ) : (
                                            t("leaveSettings.saveReminder")
                                        )}
                                    </Button>
                                )}
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}
        </div>
    );
    */
};

export default LeaveSettings;
