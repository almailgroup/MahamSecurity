"use client";

import {
    createAttendanceSettings,
    CreateAttendanceSettingsPayload,
    getAttandanceSetting,
} from "@/actions/profileAction";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { fireSwal } from "@/lib/swal";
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

const DEFAULT_EARLY_CHECK_IN_MINUTES = 30;
const DEFAULT_AUTO_CHECKOUT_AFTER_SHIFT_MINUTES = 120;

const normalizeAttendanceSettingsPayload = (
    values: CreateAttendanceSettingsPayload
): CreateAttendanceSettingsPayload => {
    const toNumber = (value: unknown, fallback?: number) => {
        if (value === "" || value === null || value === undefined) {
            return fallback;
        }
        return typeof value === "number" ? value : Number(value);
    };

    return {
        ...values,
        type: toNumber(values.type, 1) as number,
        earlyCheckInTime: toNumber(values.earlyCheckInTime, DEFAULT_EARLY_CHECK_IN_MINUTES),
        autoCheckoutAfterShiftMinutes: toNumber(
            values.autoCheckoutAfterShiftMinutes,
            DEFAULT_AUTO_CHECKOUT_AFTER_SHIFT_MINUTES
        ),
        profileUpdateThreshold: toNumber(values.profileUpdateThreshold),
        accountDeleteThreshold: toNumber(values.accountDeleteThreshold),
        leaveEscalationThreshold: toNumber(values.leaveEscalationThreshold),
        attendanceApprovalEscalationThreshold: toNumber(values.attendanceApprovalEscalationThreshold),
        supportTicketReminderInterval: toNumber(values.supportTicketReminderInterval),
        supportTicketEscalationInterval: toNumber(values.supportTicketEscalationInterval),
        complaintReminderMinutes: toNumber(values.complaintReminderMinutes),
        complaintEscalationMinutes: toNumber(values.complaintEscalationMinutes),
        leavePendingReminderIntervalMinutes: toNumber(values.leavePendingReminderIntervalMinutes, 1440),
        incidentReminderMinutes: toNumber(values.incidentReminderMinutes),
        incidentAutoUnassignMinutes: toNumber(values.incidentAutoUnassignMinutes),
        guardOneTimeTaskReminderMinutes: toNumber(values.guardOneTimeTaskReminderMinutes),
        guardDailyTaskReminderMinutes: toNumber(values.guardDailyTaskReminderMinutes),
        guardWeeklyTaskReminderMinutes: toNumber(values.guardWeeklyTaskReminderMinutes),
        siteOneTimeTaskReminderMinutes: toNumber(values.siteOneTimeTaskReminderMinutes),
        siteDailyTaskReminderMinutes: toNumber(values.siteDailyTaskReminderMinutes),
        siteWeeklyTaskReminderMinutes: toNumber(values.siteWeeklyTaskReminderMinutes),
        guardAssetReturnEnabled: Boolean(values.guardAssetReturnEnabled),
        guardLeavePolicyVisible: Boolean(values.guardLeavePolicyVisible),
        applyTo: values.applyTo,
    };
};

