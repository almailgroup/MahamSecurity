"use server";

import { headers } from "next/headers";
import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";
import { getProfile } from "@/actions/authAction";
import type {
    AddIncidentReportPayload,
    AddIncidentReportResponsePayload,
    CreateIncidentReportPayload,
    DataResponse,
    DeleteIncidentReportPayload,
    IncidentReportListPayload,
    IncidentReportPayload,
    UpdateIncidentReportPayload,
} from "@/actions/incidentReportTypes";
import { withDefaultIncidentReportStatus } from "@/actions/incidentReportTypes";
import {
    INCIDENT_REPORT_MUTATION_BLOCKED_CODE,
    INCIDENT_REPORT_RESPONSE_BLOCKED_CODE,
    INCIDENT_REPORT_STATUS_REVERT_BLOCKED_CODE,
    canManageIncidentReportResponse,
    canSiteUserMutateIncidentReport,
    isIncidentResponseStatusRevertToPending,
    isSiteCreatedIncidentReport,
} from "@/actions/incidentReportPermissions";
import {
    fetchSupportRoleCommonRoles,
    fetchSupportRoleCommonRoleUsers,
} from "@/actions/supportRoleCommonAction";
import {
    resolveIncidentReportResponse,
    type IncidentReportResponseOwner,
} from "@/lib/incidentReportResponseModel";

const buildMutationBlockedResponse = (): DataResponse => ({
    status: 2,
    error: { error: INCIDENT_REPORT_MUTATION_BLOCKED_CODE },
    message: INCIDENT_REPORT_MUTATION_BLOCKED_CODE,
});

const buildResponseBlockedResponse = (): DataResponse => ({
    status: 2,
    error: { error: INCIDENT_REPORT_RESPONSE_BLOCKED_CODE },
    message: INCIDENT_REPORT_RESPONSE_BLOCKED_CODE,
});

const buildStatusRevertBlockedResponse = (): DataResponse => ({
    status: 2,
    error: { error: INCIDENT_REPORT_STATUS_REVERT_BLOCKED_CODE },
    message: INCIDENT_REPORT_STATUS_REVERT_BLOCKED_CODE,
});

const resolveResponseOwnerFromRequest = (): IncidentReportResponseOwner => {
    const pathUser = headers().get("x-slug");
    return pathUser === "site" ? "site" : "company";
};

const fetchIncidentReportById = async (
    incidentReportId: string
): Promise<IncidentReportPayload | null> => {
    const pathUser = headers().get("x-slug");
    const profileResponse = await getProfile();
    const profile = profileResponse?.data;
    const profileId = profile?._id || profile?.id;

    if (!profileId) {
        return null;
    }

    const params: IncidentReportListPayload = {
        page: 1,
        limit: 500,
    };

    if (pathUser === "site") {
        params.siteId = profileId;
    } else {
        params.companyId = profile?.companyId || profile?.company?._id || profileId;
    }

    const listResponse = await listIncidentReportsApi(params);
    if (listResponse.status === 2) {
        return null;
    }

    return listResponse.data?.find((item: IncidentReportPayload) => item._id === incidentReportId) ?? null;
};

const enforceIncidentReportResponseMutationGuard = async (
    incidentReportId: string,
    payload: AddIncidentReportResponsePayload,
    responseOwner: IncidentReportResponseOwner,
    isUpdate: boolean
): Promise<DataResponse | null> => {
    const report = await fetchIncidentReportById(incidentReportId);
    if (!report) {
        return null;
    }

    if (!canManageIncidentReportResponse(report)) {
        return buildResponseBlockedResponse();
    }

    if (isUpdate) {
        const existingResponse = resolveIncidentReportResponse(report, responseOwner);
        if (isIncidentResponseStatusRevertToPending(existingResponse?.action, payload.action)) {
            return buildStatusRevertBlockedResponse();
        }
    }

    return null;
};

const enforceSiteIncidentReportMutationGuard = async (
    incidentReportId: string
): Promise<DataResponse | null> => {
    const pathUser = headers().get("x-slug");
    if (pathUser !== "site") {
        return null;
    }

    const profileResponse = await getProfile();
    const siteId = profileResponse?.data?._id || profileResponse?.data?.id;
    if (!siteId) {
        return null;
    }

    const listResponse = await listIncidentReportsApi({ siteId, page: 1, limit: 500 });
    if (listResponse.status === 2) {
        return listResponse;
    }

    const report = listResponse.data?.find((item: IncidentReportPayload) => item._id === incidentReportId);
    if (!report || !isSiteCreatedIncidentReport(report)) {
        return null;
    }

    if (!canSiteUserMutateIncidentReport(report)) {
        return buildMutationBlockedResponse();
    }

    return null;
};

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

export async function addIncidentReportApi(payload: AddIncidentReportPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addIncidentReport, payload);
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

export async function updateIncidentReportApi(payload: UpdateIncidentReportPayload) {
    try {
        const guardResponse = await enforceSiteIncidentReportMutationGuard(payload.incidentReportId);
        if (guardResponse) {
            return guardResponse;
        }

        const response = await createAxiosPrivate().put(ADMIN_API_URL.updateIncidentReport, payload);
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

export async function deleteIncidentReportApi(payload: DeleteIncidentReportPayload) {
    console.log(payload);
    try {
        const guardResponse = await enforceSiteIncidentReportMutationGuard(payload.incidentReportId);
        if (guardResponse) {
            return guardResponse;
        }

        const response = await createAxiosPrivate().delete(
            ADMIN_API_URL.deleteIncidentReport,
            {
                data: {
                    incidentReportId: payload.incidentReportId,
                },
            }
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
    responseOwnerOverride?: IncidentReportResponseOwner
) {
    try {
        const responseOwner = responseOwnerOverride || resolveResponseOwnerFromRequest();
        const guardResponse = await enforceIncidentReportResponseMutationGuard(
            payload.incidentReportId,
            payload,
            responseOwner,
            false
        );
        if (guardResponse) {
            return guardResponse;
        }

        const endpoint =
            responseOwner === "site"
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
    responseOwnerOverride?: IncidentReportResponseOwner
) {
    try {
        const responseOwner = responseOwnerOverride || resolveResponseOwnerFromRequest();
        const guardResponse = await enforceIncidentReportResponseMutationGuard(
            payload.incidentReportId,
            payload,
            responseOwner,
            true
        );
        if (guardResponse) {
            return guardResponse;
        }

        const endpoint =
            responseOwner === "site"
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

export async function exportIncidentReportsApi(params: any, exportType: number, langCode?: string) {
    try {
        const queryParams = Object.fromEntries(
            Object.entries(params).filter(([, value]) => value !== undefined && value !== "")
        );
        const headers: Record<string, string> = {};
        if (langCode) {
            headers.lang = langCode;
        }
        const response = await createAxiosPrivate().get(ADMIN_API_URL.exportIncidentReports, {
            params: { ...queryParams, exportType },
            headers,
            responseType: "arraybuffer",
        });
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

export async function fetchIncidentReportRoles() {
    return fetchSupportRoleCommonRoles("incident-reports");
}

export async function fetchIncidentReportRoleUsers(roleId: string) {
    return fetchSupportRoleCommonRoleUsers("incident-reports", roleId);
}

export async function assignIncidentReportApi(payload: any) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.assignIncidentReport, payload);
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

export async function getIncidentAssignmentHistoryApi(incidentReportId: string) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getIncidentAssignmentHistory, {
            params: { incidentReportId },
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
