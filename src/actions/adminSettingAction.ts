"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";

export interface AdminSettingPayload {
    supportTicketReminderInterval: number;
    supportTicketEscalationInterval: number;
}

const serializeError = (error: any) =>
    JSON.parse(
        JSON.stringify({
            error: error.response?.data,
            status: 2,
            errorCode: error.response?.status,
        })
    );

export async function getAdminSetting() {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.adminSetting);
        return response.data;
    } catch (error: any) {
        return serializeError(error);
    }
}

export async function updateAdminSetting(payload: AdminSettingPayload) {
    try {
        const response = await createAxiosPrivate().post(
            ADMIN_API_URL.adminSetting,
            payload
        );
        return response.data;
    } catch (error: any) {
        return serializeError(error);
    }
}
