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

export interface User {
    _id: string;
    name: string;
    email: string;
    mobile: string;
    profileImage: string | null;
    userType: number;
}

export interface Document {
    _id: string;
    name: string;
    type: number;
    fileUrl: string;
    fileType: string;
    fileSize: number;
    thumbnail: string | null;
}

export interface ComplainHistoryItem {
    actionBy: { user: string | null; userType: number | null; name: string | null };
    actionAssign: { user: string | null; userType: number | null; name: string | null };
    fromStatus: number | null;
    toStatus: number | null;
    action: string;
    createdAt: string;
}

export interface ComplainPayload {
    _id: string;
    subject: string;
    description: string;
    status: number;
    reply: string | null;
    createdAt: string;
    updatedAt: string;
    user: User;
    documents: Document[];
    replyDocuments: Document[];
    history?: ComplainHistoryItem[];
}

interface ComplainListPayload {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    siteId?: string;
}

export async function complainListApi(params: ComplainListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.complainList, { params: params });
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

export async function deleteComplain(id: string) {
    try {
        const response = await createAxiosPrivate().delete(`${ADMIN_API_URL.complainDelete}?complainId=${id}`);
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

export interface Attachment {
    name: string;
    size: number;
    type: string;
    path: string;
    thumbnail: string | null;
}

export interface AddComplainPayload {
    subject: string;
    description: string;
    complainDocument?: Attachment[];
}

export async function addComplain(payload: AddComplainPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.complainAdd, payload);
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

export interface EditComplainPayload {
    complainId: string;
    subject: string;
    description: string;
    complainDocument?: Attachment[];
    removecomplainDocument?: string[];
}

export async function editComplain(payload: EditComplainPayload) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.complainEdit, payload);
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

export interface ReplyComplainPayload {
    complainId: string;
    status: number;
    reply: string;
    replyDocument?: Attachment[];
    removereplyDocument?: string[];
}

export async function replyComplainStatus(payload: ReplyComplainPayload) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.complainUpdateStatus, payload);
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

export async function complainDetails(id: string) {
    try {
        const response = await createAxiosPrivate().get(`${ADMIN_API_URL.complainDetails}?complainId=${id}`);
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
