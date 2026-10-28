"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";

export interface DataResponse {
    data?: any;
    meta?: any;
    error?: any;
    message?: string;
    status: number;
}

export interface ActionByUser {
    _id: string;
    name: string;
    userType?: number;
}

export interface EmployeeActivationRequestPayload {
    _id: string;
    requestId?: string;
    userId?: string;
    siteManagementId?: string;
    siteId?: string;
    name?: string;
    siteName?: string;
    requesterUserType?: number | null;
    companyStatus: number; // 1=pending, 2=approved, 3=rejected
    siteStatus: number;    // 1=pending, 2=approved, 3=rejected, 4=escalated
    adminStatus?: number | null;
    siteActionBy?: ActionByUser | null;
    companyActionBy?: ActionByUser | null;
    adminActionBy?: ActionByUser | null;
    companyRejectReason?: string | null;
    siteRejectReason?: string | null;
    adminRejectReason?: string | null;
    accountDeleteReason?: string | null;
    escalatedAt?: string | null;
    canSiteAct?: boolean;
    canAdminAct?: boolean;
    status: number;
    createdAt?: string;
    updatedAt?: string;
}

export interface ListParams {
    page?: number;
    limit?: number;
    status?: string;
    siteStatus?: string;
    companyStatus?: string;
    adminStatus?: string;
    requesterUserType?: string | number;
    siteId?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
}

export interface ApproveRejectPayload {
    requestId: string;
    status: number; // 2=approve, 3=reject
    rejectReason?: string;
}

export async function getEmployeeActivationRequestListApi(params: ListParams) {
    try {
        const response = await createAxiosPrivate().get(
            ADMIN_API_URL.employeeActivationRequestList,
            { params }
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

export async function approveRejectEmployeeActivationRequestApi(payload: ApproveRejectPayload) {
    try {
        const response = await createAxiosPrivate().post(
            ADMIN_API_URL.employeeActivationRequestApproveReject,
            payload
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
