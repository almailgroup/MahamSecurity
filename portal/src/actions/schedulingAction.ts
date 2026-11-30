"use server";

import { ADMIN_API_URL, AUTH_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";

export interface DataResponse {
    data?: any;
    meta?: any;
    error?: any;
    message?: string;
    status: 1;
}

export interface Site {
    _id: string;
    name: string;
    email: string;
    mobile: string;
    profileImage?: string | null;
    isDeleted: number;
}

export interface Shift {
    _id: string;
    shiftName: string;
    startTime: string;
    endTime: string;
    isDeleted: number;
}

export interface Guard {
    _id: string;
    name: string;
    email: string;
    mobile: string;
    profileImage?: string | null;
    isDeleted: number;
}

export interface SchedulingPayload {
    _id: string;
    companyId: string;
    shiftId: string;
    assigneeId: string;
    /** UserType.GUARD (5) or UserType.SITE_SUPERVISOR (8); defaults to guard when missing */
    assigneeUserType?: number;
    siteId: string;
    assignedBy: string;
    fromDate: string | Date;
    toDate: string | Date;
    isCancel: number;
    isDeleted: number;
    instructions: string[];
    guard: Guard;
    site: Site;
    shift: Shift;
}

interface SchedulingListPayload {
    page?: number;
    limit?: number;
    search?: string;
    isCancel?: string;
    fromDate?: Date | string;
    toDate?: Date | string;
    shiftId?: string;
    assigneeId?: string;
    siteId?: string;
    /** UserType.GUARD (5) or UserType.SITE_SUPERVISOR (8); omit for all */
    assigneeUserType?: number | string;
}

export async function schedulingListApi(params: SchedulingListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.schedulingList, { params: params });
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

interface SiteSchedulingListPayload {
    page?: number;
    limit?: number;
    search?: string;
    isCancel?: string;
    fromDate?: Date | string;
    toDate?: Date | string;
    shiftId?: string;
    assigneeId?: string;
    siteId?: string;
    assigneeUserType?: number | string;
}

export async function siteSchedulingList(params: SiteSchedulingListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.siteSchedulingList, { params: params });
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

export async function cancelScheduling(id: string) {
    try {
        const response = await createAxiosPrivate().patch(`${ADMIN_API_URL.cancelScheduling}?schedulingId=${id}`);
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

export async function deleteScheduling(id: string) {
    try {
        const response = await createAxiosPrivate().delete(`${ADMIN_API_URL.deleteScheduling}?schedulingId=${id}`);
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

export interface AddSchedulingPayload {
    siteId: string;
    shiftId: string;
    assigneeId: string;
    assigneeUserType?: number;
    fromDate: string;
    toDate: string;
    instructions?: string[] | null;
}

export async function addScheduling(payload: AddSchedulingPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addScheduling, payload);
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

export interface EditSchedulingPayload {
    schedulingId: string;
    siteId?: string;
    shiftId: string;
    assigneeId: string;
    assigneeUserType?: number;
    fromDate: string;
    toDate: string;
    instructions?: string[];
}

export async function editScheduling(payload: EditSchedulingPayload) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.editScheduling, payload);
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

export interface ChangeSchedulePeriodPayload {
    assigneeIds: string[];
    schedulingId?: string;
    siteId?: string;
    assigneeUserType?: number;
    fromDate: string;
    toDate: string;
    startTime: string;
    endTime: string;
    /** Morning / Afternoon / Evening — used instead of Custom when a new shift row is created */
    shiftName?: string;
    instructions?: string[];
}

export async function changeSchedulePeriod(payload: ChangeSchedulePeriodPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.changeSchedulePeriod, payload);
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
