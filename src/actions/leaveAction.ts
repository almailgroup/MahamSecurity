"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";
import type { LeaveEditHistoryEntry } from "@/components/common/leave/leaveEditHistoryTypes";
import { ExportFormat } from "./clientCommon";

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
    userType?: number;
    isDeleted?: number;
    isActive?: number;
}

export interface LeaveActionByUser {
    _id: string;
    name: string;
    userType?: number;
}

export interface LeaveDate {
    _id: string;
    date: string;
    durationType: number;
}

export interface LeavePayload {
    _id: string;
    userId: User;
    /** Site leave list returns guard under `user` instead of `userId`. */
    user?: User;
    leaveType: number;
    leaveCode?: string;
    companyLeaveTypeId?: string;
    leaveName?: string;
    totalDays: number;
    reason: string;
    status: number;
    siteStatus?: number;
    escalatedAt?: string | null;
    companyStatus?: number;
    siteActionBy?: LeaveActionByUser | null;
    siteActionAt?: string;
    companyActionBy?: LeaveActionByUser | null;
    companyActionAt?: string;
    siteRejectionReason?: string;
    companyRejectionReason?: string;
    isCancelled?: boolean;
    isSalaryReleased?: boolean;
    /** True when leave policy changed after this leave was approved — edit/cancel locked. */
    isPolicyChanged?: boolean;
    policyChangedAt?: string;
    previousLeavePolicyAssignmentId?: string;
    cancelledBy?: LeaveActionByUser | null;
    cancelledAt?: string;
    cancelledByType?: number;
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
    siteId?: string | { _id?: string };
    siteName?: string;
    editHistory?: LeaveEditHistoryEntry[];
}

export interface leaveListPayload {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    siteStatus?: string;
    companyStatus?: string;
    startDate?: Date | string;
    endDate?: Date | string;
    leaveType?: string;
    isPermission?: boolean;
    isAll?: boolean;
    siteId?: string;
    /** UserType.GUARD or UserType.SITE_SUPERVISOR — filters leave subject track */
    assigneeUserType?: string | number;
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

export async function exportLeaveListApi(
    params: leaveListPayload,
    exportType: ExportFormat
) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.exportLeaveList, {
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

export interface siteLeaveListPayload {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    siteStatus?: string;
    companyStatus?: string;
    startDate?: Date | string;
    endDate?: Date | string;
    leaveType?: string;
    assigneeUserType?: string | number;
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
    /** Subject User id (Employee or Site Supervisor). Omit for self-apply. */
    assigneeId?: string;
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
