"use server"

import { ADMIN_API_URL, AUTH_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";

import { string } from "zod";

export interface DataResponse {
    data?: any
    meta?: any
    error?: any
    message?: string
    status: 1
}


export async function listCms(type: number, lang: string) {
    try {
        const response = await createAxiosPrivate().get(`${ADMIN_API_URL.listCms}?type=${type}&lang=${lang}`);

        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2,
            errorCode: error.response?.status
        }));
    }
}

interface addUpdateCMSPayload {
    id?: string,
    description: string,
    type: number
}

export async function addUpdateCms(payload: addUpdateCMSPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addCms, payload);
        const responseDataObject: DataResponse = response.data;
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2,
            errorCode: error.response?.status
        }));
    }
}