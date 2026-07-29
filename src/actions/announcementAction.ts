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

// ── GET ANNOUNCEMENT LIST ──────────────────────────────────────────────────────
interface AnnouncementListPayload {
    page?: number;
    limit?: number;
    search?: string;
    type?: string;
    visibleTo?: string;
}

export async function getAnnouncementList(params: AnnouncementListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.announcementList, { params });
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

// ── ADD OR UPDATE ANNOUNCEMENT ─────────────────────────────────────────────────
export interface MultiLangField {
    en: string;
    hi?: string;
    ar?: string;
    ur?: string;
}

export interface AnnouncementAddUpdatePayload {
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
    }[];
}

export async function addOrUpdateAnnouncementApi(payload: AnnouncementAddUpdatePayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addOrUpdateAnnouncement, payload);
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

// ── DELETE ANNOUNCEMENT ────────────────────────────────────────────────────────
export async function deleteAnnouncementApi(announcementId: string) {
    try {
        const response = await createAxiosPrivate().delete(
            `${ADMIN_API_URL.deleteAnnouncement}?announcementId=${announcementId}`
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

// ── UPDATE ANNOUNCEMENT STATUS ─────────────────────────────────────────────────
export async function updateAnnouncementStatusApi(announcementId: string) {
    try {
        const response = await createAxiosPrivate().patch(
            `${ADMIN_API_URL.updateAnnouncementStatus}?announcementId=${announcementId}`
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

// ── BACKWARD COMPAT ────────────────────────────────────────────────────────────
export const addAnnouncementApi = (payload: any) => addOrUpdateAnnouncementApi(payload);
export const editAnnouncementApi = (payload: any) => addOrUpdateAnnouncementApi(payload);
