import { UserType } from "@/actions/clientCommon";
import {
    IncidentActionStatus,
    IncidentReportStatus,
    type IncidentReportPayload,
    type IncidentReportResponse,
} from "@/actions/incidentReportTypes";
import {
    canSiteUserMutateIncidentReport,
    hasCompanyTakenActionOnIncidentReport,
    isSiteCreatedIncidentReport,
} from "@/actions/incidentReportPermissions";

type StatusVariant = "lightOrange" | "lightWarning" | "lightPrimary" | "lightSuccess" | "lightDanger" | "light";

type IncidentStatusConfig = {
    labelKey: string;
    variants: StatusVariant;
};

const normalizeStatusKey = (value: string | number | undefined | null): string =>
    String(value ?? "").toLowerCase();

const incidentStatusMap: Record<string, IncidentStatusConfig> = {
    [IncidentReportStatus.PENDING.toLowerCase()]: {
        labelKey: "incident_report.status_pending",
        variants: "lightOrange",
    },
    [IncidentReportStatus.OPEN.toLowerCase()]: {
        labelKey: "incident_report.status_open",
        variants: "lightWarning",
    },
    [IncidentReportStatus.UNDER_INVESTIGATION.toLowerCase()]: {
        labelKey: "incident_report.status_under_investigation",
        variants: "lightPrimary",
    },
    [IncidentReportStatus.CLOSE.toLowerCase()]: {
        labelKey: "incident_report.status_close",
        variants: "lightSuccess",
    },
};

const getIncidentStatusConfig = (
    value: string | number | undefined | null
): IncidentStatusConfig | undefined => incidentStatusMap[normalizeStatusKey(value)];

export const getIncidentReportStatusInfo = (
    status: IncidentReportStatus | string | number | undefined,
    t: (key: string) => string
): { label: string; variants: StatusVariant } => {
    const config = getIncidentStatusConfig(status);

    if (!config) {
        return { label: t("incident_report.status_unknown"), variants: "light" };
    }

    return { label: t(config.labelKey), variants: config.variants };
};

export const getIncidentReportActionLabel = (
    action: string | number | undefined | null,
    t: (key: string) => string
): string => {
    if (action === undefined || action === null || action === "") {
        return t("incident_report.status_pending");
    }

    const config = getIncidentStatusConfig(action);
    return config ? t(config.labelKey) : String(action);
};

export const INCIDENT_ACTION_OPTIONS = [
    IncidentActionStatus.PENDING,
    IncidentActionStatus.OPEN,
    IncidentActionStatus.UNDER_INVESTIGATION,
    IncidentActionStatus.CLOSE,
] as const;

export const getIncidentActionOptions = (t: (key: string) => string) =>
    INCIDENT_ACTION_OPTIONS.map((value) => ({
        value,
        label: getIncidentReportActionLabel(value, t),
    }));

export const getIncidentReportResponseStatusInfo = (
    response: IncidentReportResponse | undefined,
    t: (key: string) => string
): { label: string; variants: StatusVariant } => {
    const action = response?.action;

    if (action === undefined || action === null || action === "") {
        return getIncidentReportStatusInfo(IncidentReportStatus.PENDING, t);
    }

    return getIncidentReportStatusInfo(action, t);
};

export const resolveIncidentReportResponseStatusValue = (
    response?: IncidentReportResponse
): string => {
    const action = response?.action;

    if (action === undefined || action === null || action === "") {
        return IncidentReportStatus.PENDING;
    }

    return String(action);
};

export const hasIncidentReportResponse = (responseData?: IncidentReportResponse) => {
    const action = normalizeStatusKey(responseData?.action);
    const hasAction = Boolean(action && action !== IncidentReportStatus.PENDING.toLowerCase());

    return Boolean(
        hasAction ||
            responseData?.response?.trim() ||
            (Array.isArray(responseData?.document) && responseData.document.length > 0)
    );
};

export const isIncidentReportClosedByCompany = (report: IncidentReportPayload): boolean => {
    const companyAction = normalizeStatusKey(report.companyResponse?.action);
    const reportStatus = normalizeStatusKey(report.status);

    return (
        companyAction === IncidentReportStatus.CLOSE.toLowerCase() ||
        reportStatus === IncidentReportStatus.CLOSE.toLowerCase()
    );
};

export {
    canSiteUserMutateIncidentReport,
    hasCompanyTakenActionOnIncidentReport,
    isSiteCreatedIncidentReport,
} from "@/actions/incidentReportPermissions";

export const canEditSiteIncidentReport = ({
    report,
    userType,
    permissions,
}: {
    report: IncidentReportPayload;
    userType?: number;
    permissions: string[];
}): boolean => {
    if (!isSiteCreatedIncidentReport(report)) {
        if (userType === UserType.COMPANY || userType === UserType.SUPERVISOR) {
            return permissions.includes("incident_report_edit") && !isIncidentReportClosedByCompany(report);
        }

        return false;
    }

    if (userType === UserType.SITES) {
        return canSiteUserMutateIncidentReport(report);
    }

    if (userType === UserType.COMPANY || userType === UserType.SUPERVISOR) {
        return permissions.includes("incident_report_edit") && !isIncidentReportClosedByCompany(report);
    }

    return false;
};

export const canDeleteSiteIncidentReport = ({
    report,
    userType,
    permissions,
}: {
    report: IncidentReportPayload;
    userType?: number;
    permissions: string[];
}): boolean => {
    if (!isSiteCreatedIncidentReport(report)) {
        if (userType === UserType.COMPANY || userType === UserType.SUPERVISOR) {
            return permissions.includes("incident_report_delete") && !isIncidentReportClosedByCompany(report);
        }

        return false;
    }

    if (userType === UserType.SITES) {
        return canSiteUserMutateIncidentReport(report);
    }

    if (userType === UserType.COMPANY || userType === UserType.SUPERVISOR) {
        return permissions.includes("incident_report_delete") && !isIncidentReportClosedByCompany(report);
    }

    return false;
};
