"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";
import type {
    AddComplainPayload,
    ApproveComplainPayload,
    ComplainListPayload,
    DataResponse,
    EditComplainPayload,
    ReassignComplainPayload,
    ReplyComplainPayload,
} from "@/actions/complainTypes";
import { fetchSupportRoleCommonGuardDefaultSite, fetchSupportRoleCommonRoles, fetchSupportRoleCommonRoleUsers } from "@/actions/supportRoleCommonAction";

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

export async function fetchComplainTargetRoles() {
    return fetchSupportRoleCommonRoles("complain", "target");
}

export async function fetchComplainRoles() {
    return fetchSupportRoleCommonRoles("complain", "assign");
}

export async function fetchComplainRoleUsers(roleId: string) {
    return fetchSupportRoleCommonRoleUsers("complain", roleId);
}

export async function fetchComplainGuardDefaultSite(complainId: string) {
    return fetchSupportRoleCommonGuardDefaultSite({ complainId });
}

export async function approveComplain(payload: ApproveComplainPayload) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.complainApprove, payload);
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

export async function reassignComplain(payload: ReassignComplainPayload) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.complainReassign, payload);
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

export async function exportComplainApi(
    params: ComplainListPayload,
    exportType: number
) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.exportComplain, {
            params: { ...params, exportType },
            responseType: "arraybuffer",
        });
        return response.data;
    } catch (error: any) {
        return {
            error: error?.response?.data,
            status: 2,
            errorCode: error?.response?.status,
        };
    }
}
