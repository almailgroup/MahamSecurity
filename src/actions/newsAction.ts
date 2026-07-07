"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";

export interface DataResponse {
    data?: any;
    meta?: any;
    error?: any;
    message?: string;
    status: 1 | 2;
}

interface NewsListPayload {
    page?: number;
    limit?: number;
    search?: string;
}

export async function getNewsList(params: NewsListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.newsList, { params });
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

interface NewsAddPayload {
    title: string;
    description: string;
}

export async function addNewsApi(payload: NewsAddPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addNews, payload);
        const responseDataObject: DataResponse = response.data;
        return responseDataObject;
    } catch (error: any) {
        return {
            error: error.response?.data,
            status: 2,
            errorCode: error.response?.status,
        };
    }
}

interface NewsEditPayload {
    _id: string;
    title: string;
    description: string;
}

export async function editNewsApi(payload: NewsEditPayload) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.editNews, payload);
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
