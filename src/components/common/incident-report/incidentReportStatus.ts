import { UserType } from "@/actions/clientCommon";
import {
    IncidentActionStatus,
    IncidentReportStatus,
    IncidentReportType,
    type IncidentReportPayload,
    type IncidentReportResponse,
} from "@/actions/incidentReportTypes";
import {
    canSiteUserMutateIncidentReport,
    canManageIncidentReportResponse,
    hasCompanyTakenActionOnIncidentReport,
    isIncidentReportClosed,
    isSiteCreatedIncidentReport,
} from "@/actions/incidentReportPermissions";

type StatusVariant = "lightOrange" | "lightWarning" | "lightPrimary" | "lightSecondary" | "lightSuccess" | "lightDanger" | "light";

type IncidentStatusConfig = {
    labelKey: string;
    variants: StatusVariant;
};

const normalizeStatusKey = (value: string | number | undefined | null): string =>
    String(value ?? "").toLowerCase();

const incidentStatusMap: Record<string, IncidentStatusConfig> = {
    [IncidentReportStatus.PENDING.toLowerCase()]: {
        labelKey: "incident_report.status_pending",
        variants: "lightWarning",
    },
    [IncidentReportStatus.OPEN.toLowerCase()]: {
        labelKey: "incident_report.status_open",
        variants: "lightOrange",
    },
    [IncidentReportStatus.UNDER_INVESTIGATION.toLowerCase()]: {
        labelKey: "incident_report.status_under_investigation",
        variants: "lightSecondary",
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
    IncidentActionStatus.UNDER_INVESTIGATION,
    IncidentActionStatus.CLOSE,
] as const;

export const INCIDENT_RESPONSE_SELECTABLE_ACTIONS = [
    IncidentActionStatus.UNDER_INVESTIGATION,
    IncidentActionStatus.CLOSE,
] as const;

export type IncidentActionOption = {
    value: string;
    label: string;
    disabled?: boolean;
};

export const getIncidentActionOptions = (t: (key: string) => string) =>
    INCIDENT_ACTION_OPTIONS.map((value) => ({
        value,
        label: getIncidentReportActionLabel(value, t),
    }));

export const getIncidentActionOptionsForResponse = (
    t: (key: string) => string,
    responseData?: IncidentReportResponse,
    currentAction?: string
): IncidentActionOption[] => {
    const initialAction = resolveIncidentReportResponseStatusValue(responseData);
    const effectiveCurrent = currentAction ?? initialAction;

    const normalizedInitial = normalizeStatusKey(initialAction);
    const normalizedCurrent = normalizeStatusKey(effectiveCurrent);
    const hasChangedFromInitial = normalizedCurrent !== normalizedInitial;

    const isInitiallyPending =
        !normalizedInitial || normalizedInitial === IncidentReportStatus.PENDING.toLowerCase();

    const baseValues: string[] = isInitiallyPending
        ? INCIDENT_RESPONSE_SELECTABLE_ACTIONS.map(String)
        : [
              initialAction,
              ...INCIDENT_ACTION_OPTIONS.map(String).filter(
                  (value) => normalizeStatusKey(value) !== normalizedInitial
              ),
          ];

    const uniqueValues = Array.from(new Set(baseValues));

    if (
        effectiveCurrent &&
        !uniqueValues.some((value) => normalizeStatusKey(value) === normalizedCurrent)
    ) {
        uniqueValues.unshift(effectiveCurrent);
    }

    return uniqueValues.map((value) => ({
        value,
        label: getIncidentReportActionLabel(value, t),
        disabled: hasChangedFromInitial && normalizeStatusKey(value) === normalizedInitial,
    }));
};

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

export const isIncidentReportClosedByCompany = (report: IncidentReportPayload): boolean =>
    isIncidentReportClosed(report);

export const resolveIncidentReportCreatedByType = (reportType: IncidentReportType): number =>
    reportType === IncidentReportType.GUARD ? UserType.GUARD : UserType.SITE_MANAGEMENT;

export const matchesIncidentReportType = (
    report: IncidentReportPayload,
    reportType: IncidentReportType,
    creatorUserType?: number
): boolean => {
    const createdByType = Number(report.createdByType);

    if (creatorUserType != null) {
        return createdByType === Number(creatorUserType);
    }

    if (reportType === IncidentReportType.GUARD) {
        return createdByType === UserType.GUARD;
    }

    return [UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(createdByType);
};

export {
    canManageIncidentReportResponse,
    canSiteUserMutateIncidentReport,
    hasCompanyTakenActionOnIncidentReport,
    isSiteCreatedIncidentReport,
    isSiteResponseClosed,
    isCompanyResponseClosed,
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
        if (userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE) {
            return permissions.includes("incident_report_edit") && !isIncidentReportClosedByCompany(report);
        }

        return false;
    }

    if (userType === UserType.SITE_MANAGEMENT) {
        // Site Management may edit only their own reports — employee / SS lists are view-only.
        return (
            Number(report.createdByType) === UserType.SITE_MANAGEMENT &&
            canSiteUserMutateIncidentReport(report)
        );
    }

    if (userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE) {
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
        if (userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE) {
            return permissions.includes("incident_report_delete") && !isIncidentReportClosedByCompany(report);
        }

        return false;
    }

    if (userType === UserType.SITE_MANAGEMENT) {
        // Site Management may delete only their own reports — employee / SS lists are view-only.
        return (
            Number(report.createdByType) === UserType.SITE_MANAGEMENT &&
            canSiteUserMutateIncidentReport(report)
        );
    }

    if (userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE) {
        return permissions.includes("incident_report_delete") && !isIncidentReportClosedByCompany(report);
    }

    return false;
};

/**
 * Can the current user see the incident report list?
 * - COMPANY / SITE_MANAGEMENT / SITE_SUPERVISOR: always yes
 * - COMPANY_ROLE: only if they have "incident_report_list" permission
 */
export const canViewIncidentReportList = ({
    userType,
    permissions,
}: {
    userType?: number;
    permissions: string[];
}): boolean => {
    if (
        userType === UserType.COMPANY ||
        userType === UserType.SITE_MANAGEMENT ||
        userType === UserType.SITE_SUPERVISOR
    ) {
        return true;
    }
    if (userType === UserType.COMPANY_ROLE) {
        return permissions.includes("incident_report_list");
    }
    return false;
};

/**
 * Can the current user add or edit an incident report response?
 * - COMPANY: always yes
 * - SITE_SUPERVISOR: yes (site response owner)
 * - SITE_MANAGEMENT: only for incidents the company assigned to them (checked per row)
 * - COMPANY_ROLE: only if they have "incident_report_add_edit_responce" permission
 */
export const canAddEditIncidentReportResponse = ({
    userType,
    permissions,
}: {
    userType?: number;
    permissions: string[];
}): boolean => {
    if (userType === UserType.COMPANY || userType === UserType.SITE_SUPERVISOR) {
        return true;
    }
    if (userType === UserType.COMPANY_ROLE) {
        return permissions.includes("incident_report_add_edit_responce");
    }
    return false;
};
