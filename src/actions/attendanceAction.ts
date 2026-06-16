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

export interface Site {
    _id: string;
    name: string;
    email: string;
    mobile: string;
    profileImage?: string | null;
}

export interface Shift {
    _id: string;
    shiftName: string;
    startTime: string;
    endTime: string;
}

export interface Guard {
    _id: string;
    name: string;
    email: string;
    mobile: string;
    profileImage?: string | null;
}

export interface SchedulingPayload {
    _id: string;
    companyId: string;
    shiftId: string;
    guardId: string;
    siteId: string;
    assignedBy: string;
    fromDate: string;
    toDate: string;
    isCancel: number;
    isDeleted: number;
    instructions: string[];
    guard: Guard;
    site: Site;
    shift: Shift;
}

interface AttendanceListPayload {
    page?: number;
    limit?: number;
    search?: string;
    isCancel?: string;
    fromDate?: Date | string;
    toDate?: Date | string;
    guardId?: string;
    siteId?: string;
    status?: string;
}

export async function attendanceListApi(params: AttendanceListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.attendanceList, { params: params });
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

export interface UpdateManualAttendancePayload {
    type: number; // 1 for check-in, 2 for check-out
    attendanceId: string;
    time: string;
    date: Date | string; // Date in ISO format
}

export async function updateManualAttendance(payload: UpdateManualAttendancePayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.manualAttendanceUpdate, payload);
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

export interface CreateManualAttendancePayload {
    guardId: string;
    schedulingId: string;
    date: Date | string;
    checkInTime?: string;
    checkOutTime?: string;
}

export async function createManualAttendance(payload: CreateManualAttendancePayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.manualAttendanceCreate, payload);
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

export async function deleteAttendance(id: string) {
    try {
        const response = await createAxiosPrivate().delete(`${ADMIN_API_URL.deleteAttendance}?_id=${id}`);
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
