"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";
import { cookies } from "next/headers";

export interface DataResponse {
    data?: any;
    meta?: any;
    error?: any;
    message?: string;
    status: 1;
}

export async function listPublicCms(type: number, lng: string) {
    try {
        cookies().set("i18next", lng);
        const response = await createAxiosPrivate().get(`${ADMIN_API_URL.listPublicCms}?type=${type}`);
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

export async function listCms(type: number, lang?: string) {
    try {
        const langQuery = lang ? `&lang=${lang}` : "";
        const response = await createAxiosPrivate().get(`${ADMIN_API_URL.listCms}?type=${type}${langQuery}`);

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

interface addUpdateCMSPayload {
    type: number;
    descriptions: {
        en: string;
        ar: string;
        hi: string;
        ur: string;
    };
}

export async function addUpdateCms(payload: addUpdateCMSPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addCms, payload);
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
