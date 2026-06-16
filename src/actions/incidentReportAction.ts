"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";
import type {
    AddIncidentReportResponsePayload,
    CreateIncidentReportPayload,
    DataResponse,
    IncidentReportListPayload,
} from "@/actions/incidentReportTypes";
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

export async function addIncidentReportResponseApi(
    payload: AddIncidentReportResponsePayload,
    isSiteContext: boolean
) {
    try {
        const endpoint = isSiteContext
            ? ADMIN_API_URL.addSiteIncidentReportResponse
            : ADMIN_API_URL.addCompanyIncidentReportResponse;
        const response = await createAxiosPrivate().post(endpoint, payload);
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

export async function updateIncidentReportResponseApi(
    payload: AddIncidentReportResponsePayload,
    isSiteContext: boolean
) {
    try {
        const endpoint = isSiteContext
            ? ADMIN_API_URL.updateSiteIncidentReportResponse
            : ADMIN_API_URL.updateCompanyIncidentReportResponse;
        const response = await createAxiosPrivate().put(endpoint, payload);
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
