"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";

export type EmployeeAvailabilityStatus = "expiring" | "upcoming" | "free" | "gap";

export interface EmployeeAvailabilityItem {
    guardId: string;
    guardName: string;
    siteName: string;
    siteId: string;
    scheduleFrom: string | Date | null;
    scheduleTo: string | Date | null;
    daysLeft: number | null;
    status: EmployeeAvailabilityStatus;
    hasUpcomingScheduleGap?: boolean;
    gapFreeDays?: number | null;
}

export interface EmployeeAvailabilityListPayload {
    search?: string;
    daysLeft?: string;
    exactMatch?: boolean;
    page?: number;
    limit?: number;
    assigneeUserType?: number;
}

interface DataResponse {
    data?: EmployeeAvailabilityItem[];
    meta?: {
        total: number;
        page: number;
        limit: number;
    };
    error?: unknown;
    status: number;
}

export async function employeeAvailabilityApi(params: EmployeeAvailabilityListPayload = {}) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.employeeAvailability, {
            params,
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
