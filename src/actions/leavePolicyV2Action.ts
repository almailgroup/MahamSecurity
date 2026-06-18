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

export interface CreateLeavePolicyPayload {
    policyName: string;
    leaveYearType: "calendar" | "financial" | "anniversary";
    financialYearStart?: string;
}

export interface AdvanceNoticeDay {
    leaveDays: number;
    applyBeforeDays: number;
}

export interface CreateLeaveTypePayload {
    policyId: string;
    leaveName: string;
    leaveCode: string;
    paidType: "paid" | "unpaid";
    eligibleAfterDays: number;
    numberOfDaysPerYear: number;
    carryForwardDays: number;
    medicalDocumentRequired: boolean;
    advanceNoticeRequired: boolean;
    advanceNoticeDays: AdvanceNoticeDay[];
}

export interface LeavePolicyListParams {
    page?: number;
    limit?: number;
    search?: string;
    leaveYearType?: string;
}

export interface LeaveTypeListParams {
    page?: number;
    limit?: number;
    search?: string;
    policyId?: string;
    status?: string;
    paidType?: string;
}

export async function createLeavePolicyApi(payload: CreateLeavePolicyPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addLeavePolicyV2, payload);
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

export async function createLeaveTypeApi(payload: CreateLeaveTypePayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addLeaveTypeV2, payload);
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

export async function getLeavePoliciesApi(params: LeavePolicyListParams) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getLeavePoliciesV2, { params });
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

export async function getLeaveTypesApi(params: LeaveTypeListParams) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getLeaveTypesV2, { params });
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

export async function getLeavePolicyByIdApi(id: string) {
    try {
        const response = await createAxiosPrivate().get(`${ADMIN_API_URL.getLeavePolicyByIdV2}?id=${id}`);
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

export async function updateLeaveTypeStatusApi(leaveTypeId: string) {
    try {
        const response = await createAxiosPrivate().patch(
            `${ADMIN_API_URL.updateLeaveTypeStatusV2}?leaveTypeId=${leaveTypeId}`
        );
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

export async function checkLeaveYearTypeApi(leaveYearType: string) {
    try {
        const response = await createAxiosPrivate().get(
            `${ADMIN_API_URL.checkLeaveYearTypeV2}?leaveYearType=${leaveYearType}`
        );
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
