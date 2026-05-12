"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";
import type {
    AddComplainPayload,
    ComplainListPayload,
    DataResponse,
    EditComplainPayload,
    ReplyComplainPayload,
} from "@/actions/complainTypes";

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