const CommonSetting = ({ t }: { t: (key: string) => string }) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const canUpdate =
        [UserType.COMPANY].includes(adminData.userType) ||
        ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
            permissions.includes("common_setting_update"));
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
            earlyCheckInTime: attendanceSettingData?.[0]?.earlyCheckInTime ?? DEFAULT_EARLY_CHECK_IN_MINUTES,
            autoCheckoutAfterShiftMinutes:
                attendanceSettingData?.[0]?.autoCheckoutAfterShiftMinutes ?? DEFAULT_AUTO_CHECKOUT_AFTER_SHIFT_MINUTES,
            profileUpdateThreshold: attendanceSettingData?.[0]?.profileUpdateThreshold ?? "",
            accountDeleteThreshold: attendanceSettingData?.[0]?.accountDeleteThreshold ?? "",
            leaveEscalationThreshold: attendanceSettingData?.[0]?.leaveEscalationThreshold ?? 2880,
            attendanceApprovalEscalationThreshold:
                attendanceSettingData?.[0]?.attendanceApprovalEscalationThreshold ?? 2880,
            supportTicketReminderInterval: attendanceSettingData?.[0]?.supportTicketReminderInterval ?? "",
            supportTicketEscalationInterval: attendanceSettingData?.[0]?.supportTicketEscalationInterval ?? "",
            complaintReminderMinutes: attendanceSettingData?.[0]?.complaintReminderMinutes ?? "",
            complaintEscalationMinutes: attendanceSettingData?.[0]?.complaintEscalationMinutes ?? "",
            leavePendingReminderIntervalMinutes:
                attendanceSettingData?.[0]?.leavePendingReminderIntervalMinutes ?? 1440,
            incidentReminderMinutes: attendanceSettingData?.[0]?.incidentReminderMinutes ?? "",
            incidentAutoUnassignMinutes: attendanceSettingData?.[0]?.incidentAutoUnassignMinutes ?? "",
            guardOneTimeTaskReminderMinutes: attendanceSettingData?.[0]?.guardOneTimeTaskReminderMinutes ?? "",
            guardDailyTaskReminderMinutes: attendanceSettingData?.[0]?.guardDailyTaskReminderMinutes ?? "",
            guardWeeklyTaskReminderMinutes: attendanceSettingData?.[0]?.guardWeeklyTaskReminderMinutes ?? "",
            siteOneTimeTaskReminderMinutes: attendanceSettingData?.[0]?.siteOneTimeTaskReminderMinutes ?? "",
            siteDailyTaskReminderMinutes: attendanceSettingData?.[0]?.siteDailyTaskReminderMinutes ?? "",
            siteWeeklyTaskReminderMinutes: attendanceSettingData?.[0]?.siteWeeklyTaskReminderMinutes ?? "",
            guardAssetReturnEnabled: Boolean(attendanceSettingData?.[0]?.guardAssetReturnEnabled),
            guardLeavePolicyVisible: Boolean(attendanceSettingData?.[0]?.guardLeavePolicyVisible),
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            try {
                const previousAssetReturn = Boolean(attendanceSettingData?.[0]?.guardAssetReturnEnabled);
                const nextAssetReturn = Boolean(values.guardAssetReturnEnabled);
                let applyTo: 0 | 1 | undefined;

                const assetReturnChanged = previousAssetReturn !== nextAssetReturn;

                if (assetReturnChanged) {
                    const result = await fireSwal({
                        title: t("common_setting.apply_guard_asset_return_title"),
                        html: `<p class="text-sm mb-2">${t("common_setting.apply_guard_asset_return")}</p>
                            <p class="text-xs text-left mb-1"><strong>${t("common_setting.all_employees")}</strong> — ${t("common_setting.all_employees_asset_return_desc")}</p>
                            <p class="text-xs text-left"><strong>${t("common_setting.new_employees")}</strong> — ${t("common_setting.new_employees_asset_return_desc")}</p>`,
                        icon: "question",
                        showDenyButton: true,
                        showCancelButton: true,
                        confirmButtonText: t("common_setting.all_employees"),
                        denyButtonText: t("common_setting.new_employees"),
                        cancelButtonText: t("common.cancel"),
                        focusConfirm: false,
                    });

                    if (result.isDismissed) {
                        setBtnLoading(false);
                        return;
                    }
                    applyTo = result.isConfirmed ? 1 : 0;
                }

                await createLeaveSettingsApi(
                    normalizeAttendanceSettingsPayload({
                        ...values,
                        applyTo,
                    })
                );
            } catch (error) {
                setBtnLoading(false);
            }
        },
    });

    const { handleSubmit, getFieldProps, setFieldError, setFieldValue, values } = formik;

    return (
        <div className="flex justify-start">
            <Card className="w-full max-w-7xl">
                {isFetching || isLeaveSettingLoading ? (
                    <Loading2 />
                ) : (
                    <>
                        <CardContent>
                            <FormikProvider value={formik}>
                                <form onSubmit={handleSubmit} className="">
                                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 [&>div]:min-w-0 [&>div>p]:cursor-pointer [&>div>p]:truncate">
                                        <div>
                                            <label htmlFor="earlyCheckInTime" className="block text-md font-medium mb-2">
                                                {t("common_setting.early_checkin_time")}
                                            </label>
                                            <Input
                                                readOnly={!canUpdate}
                                                id="earlyCheckInTime"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={3}
                                                placeholder={t("common_setting.enter_early_checkin_time")}
                                                {...getFieldProps("earlyCheckInTime")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("earlyCheckInTime", value === "" ? "" : parseInt(value));
                                                    }
                                                }}
                                            />
                                            <p className="text-xs text-gray-500 mt-1" title={t("common_setting.early_checkin_note")}>{t("common_setting.early_checkin_note")}</p>
                                            <ErrorMessage name="earlyCheckInTime" component="span" className="text-red-600 text-sm block mt-1" />
                                        </div>
                                        {/* Auto check-out after shift — hidden for now
                                        <div>
                                            <label
                                                htmlFor="autoCheckoutAfterShiftMinutes"
                                                className="block text-md font-medium mb-2"
                                            >
                                                {t("common_setting.auto_checkout_after_shift")}
                                            </label>
                                            <Input
                                                id="autoCheckoutAfterShiftMinutes"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={3}
                                                placeholder={t("common_setting.enter_auto_checkout_after_shift")}
                                                {...getFieldProps("autoCheckoutAfterShiftMinutes")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue(
                                                            "autoCheckoutAfterShiftMinutes",
                                                            value === "" ? "" : parseInt(value)
                                                        );
                                                    }
                                                }}
                                            />
                                            <p
                                                className="text-xs text-gray-500 mt-1"
                                                title={t("common_setting.auto_checkout_after_shift_note")}
                                            >
                                                {t("common_setting.auto_checkout_after_shift_note")}
                                            </p>
                                            <ErrorMessage
                                                name="autoCheckoutAfterShiftMinutes"
                                                component="span"
                                                className="text-red-600 text-sm block mt-1"
                                            />
                                        </div>
                                        */}

                                        <div>
                                            <label htmlFor="supportTicketReminderInterval" className="block text-md font-medium mb-2">
                                                {t("common_setting.support_ticket_reminder_interval")}
                                            </label>
                                            <Input
                                                readOnly={!canUpdate}
                                                id="supportTicketReminderInterval"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={5}
                                                placeholder={t("common_setting.enter_support_ticket_reminder_interval")}
                                                {...getFieldProps("supportTicketReminderInterval")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("supportTicketReminderInterval", value === "" ? "" : parseInt(value));
                                                    }
                                                }}
                                            />
                                            <p className="text-xs text-gray-500 mt-1" title={t("common_setting.support_ticket_reminder_interval_note")}>{t("common_setting.support_ticket_reminder_interval_note")}</p>
                                            <ErrorMessage name="supportTicketReminderInterval" component="span" className="text-red-600 text-sm block mt-1" />
                                        </div>
                                        <div>
                                            <label htmlFor="supportTicketEscalationInterval" className="block text-md font-medium mb-2">
                                                {t("common_setting.support_ticket_escalation_interval")}
                                            </label>
                                            <Input
                                                readOnly={!canUpdate}
                                                id="supportTicketEscalationInterval"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={5}
                                                placeholder={t("common_setting.enter_support_ticket_escalation_interval")}
                                                {...getFieldProps("supportTicketEscalationInterval")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("supportTicketEscalationInterval", value === "" ? "" : parseInt(value));
                                                    }
                                                }}
                                            />
                                            <p className="text-xs text-gray-500 mt-1" title={t("common_setting.support_ticket_escalation_interval_note")}>{t("common_setting.support_ticket_escalation_interval_note")}</p>
                                            <ErrorMessage name="supportTicketEscalationInterval" component="span" className="text-red-600 text-sm block mt-1" />
                                        </div>
                                        <div>
                                            <label htmlFor="profileUpdateThreshold" className="block text-md font-medium mb-2">
                                                {t("common_setting.profile_update_threshold")}
                                            </label>
                                            <Input
                                                readOnly={!canUpdate}
                                                id="profileUpdateThreshold"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={5}
                                                placeholder={t("common_setting.enter_profile_update_threshold")}
                                                {...getFieldProps("profileUpdateThreshold")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("profileUpdateThreshold", value === "" ? "" : parseInt(value));
                                                    }
                                                }}
                                            />
                                            <p className="text-xs text-gray-500 mt-1" title={t("common_setting.profile_update_threshold_note")}>{t("common_setting.profile_update_threshold_note")}</p>
                                            <ErrorMessage name="profileUpdateThreshold" component="span" className="text-red-600 text-sm block mt-1" />
                                        </div>
                                        <div>
                                            <label htmlFor="accountDeleteThreshold" className="block text-md font-medium mb-2">
                                                {t("common_setting.account_delete_threshold")}
                                            </label>
                                            <Input
                                                readOnly={!canUpdate}
                                                id="accountDeleteThreshold"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={5}
                                                placeholder={t("common_setting.enter_account_delete_threshold")}
                                                {...getFieldProps("accountDeleteThreshold")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("accountDeleteThreshold", value === "" ? "" : parseInt(value));
                                                    }
                                                }}
                                            />
                                            <p className="text-xs text-gray-500 mt-1" title={t("common_setting.account_delete_threshold_note")}>{t("common_setting.account_delete_threshold_note")}</p>
                                            <ErrorMessage name="accountDeleteThreshold" component="span" className="text-red-600 text-sm block mt-1" />
                                        </div>
                                        <div>
                                            <label htmlFor="leaveEscalationThreshold" className="block text-md font-medium mb-2">
                                                {t("common_setting.leave_escalation_threshold")}
                                            </label>
                                            <Input
                                                readOnly={!canUpdate}
                                                id="leaveEscalationThreshold"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={5}
                                                placeholder={t("common_setting.enter_leave_escalation_threshold")}
                                                {...getFieldProps("leaveEscalationThreshold")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("leaveEscalationThreshold", value === "" ? "" : parseInt(value));
                                                    }
                                                }}
                                            />
                                            <p className="text-xs text-gray-500 mt-1" title={t("common_setting.leave_escalation_threshold_note")}>{t("common_setting.leave_escalation_threshold_note")}</p>
                                            <ErrorMessage name="leaveEscalationThreshold" component="span" className="text-red-600 text-sm block mt-1" />
                                        </div>
                                        <div>
                                            <label htmlFor="attendanceApprovalEscalationThreshold" className="block text-md font-medium mb-2">
                                                {t("common_setting.attendance_approval_escalation_threshold")}
                                            </label>
                                            <Input
                                                readOnly={!canUpdate}
                                                id="attendanceApprovalEscalationThreshold"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={5}
                                                placeholder={t("common_setting.enter_attendance_approval_escalation_threshold")}
                                                {...getFieldProps("attendanceApprovalEscalationThreshold")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("attendanceApprovalEscalationThreshold", value === "" ? "" : parseInt(value));
                                                    }
                                                }}
                                            />
                                            <p className="text-xs text-gray-500 mt-1" title={t("common_setting.attendance_approval_escalation_threshold_note")}>{t("common_setting.attendance_approval_escalation_threshold_note")}</p>
                                            <ErrorMessage name="attendanceApprovalEscalationThreshold" component="span" className="text-red-600 text-sm block mt-1" />
                                        </div>
                                        <div>
                                            <label htmlFor="complaintReminderMinutes" className="block text-md font-medium mb-2">
                                                {t("common_setting.complaint_reminder_interval")}
                                            </label>
                                            <Input
                                                readOnly={!canUpdate}
                                                id="complaintReminderMinutes"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={5}
                                                placeholder={t("common_setting.enter_complaint_reminder_interval")}
                                                {...getFieldProps("complaintReminderMinutes")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("complaintReminderMinutes", value === "" ? "" : parseInt(value));
                                                    }
                                                }}
                                            />
                                            <p className="text-xs text-gray-500 mt-1" title={t("common_setting.complaint_reminder_interval_note")}>{t("common_setting.complaint_reminder_interval_note")}</p>
                                            <ErrorMessage name="complaintReminderMinutes" component="span" className="text-red-600 text-sm block mt-1" />
                                        </div>
                                        <div>
                                            <label htmlFor="complaintEscalationMinutes" className="block text-md font-medium mb-2">
                                                {t("common_setting.complaint_escalation_interval")}
                                            </label>
                                            <Input
                                                readOnly={!canUpdate}
                                                id="complaintEscalationMinutes"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={5}
                                                placeholder={t("common_setting.enter_complaint_escalation_interval")}
                                                {...getFieldProps("complaintEscalationMinutes")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("complaintEscalationMinutes", value === "" ? "" : parseInt(value));
                                                    }
                                                }}
                                            />
                                            <p className="text-xs text-gray-500 mt-1" title={t("common_setting.complaint_escalation_interval_note")}>{t("common_setting.complaint_escalation_interval_note")}</p>
                                            <ErrorMessage name="complaintEscalationMinutes" component="span" className="text-red-600 text-sm block mt-1" />
                                        </div>
                                        <div>
                                            <label htmlFor="leavePendingReminderIntervalMinutes" className="block text-md font-medium mb-2">
                                                {t("common_setting.leave_pending_reminder_interval")}
                                            </label>
                                            <Input
                                                readOnly={!canUpdate}
                                                id="leavePendingReminderIntervalMinutes"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={5}
                                                placeholder={t("common_setting.enter_leave_pending_reminder_interval")}
                                                {...getFieldProps("leavePendingReminderIntervalMinutes")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue(
                                                            "leavePendingReminderIntervalMinutes",
                                                            value === "" ? "" : parseInt(value)
                                                        );
                                                    }
                                                }}
                                            />
                                            <p
                                                className="text-xs text-gray-500 mt-1"
                                                title={t("common_setting.leave_pending_reminder_interval_note")}
                                            >
                                                {t("common_setting.leave_pending_reminder_interval_note")}
                                            </p>
                                            <ErrorMessage
                                                name="leavePendingReminderIntervalMinutes"
                                                component="span"
                                                className="text-red-600 text-sm block mt-1"
                                            />
                                        </div>
                                        <div>
                                            <label htmlFor="incidentReminderMinutes" className="block text-md font-medium mb-2">
                                                {t("common_setting.incident_report_reminder_interval")}
                                            </label>
                                            <Input
                                                readOnly={!canUpdate}
                                                id="incidentReminderMinutes"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={5}
                                                placeholder={t("common_setting.enter_incident_report_reminder_interval")}
                                                {...getFieldProps("incidentReminderMinutes")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("incidentReminderMinutes", value === "" ? "" : parseInt(value));
                                                    }
                                                }}
                                            />
                                            <p className="text-xs text-gray-500 mt-1" title={t("common_setting.incident_report_reminder_interval_note")}>{t("common_setting.incident_report_reminder_interval_note")}</p>
                                            <ErrorMessage name="incidentReminderMinutes" component="span" className="text-red-600 text-sm block mt-1" />
                                        </div>
                                        <div>
                                            <label htmlFor="incidentAutoUnassignMinutes" className="block text-md font-medium mb-2">
                                                {t("common_setting.incident_report_escalation_interval")}
                                            </label>
                                            <Input
                                                readOnly={!canUpdate}
                                                id="incidentAutoUnassignMinutes"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={5}
                                                placeholder={t("common_setting.enter_incident_report_escalation_interval")}
                                                {...getFieldProps("incidentAutoUnassignMinutes")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("incidentAutoUnassignMinutes", value === "" ? "" : parseInt(value));
                                                    }
                                                }}
                                            />
                                            <p className="text-xs text-gray-500 mt-1" title={t("common_setting.incident_report_escalation_interval_note")}>{t("common_setting.incident_report_escalation_interval_note")}</p>
                                            <ErrorMessage name="incidentAutoUnassignMinutes" component="span" className="text-red-600 text-sm block mt-1" />
                                        </div>
                                        <div className="xl:col-start-1">
                                            <label htmlFor="guardOneTimeTaskReminderMinutes" className="block text-md font-medium mb-2">
                                                {t("common_setting.guard_onetime_task_reminder")}
                                            </label>
                                            <Input
                                                readOnly={!canUpdate}
                                                id="guardOneTimeTaskReminderMinutes"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={5}
                                                placeholder={t("common_setting.enter_guard_onetime_task_reminder")}
                                                {...getFieldProps("guardOneTimeTaskReminderMinutes")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("guardOneTimeTaskReminderMinutes", value === "" ? "" : parseInt(value));
                                                    }
                                                }}
                                            />
                                            <ErrorMessage name="guardOneTimeTaskReminderMinutes" component="span" className="text-red-600 text-sm block mt-1" />
                                        </div>
                                        <div>
                                            <label htmlFor="guardDailyTaskReminderMinutes" className="block text-md font-medium mb-2">
                                                {t("common_setting.guard_daily_task_reminder")}
                                            </label>
                                            <Input
                                                readOnly={!canUpdate}
                                                id="guardDailyTaskReminderMinutes"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={5}
                                                placeholder={t("common_setting.enter_guard_daily_task_reminder")}
                                                {...getFieldProps("guardDailyTaskReminderMinutes")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("guardDailyTaskReminderMinutes", value === "" ? "" : parseInt(value));
                                                    }
                                                }}
                                            />
                                            <ErrorMessage name="guardDailyTaskReminderMinutes" component="span" className="text-red-600 text-sm block mt-1" />
                                        </div>
                                        <div>
                                            <label htmlFor="guardWeeklyTaskReminderMinutes" className="block text-md font-medium mb-2">
                                                {t("common_setting.guard_weekly_task_reminder")}
                                            </label>
                                            <Input
                                                readOnly={!canUpdate}
                                                id="guardWeeklyTaskReminderMinutes"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={5}
                                                placeholder={t("common_setting.enter_guard_weekly_task_reminder")}
                                                {...getFieldProps("guardWeeklyTaskReminderMinutes")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("guardWeeklyTaskReminderMinutes", value === "" ? "" : parseInt(value));
                                                    }
                                                }}
                                            />
                                            <ErrorMessage name="guardWeeklyTaskReminderMinutes" component="span" className="text-red-600 text-sm block mt-1" />
                                        </div>
                                        <div>
                                            <label htmlFor="siteOneTimeTaskReminderMinutes" className="block text-md font-medium mb-2">
                                                {t("common_setting.site_onetime_task_reminder")}
                                            </label>
                                            <Input
                                                readOnly={!canUpdate}
                                                id="siteOneTimeTaskReminderMinutes"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={5}
                                                placeholder={t("common_setting.enter_site_onetime_task_reminder")}
                                                {...getFieldProps("siteOneTimeTaskReminderMinutes")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("siteOneTimeTaskReminderMinutes", value === "" ? "" : parseInt(value));
                                                    }
                                                }}
                                            />
                                            <ErrorMessage name="siteOneTimeTaskReminderMinutes" component="span" className="text-red-600 text-sm block mt-1" />
                                        </div>
                                        <div>
                                            <label htmlFor="siteDailyTaskReminderMinutes" className="block text-md font-medium mb-2">
                                                {t("common_setting.site_daily_task_reminder")}
                                            </label>
                                            <Input
                                                readOnly={!canUpdate}
                                                id="siteDailyTaskReminderMinutes"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={5}
                                                placeholder={t("common_setting.enter_site_daily_task_reminder")}
                                                {...getFieldProps("siteDailyTaskReminderMinutes")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("siteDailyTaskReminderMinutes", value === "" ? "" : parseInt(value));
                                                    }
                                                }}
                                            />
                                            <ErrorMessage name="siteDailyTaskReminderMinutes" component="span" className="text-red-600 text-sm block mt-1" />
                                        </div>
                                        <div>
                                            <label htmlFor="siteWeeklyTaskReminderMinutes" className="block text-md font-medium mb-2">
                                                {t("common_setting.site_weekly_task_reminder")}
                                            </label>
                                            <Input
                                                readOnly={!canUpdate}
                                                id="siteWeeklyTaskReminderMinutes"
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={5}
                                                placeholder={t("common_setting.enter_site_weekly_task_reminder")}
                                                {...getFieldProps("siteWeeklyTaskReminderMinutes")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*$/.test(value)) {
                                                        setFieldValue("siteWeeklyTaskReminderMinutes", value === "" ? "" : parseInt(value));
                                                    }
                                                }}
                                            />
                                            <ErrorMessage name="siteWeeklyTaskReminderMinutes" component="span" className="text-red-600 text-sm block mt-1" />
                                        </div>
                                        <div className="md:col-span-2 xl:col-span-3 border border-border rounded-lg p-4">
                                            <div className="flex items-start justify-between gap-4">
                                                <div>
                                                    <label htmlFor="guardAssetReturnEnabled" className="block text-md font-medium mb-1">
                                                        {t("common_setting.guard_asset_return_enabled")}
                                                    </label>
                                                    <p className="text-xs text-muted-foreground" title={t("common_setting.guard_asset_return_note")}>
                                                        {t("common_setting.guard_asset_return_note")}
                                                    </p>
                                                </div>
                                                <Switch
                                                    disabled={!canUpdate}
                                                    id="guardAssetReturnEnabled"
                                                    checked={Boolean(values.guardAssetReturnEnabled)}
                                                    onCheckedChange={(checked) => canUpdate && setFieldValue("guardAssetReturnEnabled", checked)}
                                                />
                                            </div>
                                        </div>
                                        <div className="md:col-span-2 xl:col-span-3 border border-border rounded-lg p-4">
                                            <div className="flex items-start justify-between gap-4">
                                                <div>
                                                    <label htmlFor="guardLeavePolicyVisible" className="block text-md font-medium mb-1">
                                                        {t("common_setting.guard_leave_policy_visible")}
                                                    </label>
                                                    <p className="text-xs text-muted-foreground" title={t("common_setting.guard_leave_policy_note")}>
                                                        {t("common_setting.guard_leave_policy_note")}
                                                    </p>
                                                </div>
                                                <Switch
                                                    disabled={!canUpdate}
                                                    id="guardLeavePolicyVisible"
                                                    checked={Boolean(values.guardLeavePolicyVisible)}
                                                    onCheckedChange={(checked) => canUpdate && setFieldValue("guardLeavePolicyVisible", checked)}
                                                />
                                            </div>
                                        </div>
                                        {canUpdate && (
                                                <div className="md:col-span-2 xl:col-span-3">
                                                    <Button type="submit" disabled={btnLoading || !formik.dirty} className="w-full">
                                                        {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("auth.save")}
                                                    </Button>
                                                </div>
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
