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

const getLatestResponseEntry = (
    raw: IncidentReportPayload["siteResponse"] | IncidentReportPayload["companyResponse"]
): IncidentReportResponse | undefined => {
    if (!raw) return undefined;
    if (!Array.isArray(raw)) return raw as unknown as IncidentReportResponse;
    if (raw.length === 0) return undefined;

    // Match list/status UI: latest by createdAt, not array index
    const sorted = [...raw].sort((a, b) => {
        const aTime = (a as { createdAt?: string | Date }).createdAt
            ? new Date((a as { createdAt?: string | Date }).createdAt as string | Date).getTime()
            : 0;
        const bTime = (b as { createdAt?: string | Date }).createdAt
            ? new Date((b as { createdAt?: string | Date }).createdAt as string | Date).getTime()
            : 0;
        return aTime - bTime;
    });
    return sorted[sorted.length - 1];
};

const isCloseAction = (value: string | number | undefined | null): boolean =>
    normalizeStatusKey(value) === IncidentReportStatus.CLOSE.toLowerCase();

export const isIncidentReportClosed = (report: IncidentReportPayload): boolean => {
    const lastCompanyResponse = getLatestResponseEntry(report.companyResponse);
    return isCloseAction(lastCompanyResponse?.action) || isCloseAction(report.status);
};

// Site response closed check: latest site action / siteStatus is "close"
export const isSiteResponseClosed = (report: IncidentReportPayload): boolean => {
    const lastSiteResponse = getLatestResponseEntry(report.siteResponse);
    return isCloseAction(lastSiteResponse?.action) || isCloseAction(report.siteStatus);
};

// Company response closed check: companyResponse ni last action "close" hoy to company response na kari shake
export const isCompanyResponseClosed = (report: IncidentReportPayload): boolean =>
    isIncidentReportClosed(report);

export const canManageIncidentReportResponse = (report: IncidentReportPayload): boolean =>
    !isIncidentReportClosed(report);

export const hasCompanyTakenActionOnIncidentReport = (report: IncidentReportPayload): boolean => {
    const lastResponse = getLatestResponseEntry(report.companyResponse);

    if (lastResponse) {
        const companyAction = normalizeStatusKey(lastResponse?.action);
        // "Under Investigation" ne skip karo - fakt "Close" thi j block
        const isBlockingStatus = Boolean(
            companyAction &&
                companyAction !== IncidentReportStatus.PENDING.toLowerCase() &&
                companyAction !== IncidentReportStatus.OPEN.toLowerCase() &&
                companyAction !== IncidentReportStatus.UNDER_INVESTIGATION.toLowerCase()
        );
        const hasResponseContent = Boolean(
            lastResponse?.response?.trim() ||
                (Array.isArray(lastResponse?.document) && lastResponse.document.length > 0)
        );

        // Agar status "close" hoy to block, baki "under investigation" allow
        if (companyAction === IncidentReportStatus.CLOSE.toLowerCase()) return true;

        // Agar "under investigation" hoy to allow (return false)
        if (companyAction === IncidentReportStatus.UNDER_INVESTIGATION.toLowerCase()) return false;

        // Baki non-pending status thi block
        if (isBlockingStatus || hasResponseContent) return true;
    }

    // Fallback: report.status check karvo — je company portal thi set thay chhe
    const reportStatus = normalizeStatusKey(report.status);
    
    // "close" status thi block
    if (reportStatus === IncidentReportStatus.CLOSE.toLowerCase()) return true;
    
    // "under investigation" thi allow
    if (reportStatus === IncidentReportStatus.UNDER_INVESTIGATION.toLowerCase()) return false;

    // Baki non-pending, non-open status thi block
    const isNonPendingStatus = Boolean(
        reportStatus &&
        reportStatus !== IncidentReportStatus.PENDING.toLowerCase() &&
        reportStatus !== IncidentReportStatus.OPEN.toLowerCase()
    );

    return isNonPendingStatus;
};

export const isSiteCreatedIncidentReport = (report: IncidentReportPayload): boolean =>
    [UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(Number(report.createdByType));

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
