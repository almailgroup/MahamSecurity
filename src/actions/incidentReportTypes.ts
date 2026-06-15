export interface IncidentReportDocument {
    fileUrl?: string;
    fileType?: string;
    name?: string;
    path?: string;
    type?: string;
    url?: string;
}

export interface IncidentReportResponse {
    action?: string | number;
    response?: string;
    document?: IncidentReportDocument[] | string[];
}

export enum IncidentReportStatus {
    OPEN = "open",
    IN_PROGRESS = "in_progress",
    RESOLVED = "resolved",
    REJECTED = "rejected",
}

export const DEFAULT_INCIDENT_REPORT_STATUS = IncidentReportStatus.OPEN;

export interface IncidentReportPayload {
    _id: string;
    title?: string;
    subject?: string;
    description?: string;
    status?: IncidentReportStatus | string;
    createdAt?: string;
    site?: {
        _id?: string;
        name?: string;
    };
    guard?: {
        _id?: string;
        name?: string;
    };
    user?: {
        _id?: string;
        name?: string;
    };
    siteResponse?: IncidentReportResponse;
    companyResponse?: IncidentReportResponse;
}

export interface IncidentReportListPayload {
    page?: number;
    limit?: number;
    search?: string;
    companyId?: string;
    siteId?: string;
    guardId?: string;
}

export interface CreateIncidentReportPayload {
    title: string;
    description: string;
    companyId: string;
    siteId: string;
    guardId?: string;
    status?: IncidentReportStatus;
    document?: IncidentReportDocument[];
}

export function withDefaultIncidentReportStatus(
    payload: CreateIncidentReportPayload
): CreateIncidentReportPayload & { status: IncidentReportStatus } {
    return {
        ...payload,
        status: payload.status ?? DEFAULT_INCIDENT_REPORT_STATUS,
    };
}

export interface DataResponse {
    data?: IncidentReportPayload[];
    meta?: {
        total?: number;
        page?: number;
        limit?: number;
    };
    error?: any;
    message?: string;
    status: number;
}
