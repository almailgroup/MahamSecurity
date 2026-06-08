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

export interface AttendanceApprovalGuard {
    name?: string;
    email?: string;
    profileImage?: string | null;
}

export interface AttendanceApprovalPayload {
    _id: string;
    attendanceId: string;
    guardId: string;
    siteId: string;
    schedulingId: string;
    type: number;
    status: number;
    scheduledTime: string;
    actualTime: string;
    graceMinutes: number;
    minutesDeviation: number;
    siteApprovedBy?: string | null;
    siteApprovedAt?: string | null;
    companyApprovedBy?: string | null;
    companyApprovedAt?: string | null;
    rejectedBy?: string | null;
    rejectionReason?: string | null;
    rejectedAt?: string | null;
    createdAt?: string;
    guard?: AttendanceApprovalGuard;
}

export interface AttendanceApprovalListParams {
    page?: number;
    limit?: number;
    status?: string;
}

export async function attendanceApprovalList(params: AttendanceApprovalListParams) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.attendanceApprovalList, { params });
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

export async function getAttendanceApprovalDetail(approvalRequestId: string) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.attendanceApprovalDetail, {
            params: { approvalRequestId },
        });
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

export interface ApproveAttendanceApprovalPayload {
    approvalRequestId: string;
}

export async function approveAttendanceApproval(payload: ApproveAttendanceApprovalPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.attendanceApprovalApprove, payload);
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

export interface RejectAttendanceApprovalPayload {
    approvalRequestId: string;
    rejectionReason: string;
}

export async function rejectAttendanceApproval(payload: RejectAttendanceApprovalPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.attendanceApprovalReject, payload);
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
