"use client";

import type { IncidentReportResponse } from "@/actions/incidentReportTypes";
import IncidentReportAttachments from "./IncidentReportAttachments";
import IncidentReportDetailRow from "./IncidentReportDetailRow";
import { getIncidentReportActionLabel } from "./incidentReportStatus";

interface IncidentReportResponseSectionProps {
    title: string;
    response?: IncidentReportResponse;
    t: (key: string) => string;
}

const resolveResponseActionLabel = (
    action: string | number | undefined | null,
    t: (key: string) => string
) => {
    if (action === undefined || action === null || action === "") {
        return "-";
    }

    return getIncidentReportActionLabel(action, t);
};

const IncidentReportResponseSection = ({
    title,
    response,
    t,
}: IncidentReportResponseSectionProps) => {
    const actionLabel = resolveResponseActionLabel(response?.action, t);
    const responseText = response?.response?.trim() || "-";

    return (
        <div className="pt-4 mt-2 border-t border-border/50">
            <p className="text-sm font-semibold text-foreground mb-1">{title}</p>

            <IncidentReportDetailRow label={t("incident_report.action")}>{actionLabel}</IncidentReportDetailRow>

            <IncidentReportDetailRow label={t("incident_report.response")}>{responseText}</IncidentReportDetailRow>

            <div className="pt-3">
                <p className="text-sm font-medium text-muted-foreground mb-2">
                    {t("incident_report.documents_attachments")}
                </p>
                <IncidentReportAttachments documents={response?.document} t={t} />
            </div>
        </div>
    );
};

export default IncidentReportResponseSection;
