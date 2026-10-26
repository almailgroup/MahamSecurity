"use client";

import { useState, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import { Loader, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import Loading2 from "../../loader2";
import {
    getSelfieReminderSetting,
    updateSelfieReminderSetting,
    SelfieReminderSettingData,
    SiteOverride,
    UpdateSelfieReminderPayload,
} from "@/actions/selfieReminderSettingAction";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";

const isBlankNumber = (value: unknown): boolean =>
    value === null ||
    value === undefined ||
    value === "" ||
    (typeof value === "number" && Number.isNaN(value));

const isValidReminderCount = (value: unknown): boolean => {
    if (isBlankNumber(value)) return false;
    const n = Number(value);
    return Number.isInteger(n) && n >= 1 && n <= 20;
};

const isValidActionTimeout = (value: unknown): boolean => {
    if (isBlankNumber(value)) return false;
    const n = Number(value);
    return Number.isInteger(n) && n >= 3 && n <= 120;
};

/** Site supervisor review window (reuses selfieWarningUploadMinutes). */
const isValidSupervisorReviewTimeout = (value: unknown): boolean => {
    if (isBlankNumber(value)) return false;
    const n = Number(value);
    return Number.isInteger(n) && n >= 1 && n <= 120;
};

type FieldErrors = {
    companyCount?: string;
    companyTimeout?: string;
    companyWarning?: string;
    companyCooldown?: string;
    sites: Record<
        string,
        { count?: string; timeout?: string; warning?: string; cooldown?: string }
    >;
};

const SelfieReminderSettings = ({
    t,
}: {
    t: (key: string, options?: Record<string, string | number>) => string;
}) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const queryClient = useQueryClient();

    const [enabled, setEnabled] = useState(false);
    const [count, setCount] = useState(0);
    const [timeout, setTimeout] = useState(15);
    const [warningUpload, setWarningUpload] = useState(15);
    const [resendCooldown, setResendCooldown] = useState(30);
    const [siteOverrides, setSiteOverrides] = useState<SiteOverride[]>([]);
    const [btnLoading, setBtnLoading] = useState(false);
    const [isDirty, setIsDirty] = useState(false);
    const [fieldErrors, setFieldErrors] = useState<FieldErrors>({ sites: {} });

    const countRequiredMsg =
        t("selfie_reminder_setting.count_required_when_enabled") ||
        "Reminder count is required (minimum 1).";
    const timeoutRequiredMsg =
        t("selfie_reminder_setting.timeout_required_when_enabled") ||
        "Action timeout is required (minimum 3 minutes).";
    const warningRequiredMsg =
        t("selfie_reminder_setting.warning_upload_required_when_enabled") ||
        "Site supervisor review timeout is required (minimum 1 minute).";
    const cooldownRequiredMsg =
        t("selfie_reminder_setting.resend_cooldown_required_when_enabled") ||
        "Resend wait time is required (minimum 1 minute).";

    const { data, isLoading } = useQuery(
        useMemo(() => ["selfieReminderSettings"], []),
        async () => {
            const response = await getSelfieReminderSetting();
            if (response?.status === 2) {
                toast.error(response?.error?.message || "Failed to load settings");
                return null;
            }
            return response?.data as SelfieReminderSettingData;
        },
        {
            refetchOnWindowFocus: false,
            onSuccess: (result) => {
                if (result) {
                    setEnabled(result.companyDefaults.selfieReminderEnabled);
                    setCount(result.companyDefaults.selfieReminderCount);
                    setTimeout(result.companyDefaults.selfieActionTimeoutMinutes);
                    setWarningUpload(result.companyDefaults.selfieWarningUploadMinutes ?? 15);
                    setResendCooldown(
                        result.companyDefaults.selfieReminderResendCooldownMinutes ?? 30
                    );
                    setSiteOverrides(result.siteOverrides || []);
                    setIsDirty(false);
                }
            },
        }
    );

    const allSites = data?.sites || [];

    const usedSiteIds = useMemo(
        () => new Set(siteOverrides.map((o) => o.siteId)),
        [siteOverrides]
    );

    const availableSites = useMemo(
        () => allSites.filter((s) => !usedSiteIds.has(s._id)),
        [allSites, usedSiteIds]
    );

    const { mutateAsync: saveMutation } = useMutation(
        async (payload: UpdateSelfieReminderPayload) => {
            return await updateSelfieReminderSetting(payload);
        },
        {
            onSuccess: (response) => {
                if (response?.status === 2) {
                    const apiError =
                        response?.error?.error ||
                        response?.error?.message ||
                        response?.message ||
                        "Failed to save";
                    toast.error(apiError);
                } else {
                    toast.success(response?.message || t("selfie_reminder_setting.saved_successfully"));
                    queryClient.invalidateQueries(["selfieReminderSettings"]);
                    setIsDirty(false);
                    setFieldErrors({ sites: {} });
                }
                setBtnLoading(false);
            },
            onError: () => {
                toast.error("Failed to save");
                setBtnLoading(false);
            },
        }
    );

    const handleSave = async () => {
        const nextErrors: FieldErrors = { sites: {} };
        let hasError = false;

        if (enabled) {
            if (!isValidReminderCount(count)) {
                nextErrors.companyCount = countRequiredMsg;
                hasError = true;
            }
            if (!isValidActionTimeout(timeout)) {
                nextErrors.companyTimeout = timeoutRequiredMsg;
                hasError = true;
            }
            if (!isValidSupervisorReviewTimeout(warningUpload)) {
                nextErrors.companyWarning = warningRequiredMsg;
                hasError = true;
            }
            const cooldownN = Number(resendCooldown);
            if (!Number.isInteger(cooldownN) || cooldownN < 1 || cooldownN > 1440) {
                nextErrors.companyCooldown = cooldownRequiredMsg;
                hasError = true;
            }
        }

        for (const override of siteOverrides) {
            if (!override.selfieReminderEnabled) continue;

            const siteErr: { count?: string; timeout?: string; warning?: string; cooldown?: string } = {};
            if (!isValidReminderCount(override.selfieReminderCount)) {
                siteErr.count = countRequiredMsg;
                hasError = true;
            }
            if (!isValidActionTimeout(override.selfieActionTimeoutMinutes)) {
                siteErr.timeout = timeoutRequiredMsg;
                hasError = true;
            }
            if (!isValidSupervisorReviewTimeout(override.selfieWarningUploadMinutes)) {
                siteErr.warning = warningRequiredMsg;
                hasError = true;
            }
            const siteCooldown = Number(override.selfieReminderResendCooldownMinutes);
            if (!Number.isInteger(siteCooldown) || siteCooldown < 1 || siteCooldown > 1440) {
                siteErr.cooldown = cooldownRequiredMsg;
                hasError = true;
            }
            if (siteErr.count || siteErr.timeout || siteErr.warning || siteErr.cooldown) {
                nextErrors.sites[override.siteId] = siteErr;
            }
        }

        setFieldErrors(nextErrors);

        if (hasError) {
            return;
        }

        setBtnLoading(true);

        // When disabled, count/timeout are not required — send safe stored defaults (0 / keep last or 15).
        const payloadCount = enabled ? Number(count) : Number(count) || 0;
        const payloadTimeout = enabled
            ? Number(timeout)
            : Number(timeout) > 0
              ? Number(timeout)
              : 15;
        const payloadWarning = enabled
            ? Number(warningUpload)
            : Number(warningUpload) > 0
              ? Number(warningUpload)
              : 15;
        const payloadCooldown = enabled
            ? Number(resendCooldown)
            : Number(resendCooldown) > 0
              ? Number(resendCooldown)
              : 30;

        await saveMutation({
            selfieReminderEnabled: enabled,
            selfieReminderCount: payloadCount,
            selfieActionTimeoutMinutes: payloadTimeout,
            selfieWarningUploadMinutes: payloadWarning,
            selfieReminderResendCooldownMinutes: payloadCooldown,
            siteOverrides: siteOverrides.map((o) => {
                const siteEnabled = o.selfieReminderEnabled === true;
                return {
                    siteId: o.siteId,
                    selfieReminderEnabled: o.selfieReminderEnabled,
                    selfieReminderCount: siteEnabled
                        ? o.selfieReminderCount
                        : Number(o.selfieReminderCount) || 0,
                    selfieActionTimeoutMinutes: siteEnabled
                        ? o.selfieActionTimeoutMinutes
                        : Number(o.selfieActionTimeoutMinutes) > 0
                          ? o.selfieActionTimeoutMinutes
                          : 15,
                    selfieWarningUploadMinutes: siteEnabled
                        ? o.selfieWarningUploadMinutes
                        : Number(o.selfieWarningUploadMinutes) > 0
                          ? o.selfieWarningUploadMinutes
                          : 15,
                    selfieReminderResendCooldownMinutes: siteEnabled
                        ? o.selfieReminderResendCooldownMinutes
                        : Number(o.selfieReminderResendCooldownMinutes) > 0
                          ? o.selfieReminderResendCooldownMinutes
                          : 30,
                };
            }),
        });
    };

    const markDirty = () => setIsDirty(true);

    const clearSiteFieldError = (
        siteId: string,
        field: "count" | "timeout" | "warning" | "cooldown"
    ) => {
        setFieldErrors((prev) => {
            const site = { ...(prev.sites[siteId] || {}) };
            delete site[field];
            const sites = { ...prev.sites };
            if (!site.count && !site.timeout && !site.warning && !site.cooldown) delete sites[siteId];
            else sites[siteId] = site;
            return { ...prev, sites };
        });
    };

    const addSiteOverride = (siteId: string) => {
        const site = allSites.find((s) => s._id === siteId);
        if (!site) return;
        setSiteOverrides((prev) => [
            ...prev,
            {
                siteId: site._id,
                siteName: site.name,
                selfieReminderEnabled: enabled,
                selfieReminderCount: count,
                selfieActionTimeoutMinutes: timeout,
                selfieWarningUploadMinutes: warningUpload,
                selfieReminderResendCooldownMinutes: resendCooldown,
            },
        ]);
        markDirty();
    };

    const removeAllSiteOverrides = async () => {
        const confirmed = await Swal.fire({
            title: t("selfie_reminder_setting.remove_all_confirm_title"),
            text: t("selfie_reminder_setting.remove_all_confirm_text"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
        });
        if (!confirmed.isConfirmed) return;
        setSiteOverrides([]);
        markDirty();
    };

    const removeSiteOverride = async (siteId: string, siteName?: string) => {
        const confirmed = await Swal.fire({
            title: t("selfie_reminder_setting.delete_confirm_title"),
            text: `${t("selfie_reminder_setting.delete_confirm_text")} ${siteName || ""}?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
        });
        if (!confirmed.isConfirmed) return;
        setSiteOverrides((prev) => prev.filter((o) => o.siteId !== siteId));
        markDirty();
    };

    const updateSiteOverride = (siteId: string, field: string, value: any) => {
        setSiteOverrides((prev) =>
            prev.map((o) =>
                o.siteId === siteId ? { ...o, [field]: value } : o
            )
        );
        markDirty();
    };

    const canUpdate =
        [UserType.COMPANY].includes(adminData.userType) ||
        ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
            permissions.includes("selfie_reminder_setting_update"));

    return (
        <div className="flex justify-start">
            <div className="w-full max-w-5xl space-y-6">
                {isLoading ? (
                    <Card>
                        <Loading2 />
                    </Card>
                ) : (
                    <>
                        {/* Company Default Settings */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-lg">
                                    {t("selfie_reminder_setting.company_defaults")}
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-5">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <label className="text-md font-medium">
                                                {t("selfie_reminder_setting.enable_selfie_reminders")}
                                            </label>
                                            <p className="text-xs text-gray-500 mt-1">
                                                {t("selfie_reminder_setting.enable_note")}
                                            </p>
                                        </div>
                                        <Switch
                                            checked={enabled}
                                            onCheckedChange={(val) => {
                                                setEnabled(val);
                                                if (!val) {
                                                    setFieldErrors((prev) => ({
                                                        ...prev,
                                                        companyCount: undefined,
                                                        companyTimeout: undefined,
                                                        companyWarning: undefined,
                                                        companyCooldown: undefined,
                                                    }));
                                                }
                                                markDirty();
                                            }}
                                            disabled={!canUpdate}
                                        />
                                    </div>

                                    {enabled && <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-md font-medium mb-2">
                                                {t("selfie_reminder_setting.reminder_count")}
                                            </label>
                                            <Input
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={2}
                                                placeholder={t("selfie_reminder_setting.enter_reminder_count")}
                                                value={count || ""}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    if (/^\d*$/.test(val)) {
                                                        setCount(val === "" ? 0 : parseInt(val, 10));
                                                        setFieldErrors((prev) => ({
                                                            ...prev,
                                                            companyCount: undefined,
                                                        }));
                                                        markDirty();
                                                    }
                                                }}
                                                disabled={!canUpdate}
                                            />
                                            {fieldErrors.companyCount ? (
                                                <p className="text-red-600 text-sm mt-1">{fieldErrors.companyCount}</p>
                                            ) : (
                                                <p className="text-xs text-gray-500 mt-1">
                                                    {t("selfie_reminder_setting.count_note")}
                                                </p>
                                            )}
                                        </div>
                                        <div>
                                            <label className="block text-md font-medium mb-2">
                                                {t("selfie_reminder_setting.action_timeout")}
                                            </label>
                                            <Input
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={3}
                                                placeholder={t("selfie_reminder_setting.enter_action_timeout")}
                                                value={timeout || ""}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    if (/^\d*$/.test(val)) {
                                                        setTimeout(val === "" ? 0 : parseInt(val, 10));
                                                        setFieldErrors((prev) => ({
                                                            ...prev,
                                                            companyTimeout: undefined,
                                                        }));
                                                        markDirty();
                                                    }
                                                }}
                                                disabled={!canUpdate}
                                            />
                                            {fieldErrors.companyTimeout ? (
                                                <p className="text-red-600 text-sm mt-1">{fieldErrors.companyTimeout}</p>
                                            ) : (
                                                <p className="text-xs text-gray-500 mt-1">
                                                    {t("selfie_reminder_setting.timeout_note")}
                                                </p>
                                            )}
                                        </div>
                                        <div>
                                            <label className="block text-md font-medium mb-2">
                                                {t("selfie_reminder_setting.warning_upload")}
                                            </label>
                                            <Input
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={3}
                                                placeholder={t("selfie_reminder_setting.enter_warning_upload")}
                                                value={warningUpload || ""}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    if (/^\d*$/.test(val)) {
                                                        setWarningUpload(val === "" ? 0 : parseInt(val, 10));
                                                        setFieldErrors((prev) => ({
                                                            ...prev,
                                                            companyWarning: undefined,
                                                        }));
                                                        markDirty();
                                                    }
                                                }}
                                                disabled={!canUpdate}
                                            />
                                            {fieldErrors.companyWarning ? (
                                                <p className="text-red-600 text-sm mt-1">{fieldErrors.companyWarning}</p>
                                            ) : (
                                                <p className="text-xs text-gray-500 mt-1">
                                                    {t("selfie_reminder_setting.warning_upload_note")}
                                                </p>
                                            )}
                                        </div>
                                        <div>
                                            <label className="block text-md font-medium mb-2">
                                                {t("selfie_reminder_setting.resend_cooldown")}
                                            </label>
                                            <Input
                                                type="text"
                                                inputMode="numeric"
                                                pattern="\d*"
                                                maxLength={4}
                                                placeholder={t("selfie_reminder_setting.enter_resend_cooldown")}
                                                value={resendCooldown || ""}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    if (/^\d*$/.test(val)) {
                                                        setResendCooldown(val === "" ? 0 : parseInt(val, 10));
                                                        setFieldErrors((prev) => ({
                                                            ...prev,
                                                            companyCooldown: undefined,
                                                        }));
                                                        markDirty();
                                                    }
                                                }}
                                                disabled={!canUpdate}
                                            />
                                            {fieldErrors.companyCooldown ? (
                                                <p className="text-red-600 text-sm mt-1">{fieldErrors.companyCooldown}</p>
                                            ) : (
                                                <p className="text-xs text-gray-500 mt-1">
                                                    {t("selfie_reminder_setting.resend_cooldown_note")}
                                                </p>
                                            )}
                                        </div>
                                    </div>}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Site Overrides */}
                        <Card>
                            <CardHeader>
                                <div className="flex items-center justify-between">
                                    <CardTitle className="text-lg">
                                        {t("selfie_reminder_setting.site_overrides")}
                                    </CardTitle>
                                    <div className="flex items-center gap-2">
                                        {canUpdate && siteOverrides.length > 0 && (
                                            <Button
                                                size="icon-sm"
                                                variant="lightDanger"
                                                onClick={removeAllSiteOverrides}
                                                title={t("selfie_reminder_setting.remove_all")}
                                            >
                                                <Trash2 size={20} />
                                            </Button>
                                        )}
                                        {canUpdate && availableSites.length > 0 && (
                                            <Select onValueChange={addSiteOverride} value="">
                                                <SelectTrigger className="w-[250px]">
                                                    <div className="flex items-center gap-2">
                                                        <Plus className="w-4 h-4" />
                                                        <span>{t("selfie_reminder_setting.select_site")}</span>
                                                    </div>
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {availableSites.map((site) => (
                                                        <SelectItem key={site._id} value={site._id}>
                                                            {site.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        )}
                                    </div>
                                </div>
                                <p className="text-xs text-gray-500">
                                    {t("selfie_reminder_setting.site_overrides_note")}
                                </p>
                            </CardHeader>
                            <CardContent>
                                {siteOverrides.length === 0 ? (
                                    <p className="text-sm text-muted-foreground text-center py-4">
                                        {t("selfie_reminder_setting.no_site_overrides")}
                                    </p>
                                ) : (
                                    <div className="space-y-4">
                                        {siteOverrides.map((override) => (
                                            <div
                                                key={override.siteId}
                                                className="border rounded-lg p-4 space-y-3"
                                            >
                                                <div className="flex items-center justify-between">
                                                    <h4 className="font-medium text-sm">
                                                        {override.siteName}
                                                    </h4>
                                                    {canUpdate && (
                                                        <Button
                                                            size="icon-sm"
                                                            variant="lightDanger"
                                                            onClick={() =>
                                                                removeSiteOverride(override.siteId, override.siteName)
                                                            }
                                                        >
                                                            <Trash2 size={20} />
                                                        </Button>
                                                    )}
                                                </div>

                                                <div className="flex items-center justify-between">
                                                    <label className="text-sm">
                                                        {t("selfie_reminder_setting.enable_selfie_reminders")}
                                                    </label>
                                                    <Switch
                                                        checked={override.selfieReminderEnabled === true}
                                                        onCheckedChange={(val) =>
                                                            updateSiteOverride(
                                                                override.siteId,
                                                                "selfieReminderEnabled",
                                                                val
                                                            )
                                                        }
                                                        disabled={!canUpdate}
                                                    />
                                                </div>

                                                {override.selfieReminderEnabled && (
                                                    <div className="grid grid-cols-2 gap-4">
                                                        <div>
                                                            <label className="block text-sm font-medium mb-1">
                                                                {t("selfie_reminder_setting.reminder_count")}
                                                            </label>
                                                            <Input
                                                                type="text"
                                                                inputMode="numeric"
                                                                pattern="\d*"
                                                                maxLength={2}
                                                                placeholder={t("selfie_reminder_setting.enter_reminder_count")}
                                                                value={override.selfieReminderCount ?? ""}
                                                                onChange={(e) => {
                                                                    const val = e.target.value;
                                                                    if (/^\d*$/.test(val)) {
                                                                        updateSiteOverride(
                                                                            override.siteId,
                                                                            "selfieReminderCount",
                                                                            val === "" ? null : parseInt(val, 10)
                                                                        );
                                                                        clearSiteFieldError(override.siteId, "count");
                                                                    }
                                                                }}
                                                                disabled={!canUpdate}
                                                            />
                                                            {fieldErrors.sites[override.siteId]?.count && (
                                                                <p className="text-red-600 text-sm mt-1">
                                                                    {fieldErrors.sites[override.siteId]?.count}
                                                                </p>
                                                            )}
                                                        </div>
                                                        <div>
                                                            <label className="block text-sm font-medium mb-1">
                                                                {t("selfie_reminder_setting.action_timeout")}
                                                            </label>
                                                            <Input
                                                                type="text"
                                                                inputMode="numeric"
                                                                pattern="\d*"
                                                                maxLength={3}
                                                                placeholder={t("selfie_reminder_setting.enter_action_timeout")}
                                                                value={
                                                                    override.selfieActionTimeoutMinutes ?? ""
                                                                }
                                                                onChange={(e) => {
                                                                    const val = e.target.value;
                                                                    if (/^\d*$/.test(val)) {
                                                                        updateSiteOverride(
                                                                            override.siteId,
                                                                            "selfieActionTimeoutMinutes",
                                                                            val === "" ? null : parseInt(val, 10)
                                                                        );
                                                                        clearSiteFieldError(override.siteId, "timeout");
                                                                    }
                                                                }}
                                                                disabled={!canUpdate}
                                                            />
                                                            {fieldErrors.sites[override.siteId]?.timeout && (
                                                                <p className="text-red-600 text-sm mt-1">
                                                                    {fieldErrors.sites[override.siteId]?.timeout}
                                                                </p>
                                                            )}
                                                        </div>
                                                        <div>
                                                            <label className="block text-sm font-medium mb-1">
                                                                {t("selfie_reminder_setting.warning_upload")}
                                                            </label>
                                                            <Input
                                                                type="text"
                                                                inputMode="numeric"
                                                                pattern="\d*"
                                                                maxLength={3}
                                                                placeholder={t("selfie_reminder_setting.enter_warning_upload")}
                                                                value={override.selfieWarningUploadMinutes ?? ""}
                                                                onChange={(e) => {
                                                                    const val = e.target.value;
                                                                    if (/^\d*$/.test(val)) {
                                                                        updateSiteOverride(
                                                                            override.siteId,
                                                                            "selfieWarningUploadMinutes",
                                                                            val === "" ? null : parseInt(val, 10)
                                                                        );
                                                                        clearSiteFieldError(override.siteId, "warning");
                                                                    }
                                                                }}
                                                                disabled={!canUpdate}
                                                            />
                                                            {fieldErrors.sites[override.siteId]?.warning && (
                                                                <p className="text-red-600 text-sm mt-1">
                                                                    {fieldErrors.sites[override.siteId]?.warning}
                                                                </p>
                                                            )}
                                                        </div>
                                                        <div>
                                                            <label className="block text-sm font-medium mb-1">
                                                                {t("selfie_reminder_setting.resend_cooldown")}
                                                            </label>
                                                            <Input
                                                                type="text"
                                                                inputMode="numeric"
                                                                pattern="\d*"
                                                                maxLength={4}
                                                                placeholder={t("selfie_reminder_setting.enter_resend_cooldown")}
                                                                value={override.selfieReminderResendCooldownMinutes ?? ""}
                                                                onChange={(e) => {
                                                                    const val = e.target.value;
                                                                    if (/^\d*$/.test(val)) {
                                                                        updateSiteOverride(
                                                                            override.siteId,
                                                                            "selfieReminderResendCooldownMinutes",
                                                                            val === "" ? null : parseInt(val, 10)
                                                                        );
                                                                        clearSiteFieldError(override.siteId, "cooldown");
                                                                    }
                                                                }}
                                                                disabled={!canUpdate}
                                                            />
                                                            {fieldErrors.sites[override.siteId]?.cooldown && (
                                                                <p className="text-red-600 text-sm mt-1">
                                                                    {fieldErrors.sites[override.siteId]?.cooldown}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Save Button */}
                        {canUpdate && (
                            <div className="flex justify-end">
                                <Button
                                    onClick={handleSave}
                                    disabled={btnLoading || !isDirty}
                                    className="min-w-[120px]"
                                >
                                    {btnLoading ? (
                                        <Loader className="w-4 h-4 animate-spin" />
                                    ) : (
                                        t("auth.save")
                                    )}
                                </Button>
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

export default SelfieReminderSettings;
