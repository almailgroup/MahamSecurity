"use client";

import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import type { IncidentReportPayload } from "@/actions/incidentReportTypes";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import IncidentReportAttachments from "./IncidentReportAttachments";
import { getIncidentReportStatusInfo } from "./incidentReportStatus";

interface IncidentReportViewDetailsProps {
    report: IncidentReportPayload;
    t: (key: string) => string;
    companyTimezone: string;
    showSiteName?: boolean;
}

const DetailRow = ({
    label,
    children,
}: {
    label: string;
    children: ReactNode;
}) => (
    <div className="flex flex-col gap-1 py-3 border-b border-border/50 last:border-0 sm:flex-row sm:gap-4">
        <p className="text-sm font-medium text-muted-foreground sm:w-[38%] sm:shrink-0">{label}</p>
        <div className="text-sm text-foreground whitespace-pre-wrap break-words sm:flex-1">{children}</div>
    </div>
);

const IncidentReportViewDetails = ({
    report,
    t,
    companyTimezone,
    showSiteName = true,
}: IncidentReportViewDetailsProps) => {
    const statusInfo = getIncidentReportStatusInfo(report.status, t);
    const title = report.title || report.subject || "-";
    const guardName = report.guard?.name || report.user?.name || "-";

    return (
        <div className="space-y-1">
            {showSiteName && (
                <DetailRow label={t("site.site_name")}>{report.site?.name || "-"}</DetailRow>
            )}

            <DetailRow label={t("guard_module.guard_name")}>{guardName}</DetailRow>

            <DetailRow label={t("incident_report.title")}>{title}</DetailRow>

            <DetailRow label={t("shifting.description")}>{report.description || "-"}</DetailRow>

            <DetailRow label={t("ticket.created_at")}>
                {report.createdAt
                    ? formatDateInTimezone(report.createdAt, companyTimezone, "DD MMM YYYY, hh:mm A")
                    : "-"}
            </DetailRow>

            <DetailRow label={t("general_module.status")}>
                <Badge variant={statusInfo.variants as any}>{statusInfo.label}</Badge>
            </DetailRow>

            <div className="pt-3">
                <p className="text-sm font-medium text-muted-foreground mb-2">
                    {t("incident_report.documents_attachments")}
                </p>
                <IncidentReportAttachments
                    documents={report.siteResponse?.document || report.companyResponse?.document || []}
                    t={t}
                />
            </div>
        </div>
    );
};

export default IncidentReportViewDetails;
