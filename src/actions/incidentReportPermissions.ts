import { UserType } from "@/actions/clientCommon";
import {
    IncidentReportResponse,
    IncidentReportStatus,
    type IncidentReportPayload,
} from "@/actions/incidentReportTypes";

export const INCIDENT_REPORT_MUTATION_BLOCKED_CODE = "INCIDENT_REPORT_MUTATION_BLOCKED";
export const INCIDENT_REPORT_RESPONSE_BLOCKED_CODE = "INCIDENT_REPORT_RESPONSE_BLOCKED";
export const INCIDENT_REPORT_STATUS_REVERT_BLOCKED_CODE = "INCIDENT_REPORT_STATUS_REVERT_BLOCKED";

const normalizeStatusKey = (value: string | number | undefined | null): string =>
    String(value ?? "").toLowerCase();

export const isIncidentReportClosed = (report: IncidentReportPayload): boolean => {
    const raw = report.companyResponse;
    const lastCompanyResponse = Array.isArray(raw)
        ? raw[raw.length - 1]
        : (raw as unknown as IncidentReportResponse | undefined);
    const companyAction = normalizeStatusKey(lastCompanyResponse?.action);
    const reportStatus = normalizeStatusKey(report.status);

    return (
        companyAction === IncidentReportStatus.CLOSE.toLowerCase() ||
        reportStatus === IncidentReportStatus.CLOSE.toLowerCase()
    );
};

// Site response closed check: siteResponse ni last action "close" hoy to site response na kari shake
export const isSiteResponseClosed = (report: IncidentReportPayload): boolean => {
    const raw = report.siteResponse;
    const lastSiteResponse = Array.isArray(raw)
        ? raw[raw.length - 1]
        : (raw as unknown as IncidentReportResponse | undefined);
    const siteAction = normalizeStatusKey(lastSiteResponse?.action);
    const siteStatus = normalizeStatusKey(report.siteStatus);

    return (
        siteAction === IncidentReportStatus.CLOSE.toLowerCase() ||
        siteStatus === IncidentReportStatus.CLOSE.toLowerCase()
    );
};

// Company response closed check: companyResponse ni last action "close" hoy to company response na kari shake
export const isCompanyResponseClosed = (report: IncidentReportPayload): boolean =>
    isIncidentReportClosed(report);

export const canManageIncidentReportResponse = (report: IncidentReportPayload): boolean =>
    !isIncidentReportClosed(report);

export const hasCompanyTakenActionOnIncidentReport = (report: IncidentReportPayload): boolean => {
    const raw = report.companyResponse;

    // companyResponse array check karvo
    if (raw) {
        const lastResponse = Array.isArray(raw)
            ? (raw.length === 0 ? undefined : raw[raw.length - 1])
            : (raw as unknown as IncidentReportResponse);

        if (lastResponse) {
            const companyAction = normalizeStatusKey(lastResponse?.action);
            const hasStatusChange = Boolean(
                companyAction && companyAction !== IncidentReportStatus.PENDING.toLowerCase()
            );
            const hasResponseContent = Boolean(
                lastResponse?.response?.trim() ||
                (Array.isArray(lastResponse?.document) && lastResponse.document.length > 0)
            );

            if (hasStatusChange || hasResponseContent) return true;
        }
    }

    // Fallback: report.status check karvo — je company portal thi set thay chhe
    const reportStatus = normalizeStatusKey(report.status);
    const isNonPendingStatus = Boolean(
        reportStatus &&
        reportStatus !== IncidentReportStatus.PENDING.toLowerCase() &&
        reportStatus !== IncidentReportStatus.OPEN.toLowerCase()
    );

    return isNonPendingStatus;
};

export const isSiteCreatedIncidentReport = (report: IncidentReportPayload): boolean =>
    Number(report.createdByType) === UserType.SITES;

export const canSiteUserMutateIncidentReport = (report: IncidentReportPayload): boolean =>
    isSiteCreatedIncidentReport(report) && !hasCompanyTakenActionOnIncidentReport(report);

export const isIncidentResponseStatusRevertToPending = (
    previousAction: string | number | undefined | null,
    nextAction: string | number | undefined | null
): boolean => {
    const normalizedPrevious = normalizeStatusKey(previousAction);
    const normalizedNext = normalizeStatusKey(nextAction);
    const wasNonPending = Boolean(
        normalizedPrevious && normalizedPrevious !== IncidentReportStatus.PENDING.toLowerCase()
    );

    return wasNonPending && normalizedNext === IncidentReportStatus.PENDING.toLowerCase();
};
