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

interface shiftListPayload {
    page?: number;
    limit?: number;
    search?: string;
    isActive?: string;
    siteId?: string;
    isPermission?: boolean;
}

export async function shiftingList(params: shiftListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.shiftingList, { params: params });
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

export async function updateShiftingStatus(id: string) {
    try {
        const response = await createAxiosPrivate().patch(`${ADMIN_API_URL.updateShiftingStatus}?shiftingId=${id}`);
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

export async function deleteShifting(id: string) {
    try {
        const response = await createAxiosPrivate().delete(`${ADMIN_API_URL.deleteShifting}?shiftingId=${id}`);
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

interface addShiftPayload {
    siteId: string;
    shiftName: string;
    startTime: string;
    endTime: string;
    description?: string;
}

export async function addShifting(payload: addShiftPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addShifting, payload);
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

interface editShiftPayload {
    shiftingId: string;
    siteId?: string;
    shiftName: string;
    startTime: string;
    endTime: string;
    description?: string;
}

export async function editShifting(payload: editShiftPayload) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.editShifting, payload);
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
