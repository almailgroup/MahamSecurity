import { UserType } from "@/actions/clientCommon";
import {
    IncidentReportStatus,
    type IncidentReportPayload,
} from "@/actions/incidentReportTypes";

export const INCIDENT_REPORT_MUTATION_BLOCKED_CODE = "INCIDENT_REPORT_MUTATION_BLOCKED";

const normalizeStatusKey = (value: string | number | undefined | null): string =>
    String(value ?? "").toLowerCase();

export const hasCompanyTakenActionOnIncidentReport = (report: IncidentReportPayload): boolean => {
    const companyAction = normalizeStatusKey(report.companyResponse?.action);

    return Boolean(companyAction && companyAction !== IncidentReportStatus.PENDING.toLowerCase());
};

export const isSiteCreatedIncidentReport = (report: IncidentReportPayload): boolean =>
    Number(report.createdByType) === UserType.SITES;

export const canSiteUserMutateIncidentReport = (report: IncidentReportPayload): boolean =>
    isSiteCreatedIncidentReport(report) && !hasCompanyTakenActionOnIncidentReport(report);
