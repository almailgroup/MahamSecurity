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

export interface IncidentReportPayload {
    _id: string;
    title?: string;
    subject?: string;
    description?: string;
    status?: number | string;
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
    companyId: string;
    siteId: string;
    guardId: string;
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
