"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";
import { ExportFormat } from "@/actions/clientCommon";

export interface DataResponse {
    data?: any;
    meta?: any;
    error?: any;
    message?: string;
    status: 1;
}

interface taskListPayload {
    page?: number;
    limit?: number;
    search?: string;
    isActive?: string;
    guardId?: string;
    userType?: string;
    type?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
    pendingApproval?: string;
    siteId?: string;
}

export async function getTaskList(params: taskListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.taskList, { params: params });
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

export interface TaskDocument {
    name: string;
    path: string;
    type: string;
    size: number; // Note: was fileSize before, changed to match incoming data
    thumbnail: string | null;
    _id?: string;
}

export interface taskAddPayload {
    guardId: string;
    title: string;
    description: string;
    startDate: string; // changed from number to string
    endDate?: string; // changed from number to string
    type: number;
    daysOfWeek?: number[];
    taskDocument?: TaskDocument[];
    removeTaskDocument: string[];
    _id?: string;
}

export async function addTaskApi(payload: taskAddPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addTask, payload);
        const responseDataObject: DataResponse = response.data;
        return responseDataObject;
    } catch (error: any) {
        return {
            error: error.response?.data,
            status: 2,
            errorCode: error.response?.status,
        };
    }
}

export interface TaskDocument {
    name: string;
    path: string;
    type: string;
    size: number;
    thumbnail: string | null;
    _id?: string;
}

export interface taskEditPayload {
    taskId: string;
    guardId: string;
    title: string;
    description: string;
    startDate: string;
    endDate?: string;
    type: number;
    daysOfWeek?: number[];
    taskDocument?: TaskDocument[];
    removeTaskDocument: string[];
    _id?: string;
}

export async function editTaskApi(payload: taskEditPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.editTask, payload);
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

export async function deleteTaskAPi(id: string) {
    try {
        const response = await createAxiosPrivate().delete(`${ADMIN_API_URL.deleteTask}?_id=${id}`);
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

interface taskDetailsListPayload {
    taskId: string;
    page?: number;
    limit?: number;
    status?: string;
    isApproved?: string;
    startDate?: string;
    endDate?: string;
}

export async function getTaskDetailsList(params: taskDetailsListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.taskDetailsList, { params });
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

export async function deleteTaskDetailsAPi(id: string) {
    try {
        const response = await createAxiosPrivate().delete(`${ADMIN_API_URL.taskDetailsDelete}?_id=${id}`);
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

export async function getSiteByCompany(companyId: string) {
    try {
        const response = await createAxiosPrivate().get(
            `${ADMIN_API_URL.getSitesByCompany}?companyId=${companyId}`,
            {} // empty body
        );
        return response.data;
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

interface taskListPayload {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    type?: string;
    isApproved?: string;
    startDate?: string;
    endDate?: string;
    siteId?: string;
}

export async function getTaskDetailList(params: taskListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getTaskDetail, { params: params });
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

export async function getActiveSchedulesForGuard(guardId: string) {
    try {
        const response = await createAxiosPrivate().get(`${ADMIN_API_URL.taskActiveSchedules}?guardId=${guardId}`);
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

export interface approveScheduledTaskPayload {
    scheduledTaskId: string;
    isApproved?: number;
    rescheduleReason?: string;
    rescheduleDate?: string;
    cancelSkipped?: boolean;
}

export async function approveScheduledTaskApi(payload: approveScheduledTaskPayload) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.approveScheduledTask, payload);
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

export interface updateGuardTaskPayload {
    taskId: string;
    type: number;
    status?: number;
    note?: string;
    scheduleDocument?: any[];
    scheduleremoveDocument?: string[];
    images?: string[];
}

export async function updateGuardTaskApi(payload: updateGuardTaskPayload) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.updateGuardTask, payload);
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

export interface updateTaskActiveStatusPayload {
    taskId: string;
}

export async function updateTaskActiveStatusApi(payload: updateTaskActiveStatusPayload) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.updateTaskActiveStatus, payload);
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

export async function exportTaskSummaryApi(params: taskListPayload, exportType: ExportFormat) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.exportTaskSummary, {
            params: { ...params, exportType },
            responseType: "arraybuffer",
        });
        return response.data;
    } catch (error: any) {
        return {
            error: error?.response?.data,
            status: 2,
            errorCode: error?.response?.status,
        };
    }
}

export async function exportScheduledTaskDetailApi(params: taskListPayload, exportType: ExportFormat) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.exportScheduledTaskDetail, {
            params: { ...params, exportType },
            responseType: "arraybuffer",
        });
        return response.data;
    } catch (error: any) {
        return {
            error: error?.response?.data,
            status: 2,
            errorCode: error?.response?.status,
        };
    }
}

export interface incompleteTaskPenaltyListPayload {
    page?: number;
    limit?: number;
    search?: string;
    decision?: string | number;
    startDate?: string;
    endDate?: string;
    /**
     * decidedAt (default) — filter by incompletePenaltyDecidedAt
     * startDate — filter by task startDate (payroll month)
     */
    dateField?: "decidedAt" | "startDate";
    /** UserType.GUARD or UserType.SITE_SUPERVISOR */
    assigneeUserType?: string | number;
}

/** Penalties page — Task Penalties tab (ScheduledTask fields only). */
export async function getIncompleteTaskPenaltyListApi(params: incompleteTaskPenaltyListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.incompleteTaskPenaltyList, {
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

export async function revokeIncompleteTaskPenaltyApi(payload: {
    scheduledTaskId: string;
    revokeReason?: string | null;
}) {
    try {
        const response = await createAxiosPrivate().post(
            ADMIN_API_URL.revokeIncompleteTaskPenalty,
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

