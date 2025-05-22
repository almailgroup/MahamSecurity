"use server"

import { createAxiosPrivate } from "@/security/useAxios";
import { DataResponse } from "./authAction";
import { ADMIN_API_URL } from "@/security/axios";

export interface CreateEmailSettingsPayload {
    senderName: string;
    senderEmail: string;
    smtpDriver: string;
    smtpHost: string;
    smtpUsername: string;
    smtpPassword: string;
    smtpEncryption: string;
    smtpPort: string;
}

export async function createEmailSettings(payload: CreateEmailSettingsPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.emailSettings, payload)
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

export async function getEmailSettings() {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getSettings)
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        console.log("PROFILE AUCTION", error);
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}
