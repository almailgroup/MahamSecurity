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

// ── GET POLICY LIST ──────────────────────────────────────────────────────
interface PolicyListPayload {
    page?: number;
    limit?: number;
    search?: string;
    type?: string;
    visibleTo?: string;
}

export async function getPolicyList(params: PolicyListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.policyList, { params });
        console.log(response.data, "response.data");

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

// ── ADD OR UPDATE POLICY ─────────────────────────────────────────────────
export interface MultiLangField {
    en: string;
    hi?: string;
    ar?: string;
    ur?: string;
}

export interface PolicyAddUpdatePayload {
    _id?: string;           // present on update
    title: MultiLangField;
    description: MultiLangField;
    targetType?: string | number;
    siteId?: string;
    guardId?: string;
    roleId?: string;
    roleCode?: string;
    roleCodes?: string[];
    isAll?: number;
    policyTemplate?: string;
    policyTemplateId?: string;
    documents?: {
        _id?: string;
        name: string;
        size?: number;
        type?: string;
        fileUrl?: string;
    }[];
}

export async function getPolicyTemplatesApi() {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getPolicyTemplates);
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

export async function addOrUpdatePolicyApi(payload: PolicyAddUpdatePayload) {
    console.log(payload, "payload");

    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addOrUpdatePolicy, payload);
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

// ── DELETE POLICY ────────────────────────────────────────────────────────
export async function deletePolicyApi(policyId: string) {
    try {
        const response = await createAxiosPrivate().delete(
            `${ADMIN_API_URL.deletePolicy}?policyId=${policyId}`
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

// ── UPDATE POLICY STATUS ─────────────────────────────────────────────────
export async function updatePolicyStatusApi(policyId: string) {
    try {
        const response = await createAxiosPrivate().patch(
            `${ADMIN_API_URL.updatePolicyStatus}?policyId=${policyId}`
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
export const addPolicyApi = (payload: any) => addOrUpdatePolicyApi(payload);
export const editPolicyApi = (payload: any) => addOrUpdatePolicyApi(payload);
