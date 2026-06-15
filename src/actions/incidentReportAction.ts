"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";
import type { CreateIncidentReportPayload, DataResponse, IncidentReportListPayload } from "@/actions/incidentReportTypes";
import { withDefaultIncidentReportStatus } from "@/actions/incidentReportTypes";

export async function listIncidentReportsApi(params: IncidentReportListPayload) {
    try {
        const queryParams = Object.fromEntries(
            Object.entries(params).filter(([, value]) => value !== undefined && value !== "")
        );
        const response = await createAxiosPrivate().get(ADMIN_API_URL.listIncidentReports, {
            params: queryParams,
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

export async function createIncidentReportApi(payload: CreateIncidentReportPayload) {
    try {
        const response = await createAxiosPrivate().post(
            ADMIN_API_URL.createIncidentReport,
            withDefaultIncidentReportStatus(payload)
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
