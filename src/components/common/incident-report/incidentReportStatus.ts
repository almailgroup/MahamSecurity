import { IncidentReportStatus } from "@/actions/incidentReportTypes";

type StatusVariant = "lightWarning" | "lightPrimary" | "lightSuccess" | "lightDanger" | "light";

export const getIncidentReportStatusInfo = (
    status: IncidentReportStatus | string | number | undefined,
    t: (key: string) => string
): { label: string; variant: StatusVariant } => {
    const statusKey = String(status ?? "").toLowerCase();

    const statusMap: Record<string, { label: string; variant: StatusVariant }> = {
        [IncidentReportStatus.OPEN]: { label: t("incident_report.status_open"), variant: "lightWarning" },
        [IncidentReportStatus.IN_PROGRESS]: { label: t("incident_report.status_in_progress"), variant: "lightPrimary" },
        [IncidentReportStatus.RESOLVED]: { label: t("incident_report.status_resolved"), variant: "lightSuccess" },
        [IncidentReportStatus.REJECTED]: { label: t("incident_report.status_rejected"), variant: "lightDanger" },
    };

    return statusMap[statusKey] || { label: t("incident_report.status_unknown"), variant: "light" };
};

export const getIncidentReportActionLabel = (
    action: string | number | undefined | null,
    t: (key: string) => string
): string => {
    if (action === undefined || action === null || action === "") {
        return t("incident_report.status_pending");
    }

    const actionKey = String(action).toLowerCase();
    const actionMap: Record<string, string> = {
        [IncidentReportStatus.OPEN]: t("incident_report.status_open"),
        [IncidentReportStatus.IN_PROGRESS]: t("incident_report.status_in_progress"),
        [IncidentReportStatus.RESOLVED]: t("incident_report.status_resolved"),
        [IncidentReportStatus.REJECTED]: t("incident_report.status_rejected"),
    };

    return actionMap[actionKey] || String(action);
};
