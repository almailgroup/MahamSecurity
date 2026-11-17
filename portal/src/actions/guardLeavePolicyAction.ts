"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";
import type { DataResponse } from "@/actions/leaveAction";

export interface GuardLeaveBalance {
    companyLeaveTypeId?: string;
    leaveName: string;
    leaveCode: string;
    leaveType: number;
    allocatedDays: number;
    takenDays: number;
    remainingDays?: number;
    carryForwardDays?: number;
    eligibleAfterDays?: number;
    medicalDocumentRequired?: boolean;
    advanceNoticeRequired?: boolean;
    advanceNoticeDays?: Array<{ leaveDays: number; applyBeforeDays: number }>;
}

export interface GuardLeaveBalancesResponse {
    assignment: {
        _id: string;
        policyId: string;
        policyName: string;
        leaveYearType: number;
        effectiveFrom: string;
    } | null;
    leaveBalances: GuardLeaveBalance[];
}

export interface LeavePolicySummaryItem {
    leaveCode: string;
    leaveName: string;
    allocated: number;
    taken: number;
    remaining: number;
}

export interface PolicyChangePreview {
    currentPolicyId: string | null;
    newPolicyId: string;
    newPolicyName: string;
    oldLeaveSummary: LeavePolicySummaryItem[];
    newLeaveSummary: LeavePolicySummaryItem[];
    newLeaveBalances: Array<{ leaveCode: string; allocatedDays: number }>;
}

export async function getGuardLeaveBalances(guardId: string, isPermission = false) {
    try {
        const response = await createAxiosPrivate().get(
            `${ADMIN_API_URL.guardLeavePolicyBase}/${guardId}/leave-balances`,
            { params: isPermission ? { isPermission: true } : undefined }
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

export async function canChangeGuardLeavePolicy(guardId: string) {
    try {
        const response = await createAxiosPrivate().get(
            `${ADMIN_API_URL.guardLeavePolicyBase}/${guardId}/leave-policy/can-change`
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

export async function previewGuardLeavePolicyChange(guardId: string, newPolicyId: string) {
    try {
        const response = await createAxiosPrivate().put(
            `${ADMIN_API_URL.guardLeavePolicyBase}/${guardId}/leave-policy/change`,
            { newPolicyId }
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

export interface ConfirmPolicyChangePayload {
    newPolicyId: string;
    leaveBalanceOverrides?: Array<{ leaveCode: string; allocatedDays: number }>;
}

export async function confirmGuardLeavePolicyChange(
    guardId: string,
    payload: ConfirmPolicyChangePayload
) {
    try {
        const response = await createAxiosPrivate().post(
            `${ADMIN_API_URL.guardLeavePolicyBase}/${guardId}/leave-policy/confirm`,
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
