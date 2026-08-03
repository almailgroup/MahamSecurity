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

// ── GET NEWS LIST ──────────────────────────────────────────────────────────────
interface NewsListPayload {
    page?: number;
    limit?: number;
    search?: string;
    type?: string;
    visibleTo?: string;
}

export async function getNewsList(params: NewsListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.newsList, { params });
        return response.data as DataResponse;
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

// ── ADD OR UPDATE NEWS ─────────────────────────────────────────────────────────
export interface MultiLangField {
    en: string;
    hi?: string;
    ar?: string;
    ur?: string;
}

export interface NewsAddUpdatePayload {
    _id?: string;           // present on update
    title: MultiLangField;
    description: MultiLangField;
    targetType?: string | number;
    siteId?: string;
    guardId?: string;
    roleId?: string;
    roleCode?: string;
    roleCodes?: string[];
    roleIds?: string[];
    targetOwner?: boolean;
    isAll?: number;
    document?: {
        _id?: string;
        name: string;
        size?: number;
        type?: string;
        fileUrl?: string;
        url?: string;
    }[];
}

export async function addOrUpdateNewsApi(payload: NewsAddUpdatePayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addOrUpdateNews, payload);
        return response.data as DataResponse;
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

// ── DELETE NEWS ────────────────────────────────────────────────────────────────
export async function deleteNewsApi(newsId: string) {
    try {
        const response = await createAxiosPrivate().delete(
            `${ADMIN_API_URL.deleteNews}?newsId=${newsId}`
        );
        return response.data as DataResponse;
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

// ── UPDATE NEWS STATUS ─────────────────────────────────────────────────────────
export async function updateNewsStatusApi(newsId: string) {
    try {
        const response = await createAxiosPrivate().patch(
            `${ADMIN_API_URL.updateNewsStatus}?newsId=${newsId}`
        );
        return response.data as DataResponse;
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

// ── KEEP OLD EXPORTS FOR BACKWARD COMPATIBILITY ────────────────────────────────
export const addNewsApi = (payload: any) => addOrUpdateNewsApi(payload);
export const editNewsApi = (payload: any) => addOrUpdateNewsApi(payload);
