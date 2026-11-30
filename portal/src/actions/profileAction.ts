"use server";

import { createAxiosPrivate } from "@/security/useAxios";
import { DataResponse } from "./authAction";
import { ADMIN_API_URL } from "@/security/axios";

export interface CreateEmailSettingsPayload {
    senderName: string;
    senderEmail: string;
    smtpDriver: string;
    smtpHost: string;
    smtpUsername: string;
    smtpPassword: string;
    smtpEncryption: string;
    smtpPort: string;
}

export async function createEmailSettings(payload: CreateEmailSettingsPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.emailSettings, payload);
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

export async function getEmailSettings() {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getSettings);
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

export async function getCompanySettings() {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getCompanySettings);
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

export interface CreateCompanySettingsPayload {
    companyName: string;
    address: string;
    city: string;
    street?: string;
    state: string;
    country: string;
    zipcode?: string;
    countryId: string;
    stateId: string;
    cityId: string;
    logo?: string;
    attendanceTimezone?: string;
}

export async function createCompanySettings(payload: CreateCompanySettingsPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.companySettings, payload);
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

export interface HolidaySettingsPayload {
    holidays: Array<any>;
    removeHolidays: Array<any>;
}

export async function companyHolidaySettings(payload: HolidaySettingsPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.holidaySetting, payload);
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

export async function getCompanyHolidaySettings() {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getHolidaySetting);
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

export interface AvailabilitySettingsPayload {
    days: Array<any>;
}

export async function companyAvailabilitySettings(payload: AvailabilitySettingsPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.availabilitySetting, payload);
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

export async function getAvailabilitySetting() {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getAvailabilitySetting);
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

/*
 * Legacy annual leave settings API (annualPaidLeave, annualCompOffsLeave, annualFloaterLeave).
 * Disabled — leave balances are managed via company leave policy per guard.
 */
export interface leaveSettingPayload {
    guardId?: string;
    isPermission?: boolean;
}

/*
export async function getLeaveSetting(payload: leaveSettingPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.leaveSetting, { params: payload });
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

export interface CreateLeaveSettingsPayload {
    annualPaidLeave: number;
    annualCompOffsLeave: number;
    annualFloaterLeave: number;
}

export async function createLeaveSettings(payload: CreateLeaveSettingsPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.createLeaveSetting, payload);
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
*/

export async function getAttandanceSetting() {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getAttandanceSettingList);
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

export async function getAttandanceSettingV2() {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getAttandanceSettingV2);
        return {
            status: 1,
            data: response.data,
        };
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

export interface CreateAttendanceSettingsPayload {
    type: number;
    earlyCheckInTime?: number;
    autoCheckoutAfterShiftMinutes?: number;
    profileUpdateThreshold?: number;
    accountDeleteThreshold?: number;
    leaveEscalationThreshold?: number;
    attendanceApprovalEscalationThreshold?: number;
    supportTicketReminderInterval?: number;
    supportTicketEscalationInterval?: number;
    complaintReminderMinutes?: number;
    complaintEscalationMinutes?: number;
    leavePendingReminderIntervalMinutes?: number;
    guardOneTimeTaskReminderMinutes?: number;
    guardDailyTaskReminderMinutes?: number;
    guardWeeklyTaskReminderMinutes?: number;
    siteOneTimeTaskReminderMinutes?: number;
    siteDailyTaskReminderMinutes?: number;
    siteWeeklyTaskReminderMinutes?: number;
    incidentReminderMinutes?: number;
    incidentAutoUnassignMinutes?: number;
    guardAssetReturnEnabled?: boolean;
    guardLeavePolicyVisible?: boolean;
    applyTo?: 0 | 1;
}

export async function createAttendanceSettings(payload: CreateAttendanceSettingsPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addUpdateAttandanceSetting, payload);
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
