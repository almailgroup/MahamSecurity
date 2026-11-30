"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";

export interface DataResponse {
    data?: any;
    meta?: any;
    error?: any;
    message?: string;
    status: 1;
}

export async function listLeavePolicy(type: number, lang: string) {
    try {
        const response = await createAxiosPrivate().get(`${ADMIN_API_URL.listLeavePolicy}?leaveType=${type}&lang=${lang}`);

        const responseDataObject: DataResponse = response.data;
        return responseDataObject;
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

interface addUpdatePrivacyPolicyPayload {
    id?: string;
    description: string;
    leaveType: number;
}

export async function addUpdateLeavePolicy(payload: addUpdatePrivacyPolicyPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addLeavePolicy, payload);
        const responseDataObject: DataResponse = response.data;
        return responseDataObject;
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
