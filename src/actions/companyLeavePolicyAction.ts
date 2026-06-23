"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";
import { CompanyLeavePaidType, CompanyLeaveYearType } from "@/components/common/company-leave-policy/companyLeavePolicyEnums";

export interface DataResponse {
    data?: any;
    meta?: any;
    error?: any;
    message?: string;
    status: 1 | 2;
}

export interface CreateLeavePolicyPayload {
    policyName: string;
    leaveYearType: CompanyLeaveYearType;
    financialYearStart?: string;
    leaveTypes: LeaveTypePayload[];
}

export interface AdvanceNoticeDay {
    leaveDays: number;
    applyBeforeDays: number;
}

export interface LeaveTypePayload {
    leaveName: string;
    leaveCode: string;
    leaveType: CompanyLeavePaidType;
    eligibleAfterDays: number;
    numberOfDaysPerYear: number;
    carryForwardDays: number;
    medicalDocumentRequired: boolean;
    advanceNoticeRequired: boolean;
    advanceNoticeDays: AdvanceNoticeDay[];
}

export interface LeaveTypeFormInput {
    leaveName: string;
    leaveCode: string;
    leaveType: number | string;
    eligibleAfterDays: number | string;
    numberOfDaysPerYear: number | string;
    carryForwardDays: number | string;
    medicalDocumentRequired: boolean | undefined;
    advanceNoticeRequired: boolean | undefined;
    advanceNoticeDays: Array<{ leaveDays: number | string; applyBeforeDays: number | string }>;
}

export function buildLeaveTypePayload(values: LeaveTypeFormInput): LeaveTypePayload {
    return {
        leaveName: values.leaveName.trim(),
        leaveCode: values.leaveCode.trim().toUpperCase(),
        leaveType: Number(values.leaveType) as CompanyLeavePaidType,
        eligibleAfterDays: Number(values.eligibleAfterDays),
        numberOfDaysPerYear: Number(values.numberOfDaysPerYear),
        carryForwardDays: Number(values.carryForwardDays),
        medicalDocumentRequired: values.medicalDocumentRequired === true,
        advanceNoticeRequired: values.advanceNoticeRequired === true,
        advanceNoticeDays: values.advanceNoticeRequired === true
            ? values.advanceNoticeDays.map((rule) => ({
                leaveDays: Number(rule.leaveDays),
                applyBeforeDays: Number(rule.applyBeforeDays),
            }))
            : [],
    };
}

export interface LeavePolicyListParams {
    page?: number;
    limit?: number;
    search?: string;
    leaveYearType?: number | string;
}

export interface LeaveTypeListParams {
    page?: number;
    limit?: number;
    search?: string;
    policyId?: string;
    status?: string;
    leaveType?: string;
    paidType?: string;
}

export async function createLeavePolicyApi(payload: CreateLeavePolicyPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addCompanyLeavePolicy, payload);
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
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getCompanyLeavePolicies, { params });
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
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getCompanyLeaveTypes, { params });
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

export async function extractCreatedPolicyId(response: DataResponse): Promise<string | null> {
    const data = response?.data;
    if (!data) return null;
    if (typeof data === "string") return data;
    return (
        data.policyId ||
        data._id ||
        data.id ||
        data.data?._id ||
        data.data?.id ||
        data.policy?._id ||
        data.policy?.id ||
        null
    );
}

export async function extractApiErrorMessage(response: DataResponse | any): Promise<string | null> {
    const err = response?.error;
    if (typeof err === "string") return err;
    if (typeof err?.error === "string") return err.error;
    if (typeof err?.message === "string") return err.message;
    if (typeof response?.message === "string" && response.status === 2) return response.message;
    return null;
}

export async function normalizePolicyDetailsResponse(data: any) {
    if (!data) return null;
    const policy = data.policy ?? data;
    return {
        _id: policy._id ?? data._id,
        policyName: data.policyName ?? policy.policyName,
        leaveYearType: data.leaveYearType ?? policy.leaveYearType,
        financialYearStart: data.financialYearStart ?? policy.financialYearStart,
        financialYearEnd: data.financialYearEnd ?? policy.financialYearEnd,
        createdAt: data.createdAt ?? policy.createdAt,
        leaveTypes: Array.isArray(data.leaveTypes) ? data.leaveTypes : [],
    };
}

export async function getLeavePolicyByIdApi(policyId: string) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getCompanyLeavePolicies, {
            params: { policyId },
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

export async function updateLeaveTypeStatusApi(leaveTypeId: string) {
    try {
        const response = await createAxiosPrivate().patch(
            `${ADMIN_API_URL.updateCompanyLeaveTypeStatus}?leaveTypeId=${leaveTypeId}`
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
            `${ADMIN_API_URL.checkCompanyLeaveYearType}?leaveYearType=${leaveYearType}`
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

export async function createLeaveTypeApi(policyId: string, payload: LeaveTypePayload) {
    try {
        const response = await createAxiosPrivate().post(
            `${ADMIN_API_URL.addCompanyLeaveType}?policyId=${policyId}`,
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

export async function updateLeaveTypeApi(leaveTypeId: string, payload: LeaveTypePayload) {
    try {
        const response = await createAxiosPrivate().put(
            `${ADMIN_API_URL.updateCompanyLeaveType}?leaveTypeId=${leaveTypeId}`,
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
