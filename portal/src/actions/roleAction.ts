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

export interface RolePayload {
    _id: string;
    roleName: string;
    permissionIds: string[];
    status?: number;
}

interface RoleListPayload {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    isAll?: number;
    isPermission?: boolean;
}

export async function roleList(params: RoleListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.roleList, { params: params });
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

export async function roleTemplateList() {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.roleTemplates);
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

export async function deleteRole(id: string) {
    try {
        const response = await createAxiosPrivate().delete(`${ADMIN_API_URL.deleteRole}?id=${id}`);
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

export interface AddRolePayload {
    roleName: string;
    permissionIds: string[];
}

export async function addRole(payload: AddRolePayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addRole, payload);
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

export interface EditRolePayload {
    roleId: string;
    roleName: string;
    permissionIds: string[];
}

export async function editRole(payload: EditRolePayload) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.editRole, payload);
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

export async function updateRoleStatus(id: string) {
    try {
        const response = await createAxiosPrivate().put(`${ADMIN_API_URL.updateRoleStatus}?id=${id}`);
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

export async function getOneRoleDetails(id: string) {
    try {
        const response = await createAxiosPrivate().get(`${ADMIN_API_URL.roleDetails}?id=${id}`);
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

export async function permissionList(isPermission: boolean) {
    try {
        const response = await createAxiosPrivate().get(`${ADMIN_API_URL.permissionList}?isPermission=${isPermission}`);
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

export async function assignPermissionList() {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.assignPermissionList);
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
