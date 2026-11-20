export interface IncidentReportDocument {
    _id?: string;
    name?: string;
    description?: string;
    type?: string;
    fileUrl?: string;
    size?: number | string;
    // frontend-only fields for display/upload
    path?: string;
    url?: string;
    fileType?: string;
    thumbnail?: string | null;
}

export interface IncidentReportResponse {
    _id?: string;
    action?: IncidentActionStatus | string | number;
    response?: string;
    document?: IncidentReportDocument[] | string[];
    createdAt?: string;
    updatedAt?: string;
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

export interface IncidentReportAddress {
    fullAddress?: string;
    displayAddress?: string;
    country?: string;
    latitude?: string | number;
    longitude?: string | number;
}

export interface IncidentReportPayload {
    _id: string;
    title?: string;
    subject?: string;
    assignedTo?: string[];
    assignedToRoleId?: string;
    assignType?: number;
    assignedToRoleData?: { _id?: string; roleName?: string } | null;
    assignedToUsers?: { _id?: string; name?: string }[];
    description?: string;
    incidentDate?: string;
    incidentTypeId?:
        | string
        | {
              _id?: string;
              title?: string;
              isActive?: number;
          };
    address?: string | IncidentReportAddress;
    latitude?: string | number;
    longitude?: string | number;
    status?: IncidentReportStatus | string;
    siteStatus?: string;
    createdAt?: string;
    updatedAt?: string;
    createdByType?: number;
    createdById?: string;
    document?: IncidentReportDocument[] | string[];
    companyId?: string | {
        _id?: string;
        name?: string;
        email?: string;
        userType?: number;
    };
    guardId?: string | {
        _id?: string;
        name?: string;
        email?: string;
        userType?: number;
    };
    siteId?: {
        _id?: string;
        name?: string;
        email?: string;
        userType?: number;
    };
    siteManagementId?:
        | string
        | {
              _id?: string;
              name?: string;
              email?: string;
              userType?: number;
          };
    siteSupervisorId?:
        | string
        | {
              _id?: string;
              name?: string;
              email?: string;
              userType?: number;
          };
    site?: {
        _id?: string;
        name?: string;
    };
    company?: {
        _id?: string;
        name?: string;
        companyId?: string;
        companyName?: string;
        companyDetails?: {
            companyName?: string;
        };
    };
    guard?: {
        _id?: string;
        name?: string;
    };
    user?: {
        _id?: string;
        name?: string;
    };
    siteResponse?: IncidentReportResponse[];
    companyResponse?: IncidentReportResponse[];
}

export interface IncidentReportListPayload {
    page?: number;
    limit?: number;
    search?: string;
    companyId?: string;
    siteId?: string;
    siteSupervisorId?: string;
    guardId?: string;
    reportType?: number;
    fromDate?: string;
    toDate?: string;
    status?: string;
}

export enum IncidentReportType {
    SITE = "site",
    GUARD = "guard",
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

export interface IncidentReportLocation {
    type: "Point";
    coordinates: [number, number];
}

export interface AddIncidentReportPayload {
    subject: string;
    description: string;
    incidentTypeId: string;
    incidentDate: string;
    address: IncidentReportAddress;
    companyId: string;
    siteId: string;
    guardId: string | null;
    createdByType: number;
    createdById: string;
    document?: IncidentReportDocument[];
    location?: IncidentReportLocation;
    isDeleted: 0;
}

export interface UpdateIncidentReportPayload {
    incidentReportId: string;
    subject: string;
    description: string;
    incidentTypeId: string;
    incidentDate: string;
    address: IncidentReportAddress;
    companyId: string;
    guardId: string | null;
    createdByType: number;
    createdById: string;
    document?: IncidentReportDocument[];
    location?: IncidentReportLocation;
    removeDocument?: string[];
    isDeleted: 0;
}

export interface DeleteIncidentReportPayload {
    incidentReportId: string;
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
