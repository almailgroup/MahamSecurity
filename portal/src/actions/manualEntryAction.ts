"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";
import type { DataResponse } from "@/actions/attendanceAction";

export interface ManualEntryActionByUser {
    _id?: string;
    name?: string;
    userType?: number;
}

export interface ManualEntryRequestPayload {
    _id: string;
    guardId: string;
    siteManagementId: string;
    schedulingId: string;
    date: string;
    actionType?: number | null;
    checkInTime?: string | null;
    checkOutTime?: string | null;
    penaltyAmount?: number | null;
    appliedActionType?: number | null;
    appliedCheckInTime?: string | null;
    appliedCheckOutTime?: string | null;
    appliedPenaltyAmount?: number | null;
    reason?: string | null;
    status: number;
    source: number;
    /** True when this request owns DailyAttendance.manualEntryRequestId */
    isDayFinalAttendanceAction?: boolean;
    hasPreviousDayFinalAction?: boolean;
    previousDayFinalActionLabel?: string | null;
    previousDayFinalRejectionActionType?: number | null;
    previousDayFinalPenaltyAmount?: number | null;
    previousDayFinalSource?: string | null;
    requestedBy: string;
    requestedByUserType: number;
    requestedByUser?: ManualEntryActionByUser | null;
    appliedBy?: string | null;
    appliedByUser?: ManualEntryActionByUser | null;
    appliedAt?: string | null;
    rejectedBy?: string | null;
    rejectedByUser?: ManualEntryActionByUser | null;
    rejectedAt?: string | null;
    rejectionReason?: string | null;
    displayStatus?: number | null;
    attendanceId?: string | null;
    targetAttendance?: {
        checkIn?: string | null;
        checkOut?: string | null;
        autoCheckedOut?: boolean;
    } | null;
    createdAt?: string;
    guard?: { name?: string; email?: string; isDeleted?: number; isActive?: number };
    site?: { name?: string };
    schedule?: { fromDate?: string; toDate?: string; shiftId?: string };
    shift?: { shiftName?: string; startTime?: string; endTime?: string };
    shiftContext?: ManualEntryShiftContextPayload | null;
    shiftActionHistoryByRequest?: ManualEntryHistoryGroup[];
    requestActionHistory?: ManualEntryHistoryItem[];
}

export type ManualEntryShiftRequestAction = {
    requestId: string;
    requestLabel: string;
    requestNumber: number;
    actionType?: number | null;
    actionLabel?: string;
    status?: number;
    displayStatus?: number;
    checkInTime?: string | null;
    checkOutTime?: string | null;
    penaltyAmount?: number | null;
    createdAt?: string;
    performedByName?: string;
    performedByUserType?: number | null;
    performedAt?: string;
    supersededByRequestId?: string;
    supersededByRequestNumber?: number;
    supersededByRequestLabel?: string;
};

export type ManualEntryShiftContextPayload = {
    guardId: string;
    guardName?: string;
    shiftDate?: string;
    shiftName?: string;
    schedulingId?: string;
    dayRequests?: ManualEntryShiftRequestAction[];
    displayableExistingActions?: ManualEntryShiftRequestAction[];
    requestActionHistory?: ManualEntryHistoryItem[];
    shiftActionHistoryByRequest?: ManualEntryHistoryGroup[];
    /** Same-day late CI / early CO + missed selfie actions (Existing Actions Found). */
    attendanceShiftContext?: import("@/actions/attendanceApprovalAction").ShiftActionContextPayload | null;
};

export type ManualEntryHistoryItem = {
    _id: string;
    manualEntryRequestId: string;
    requestLabel: string;
    requestNumber: number;
    performedAt: string;
    performedByName: string;
    performedByUserType?: number | null;
    previousActionLabel: string;
    newActionLabel: string;
    remark?: string | null;
    supersededByRequestNumber?: number;
    supersededByRequestLabel?: string;
};

export type ManualEntryHistoryGroup = {
    manualEntryRequestId: string;
    requestLabel: string;
    requestNumber: number;
    actionType?: number | null;
    status?: number;
    displayStatus?: number;
    supersededByRequestId?: string;
    supersededByRequestNumber?: number;
    supersededByRequestLabel?: string;
    entries: ManualEntryHistoryItem[];
};

export interface CreateManualEntryPayload {
    guardId: string;
    schedulingId: string;
    date: string;
    actionType: number;
    checkInTime?: string;
    checkOutTime?: string;
    penaltyAmount?: number;
    reason?: string;
    attendanceId?: string;
}

export interface CreateManualAttendanceTimesPayload {
    guardId: string;
    schedulingId: string;
    date: string;
    checkInTime: string;
    checkOutTime: string;
}

export async function manualEntryList(params: {
    page?: number;
    limit?: number;
    /** Single status or comma-separated statuses (e.g. "1,3") */
    status?: number | string;
    search?: string;
    fromDate?: string;
    toDate?: string;
    shiftDate?: string;
    hasPenalty?: boolean | string;
    siteManagementId?: string;
    siteSupervisorId?: string;
    /** UserType.GUARD or UserType.SITE_SUPERVISOR — filters assignee track */
    assigneeUserType?: string | number;
}) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.manualEntryList, { params });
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

export async function manualEntryDetail(id: string) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.manualEntryDetail, {
            params: { id },
        });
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

export async function manualEntryShiftContext(params: {
    guardId: string;
    schedulingId: string;
    date: string;
}) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.manualEntryShiftContext, {
            params,
        });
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

export async function createManualEntryRequest(payload: CreateManualEntryPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.manualAttendanceCreate, payload);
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

export async function applyManualEntry(payload: CreateManualEntryPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.manualAttendanceCreate, payload);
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

export async function createManualAttendanceTimes(payload: CreateManualAttendanceTimesPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.manualAttendanceTimes, payload);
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

export interface ApproveManualEntryPayload {
    requestId: string;
    appliedActionType?: number;
    appliedCheckInTime?: string;
    appliedCheckOutTime?: string;
    appliedPenaltyAmount?: number;
}

export async function approveManualEntryRequest(payload: ApproveManualEntryPayload | string) {
    const body =
        typeof payload === "string"
            ? { requestId: payload }
            : payload;
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.manualEntryApprove, body);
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

export async function rejectManualEntryRequest(requestId: string, rejectionReason: string) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.manualEntryReject, {
            requestId,
            rejectionReason,
        });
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

export async function cancelManualEntryRequest(requestId: string) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.manualEntryCancel, { requestId });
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

export async function revokeManualEntryPenalty(
    requestId: string,
    payload: {
        revokeReason?: string | null;
        attendanceAction?: "approve" | "keep_previous" | null;
    } = {}
) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.manualEntryRevokePenalty, {
            requestId,
            revokeReason: payload.revokeReason,
            attendanceAction: payload.attendanceAction,
        });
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
