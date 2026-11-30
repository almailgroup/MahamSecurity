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

interface Role {
    _id: string;
    roleName: string;
}

export interface SubadminPayload {
    _id: string;
    companyId: string;
    email: string;
    isActive: number;
    mobile: string;
    name: string;
    packageId: string | null;
    profileImage: string;
    roleId: Role;
}

interface SubadminListPayload {
    page?: number;
    limit?: number;
    search?: string;
    isActive?: string;
}

export async function subadminList(params: SubadminListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.subadminList, { params: params });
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

export async function deleteSubadmin(id: string) {
    try {
        const response = await createAxiosPrivate().delete(`${ADMIN_API_URL.deleteSubadmin}?id=${id}`);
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

export interface AddSubaminPayload {
    roleId: string;
    name: string;
    email: string;
    password: string;
    mobile: string;
}

export async function addSubadmin(payload: AddSubaminPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addSubadmin, payload);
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

export interface EditSubadminPayload {
    id: string;
    roleId: string;
    name: string;
    email: string;
    password?: string;
    mobile: string;
}

export async function editSubadmin(payload: EditSubadminPayload) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.editSubadmin, payload);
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

export async function updateSubadminStatus(id: string) {
    try {
        const response = await createAxiosPrivate().patch(`${ADMIN_API_URL.updateSubadminStatus}?id=${id}`);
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
