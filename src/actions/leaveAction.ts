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

export interface User {
    _id: string;
    name: string;
    email: string;
}

export interface LeaveDate {
    _id: string;
    date: string;
    durationType: number;
}

export interface LeavePayload {
    _id: string;
    userId: User;
    leaveType: number;
    leaveCode?: string;
    companyLeaveTypeId?: string;
    leaveName?: string;
    totalDays: number;
    reason: string;
    status: number;
    siteStatus?: number;
    companyStatus?: number;
    siteRejectionReason?: string;
    companyRejectionReason?: string;
    isCancelled?: boolean;
    appliedBy?: User;
    appliedByType?: number;
    approvedBy?: User;
    approvedAt?: string;
    rejectionReason?: string;
    isDeleted: number;
    createdAt?: string;
    updatedAt?: string;
    leaveDate: LeaveDate[];
    documents?: string[];
}

export interface leaveListPayload {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    startDate?: Date | string;
    endDate?: Date | string;
    leaveType?: string;
    isPermission?: boolean;
    isAll?: boolean;
}

export async function leaveList(params: leaveListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.leaveList, { params: params });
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

export interface siteLeaveListPayload {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    startDate?: Date | string;
    endDate?: Date | string;
    leaveType?: string;
}

export async function siteLeaveList(params: siteLeaveListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.siteLeaveList, { params: params });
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

export interface approveRejectLeavePayload {
    leaveId: string;
    rejectionReason?: string;
    status: number;
}

export async function approveRejectLeave(payload: approveRejectLeavePayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.approvedRejectLeave, payload);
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

export async function getLeaveDetails(id: string) {
    try {
        const response = await createAxiosPrivate().get(`${ADMIN_API_URL.getLeaveById}/${id}`);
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

export interface LeaveDate {
    date: string; // Format: 'YYYY-MM-DD'
    durationType: number; // 1: FIRST_HALF, 2: SECOND_HALF, 3: FULL_DAY
}

export interface Attachment {
    name: string;
    size: number;
    type: string;
    path: string;
    thumbnail: string | null;
}

export interface ApplyLeavePayload {
    _id?: string;
    guardId?: string;
    companyLeaveTypeId: string;
    reason: string;
    leaveDate: LeaveDate[];
    attachments?: Attachment[];
    removeAttachments?: string[];
}

export async function applyLeave(payload: ApplyLeavePayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.applyLeave, payload);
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

export interface LeaveEntry {
    leaveId: string;
    status?: number;
    rejectionReason?: string;
}
export interface bulkApprovedRejectLeavePayload {
    leaves: LeaveEntry[];
}

export async function bulkApprovedRejectLeave(payload: bulkApprovedRejectLeavePayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.bulkApprovedRejectLeave, payload);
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

export async function cancelLeave(leaveId: string) {
    try {
        const response = await createAxiosPrivate().put(`${ADMIN_API_URL.leaveById}/${leaveId}/cancel`);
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

export interface EditLeavePayload {
    companyLeaveTypeId?: string;
    leaveDate: LeaveDate[];
    reason?: string;
}

export async function editLeave(leaveId: string, payload: EditLeavePayload) {
    try {
        const response = await createAxiosPrivate().put(
            `${ADMIN_API_URL.leaveById}/${leaveId}/edit`,
            payload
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
