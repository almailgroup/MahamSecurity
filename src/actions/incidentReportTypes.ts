export interface IncidentReportDocument {
    fileUrl?: string;
    fileType?: string;
    name?: string;
    path?: string;
    type?: string;
    url?: string;
    size?: number;
    thumbnail?: string | null;
}

export interface IncidentReportResponse {
    action?: IncidentActionStatus | string | number;
    response?: string;
    document?: IncidentReportDocument[] | string[];
}

export enum IncidentActionStatus {
    PENDING = "pending",
    OPEN = "open",
    UNDER_INVESTIGATION = "underInvestigation",
    CLOSE = "close",
}

export enum IncidentReportStatus {
    PENDING = "pending",
    OPEN = "open",
    UNDER_INVESTIGATION = "underInvestigation",
    CLOSE = "close",
}

export const DEFAULT_INCIDENT_REPORT_STATUS = IncidentReportStatus.OPEN;

export interface IncidentReportPayload {
    _id: string;
    title?: string;
    subject?: string;
    description?: string;
    status?: IncidentReportStatus | string;
    createdAt?: string;
    document?: IncidentReportDocument[] | string[];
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

export interface AddIncidentReportResponsePayload {
    incidentReportId: string;
    action: IncidentActionStatus;
    response: string;
    document?: IncidentReportDocument[];
    removeDocument?: string[];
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
