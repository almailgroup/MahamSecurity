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
    isDeleted?: number;
    isActive?: number;
    userType?: number;
}

export interface ApprovalActionByUser {
    _id?: string;
    name?: string;
    userType?: number;
}

export interface ShiftActionConflictItem {
    approvalRequestId: string;
    requestLabel: string;
    requestNumber: number;
    actionLabel: string;
    performedByName?: string;
    performedByUserType?: number | null;
    performedAt?: string;
    status: number;
    companyStatus?: number;
    siteStatus?: number;
    type?: number;
    rejectionActionType?: number | null;
    penaltyAmount?: number | null;
    siteApprovedAt?: string | null;
    companyApprovedAt?: string | null;
    scheduledTime?: string | null;
    actualTime?: string | null;
    /** Unified history: attendance late CI/early CO vs missed selfie */
    sourceModule?: "attendance" | "selfie";
}

export interface ShiftActionContextPayload {
    guardId?: string;
    guardName?: string;
    shiftDate?: string;
    shiftName?: string;
    schedulingId?: string;
    existingRequestActions?: ShiftActionConflictItem[];
    displayableExistingActions?: ShiftActionConflictItem[];
    warningMessageKey?: string | null;
}

export interface ShiftActionHistoryItem {
    _id: string;
    eventType?: number | null;
    performedAt: string;
    performedByName: string;
    performedByUserType?: number | null;
    previousActionLabel: string;
    newActionLabel: string;
    requestLabel?: string;
    requestType?: number | null;
    remark?: string | null;
    approvalRequestId?: string | null;
    previousStatus?: number | null;
    newStatus?: number | null;
    previousRejectionActionType?: number | null;
    newRejectionActionType?: number | null;
    previousPenaltyAmount?: number | null;
    newPenaltyAmount?: number | null;
    linkedFromRequestNumber?: number | null;
    linkedFromRequestLabel?: string | null;
}

export interface ShiftActionHistoryGroup {
    approvalRequestId: string;
    requestLabel: string;
    requestNumber: number;
    requestType: number;
    scheduledTime?: string | null;
    actualTime?: string | null;
    entries: ShiftActionHistoryItem[];
}

export interface AttendanceApprovalPayload {
    _id: string;
    attendanceId: string;
    guardId: string;
    siteManagementId: string;
    schedulingId: string;
    type: number;
    status?: number;
    scheduledTime: string;
    actualTime: string;
    graceMinutes: number;
    minutesDeviation: number;
    siteApprovedBy?: string | null;
    siteApprovedAt?: string | null;
    siteApprovedByUser?: ApprovalActionByUser | null;
    companyApprovedBy?: string | null;
    companyApprovedAt?: string | null;
    companyApprovedByUser?: ApprovalActionByUser | null;
    rejectedBy?: string | null;
    rejectedByUser?: ApprovalActionByUser | null;
    rejectionReason?: string | null;
    rejectionActionType?: number | null;
    penaltyAmount?: number | null;
    penaltyOptionId?: string | { _id?: string } | null;
    rejectedAt?: string | null;
    penaltyRevoked?: boolean;
    /** True when this approval owns DailyAttendance.dayFinalActionApprovalId */
    isDayFinalAttendanceAction?: boolean;
    hasPreviousDayFinalAction?: boolean;
    previousDayFinalActionLabel?: string | null;
    previousDayFinalRejectionActionType?: number | null;
    previousDayFinalPenaltyAmount?: number | null;
    previousDayFinalSource?: string | null;
    createdAt?: string;
    guard?: AttendanceApprovalGuard;
    sameShiftRequestSequence?: number;
    isRepeatCheckIn?: boolean;
    isRepeatCheckOut?: boolean;
    siteStatus?: number;
    companyStatus?: number;
    canSiteUpdate?: boolean;
    shiftContext?: ShiftActionContextPayload | null;
    requestActionHistory?: ShiftActionHistoryItem[];
    shiftActionHistoryByRequest?: ShiftActionHistoryGroup[];
    attendance?: {
        checkIn?: string | null;
        checkOut?: string | null;
        selfieVerifications?: {
            imageUrl?: string | null;
            latitude?: number | null;
            longitude?: number | null;
            capturedAt?: string | null;
        } | null;
        checkOutSelfieVerifications?: {
            imageUrl?: string | null;
            latitude?: number | null;
            longitude?: number | null;
            capturedAt?: string | null;
        } | null;
    } | null;
}

export interface AttendanceApprovalListParams {
    page?: number;
    limit?: number;
    status?: string;
    siteStatus?: string;
    companyStatus?: string;
    type?: string;
    /** UserType.GUARD or UserType.SITE_SUPERVISOR — filters approval assignee track */
    assigneeUserType?: string | number;
    search?: string;
    fromDate?: string;
    toDate?: string;
    hasPenalty?: string;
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
    rejectionActionType: number;
    penaltyAmount?: number;
    penaltyOptionId?: string;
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

export interface RevokeAttendanceApprovalPenaltyPayload {
    approvalRequestId: string;
    revokeReason?: string | null;
    attendanceAction?: "approve" | "keep_previous" | null;
}

export async function revokeAttendanceApprovalPenalty(payload: RevokeAttendanceApprovalPenaltyPayload) {
    try {
        const response = await createAxiosPrivate().post(
            ADMIN_API_URL.attendanceApprovalRevokePenalty,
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
