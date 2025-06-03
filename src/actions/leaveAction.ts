"use server"

import { ADMIN_API_URL, AUTH_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";

export interface DataResponse {
    data?: any
    meta?: any
    error?: any
    message?: string
    status: 1
}

export interface LeavePayload {
    _id: string;
    userId: string;
    leaveType: number;
    startDate: Date | string;
    endDate: Date | string;
    totalDays: number;
    durationType: number;
    reason: string;
    status: string;
    approvedBy?: string;
    approvedAt?: Date | string;
    rejectionReason?: string;
    attachments?: string[];

}

export interface leaveListPayload {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    startDate?: Date | string;
    endDate?: Date | string;
}

export async function leaveList(params: leaveListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.leaveList, { params: params, });
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2,
            errorCode: error.response?.status
        }));
    }
}

export interface approveRejectLeavePayload {
    leaveId: string;
    rejectionReason?: string;
    status: number;
}

export async function approveRejectLeave(payload: approveRejectLeavePayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.approvedRejectLeave, payload);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2,
            errorCode: error.response?.status
        }));
    }
}

export async function getLeaveDetails(id: string) {
    try {
        const response = await createAxiosPrivate().get(`${ADMIN_API_URL.getLeaveById}/${id}`);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2,
            errorCode: error.response?.status
        }));
    }
}

export interface applyLeavePayload {
    leaveType: number;
    startDate?: Date | string;
    endDate?: Date | string;
    durationType: number;
    reason: string;
    attachments?: string[];
}

export async function applyLeave(payload: applyLeavePayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.applyLeave, payload);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2,
            errorCode: error.response?.status
        }));
    }
}