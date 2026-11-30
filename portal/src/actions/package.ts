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

interface packageListPayload {
    page?: number;
    limit?: number;
    search?: string;
}

export async function getPackageList(params: packageListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getPackage, { params: params });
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

export interface packageAddPayload {
    title: string;
    interval: number;
    amount: number;
    guardLimit: number;
    siteLimit: number;
    _id?: string;
}

export async function addPackageApi(payload: packageAddPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addPackage, payload);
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

export interface packageEditPayload {
    packageId: string;
    title: string;
    interval: number;
    amount: number;
    guardLimit: number;
    siteLimit: number;
    _id?: string;
}

export async function editPackageApi(payload: packageEditPayload) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.editPackage, payload);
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

export async function deletePackageAPi(_id: string) {
    try {
        const response = await createAxiosPrivate().delete(`${ADMIN_API_URL.deletePackage}?packageId=${_id}`);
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
