"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";

export interface SiteOverride {
    siteId: string;
    siteName?: string;
    selfieReminderEnabled?: boolean | null;
    selfieReminderCount?: number | null;
    selfieActionTimeoutMinutes?: number | null;
    selfieWarningUploadMinutes?: number | null;
    selfieReminderResendCooldownMinutes?: number | null;
}

export interface SelfieReminderSettingData {
    companyDefaults: {
        selfieReminderEnabled: boolean;
        selfieReminderCount: number;
        selfieActionTimeoutMinutes: number;
        selfieWarningUploadMinutes: number;
        selfieReminderResendCooldownMinutes: number;
    };
    siteOverrides: SiteOverride[];
    sites: { _id: string; name: string }[];
}

export interface UpdateSelfieReminderPayload {
    selfieReminderEnabled: boolean;
    selfieReminderCount: number;
    selfieActionTimeoutMinutes: number;
    selfieWarningUploadMinutes: number;
    selfieReminderResendCooldownMinutes: number;
    siteOverrides: SiteOverride[];
}

export async function getSelfieReminderSetting() {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getSelfieReminderSetting);
        return response.data;
    } catch (error: any) {
        return JSON.parse(
            JSON.stringify({
                error: error.response?.data,
                status: 2,  
                errorCode: error.response?.status,
            })
        );
    }
}

export async function updateSelfieReminderSetting(payload: UpdateSelfieReminderPayload) {
    try {
        const response = await createAxiosPrivate().put(
            ADMIN_API_URL.updateSelfieReminderSetting,
            payload
        );
        return response.data;
    } catch (error: any) {
        return JSON.parse(
            JSON.stringify({
                error: error.response?.data,
                status: 2,
                errorCode: error.response?.status,
            })
        );
    }
}
