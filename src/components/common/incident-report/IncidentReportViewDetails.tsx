"use client";

import { Badge } from "@/components/ui/badge";
import type { IncidentReportPayload } from "@/actions/incidentReportTypes";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import IncidentReportAttachments from "./IncidentReportAttachments";
import IncidentReportDetailRow from "./IncidentReportDetailRow";
import IncidentReportResponseSection from "./IncidentReportResponseSection";
import { getIncidentReportStatusInfo } from "./incidentReportStatus";

interface IncidentReportViewDetailsProps {
    report: IncidentReportPayload;
    t: (key: string) => string;
    companyTimezone: string;
    showSiteName?: boolean;
}

const IncidentReportViewDetails = ({
    report,
    t,
    companyTimezone,
    showSiteName = true,
}: IncidentReportViewDetailsProps) => {
    const statusInfo = getIncidentReportStatusInfo(report.status, t);
    const title = report.title || report.subject || "-";
    const employeeName = report.guard?.name || report.guardId?.name || report.user?.name || "-";

    return (
        <div className="space-y-1">
            {showSiteName && (
                <IncidentReportDetailRow label={t("site.site_name")}>
                    {report.site?.name || report.siteId?.name || "-"}
                </IncidentReportDetailRow>
            )}

            <IncidentReportDetailRow label={t("notes.employee_name")}>{employeeName}</IncidentReportDetailRow>

            <IncidentReportDetailRow label={t("incident_report.title")}>{title}</IncidentReportDetailRow>

            <IncidentReportDetailRow label={t("shifting.description")}>
                {report.description || "-"}
            </IncidentReportDetailRow>

            <IncidentReportDetailRow label={t("ticket.created_at")}>
                {report.createdAt
                    ? formatDateInTimezone(report.createdAt, companyTimezone, "DD MMM YYYY, hh:mm A")
                    : "-"}
            </IncidentReportDetailRow>

            <IncidentReportDetailRow label={t("general_module.status")}>
                <Badge variant={statusInfo.variants as any}>{statusInfo.label}</Badge>
            </IncidentReportDetailRow>

            <div className="pt-3">
                <p className="text-sm font-medium text-muted-foreground mb-2">
                    {t("incident_report.documents_attachments")}
                </p>
                <IncidentReportAttachments
                    documents={report?.document || report?.siteResponse?.document || report?.companyResponse?.document || []}
                    t={t}
                />
            </div>

            <IncidentReportResponseSection
                title={t("incident_report.site_response")}
                response={report.siteResponse}
                t={t}
            />

            <IncidentReportResponseSection
                title={t("incident_report.company_response")}
                response={report.companyResponse}
                t={t}
            />
        </div>
    );
};

export default IncidentReportViewDetails;
