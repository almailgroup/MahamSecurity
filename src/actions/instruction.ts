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

interface instructionListPayload {
    page?: number;
    limit?: number;
    search?: string;
    isActive?: string;
    siteId?: string;
    isPermission?: boolean;
}

// Instruction
export async function getInstructionList(params: instructionListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.instructionList, { params: params });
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

interface instructionAddPayload {
    site?: string;
    title?: string;
    description?: string;
}
export async function addInstructionApi(payload: instructionAddPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addInstruction, payload);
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

interface instructionEditPayload {
    site?: string;
    title?: string;
    description?: string;
}
export async function editInstructionApi(payload: instructionEditPayload) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.editInstruction, payload);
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

export async function deleteInstructionApi(instructionId: string) {
    try {
        const response = await createAxiosPrivate().delete(ADMIN_API_URL.deleteInstruction, {
            params: {
                instructionId: instructionId,
            },
        });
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

export async function updateInstructionStatusApi(instructionId: string) {
    try {
        const response = await createAxiosPrivate().patch(`${ADMIN_API_URL.updateInstructionStatus}?instructionId=${instructionId}`);
        return response.data;
    } catch (error: any) {
        return {
            error: error.response?.data || "Unknown error",
            status: 2,
            errorCode: error.response?.status,
        };
    }
}
