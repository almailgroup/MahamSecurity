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

const DetailField = ({
    label,
    children,
}: {
    label: string;
    children: ReactNode;
}) => (
    <div>
        <p className="text-sm font-medium mb-1">{label}</p>
        <div className="text-sm whitespace-pre-wrap break-words">{children}</div>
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
        <div className="space-y-4">
            <div className="space-y-4 bg-white dark:bg-background rounded-xl p-4 shadow-sm border border-border">
                {showSiteName && (
                    <DetailField label={t("site.site_name")}>{report.site?.name || "-"}</DetailField>
                )}

                <DetailField label={t("guard_module.guard_name")}>{guardName}</DetailField>

                <DetailField label={t("incident_report.title")}>{title}</DetailField>

                <DetailField label={t("shifting.description")}>{report.description || "-"}</DetailField>

                <DetailField label={t("ticket.created_at")}>
                    {report.createdAt
                        ? formatDateInTimezone(report.createdAt, companyTimezone, "DD MMM YYYY, hh:mm A")
                        : "-"}
                </DetailField>

                <div>
                    <p className="text-sm font-medium mb-1">{t("general_module.status")}</p>
                    <Badge variant={statusInfo.variants as any}>{statusInfo.label}</Badge>
                </div>

                <div>
                    <p className="text-sm font-medium mb-2">{t("incident_report.documents_attachments")}</p>
                    <IncidentReportAttachments documents={report.siteResponse?.document || report.companyResponse?.document || []} t={t} />
                </div>
            </div>

            {/* <IncidentReportResponseView
                title={t("incident_report.site_response")}
                responseData={report.siteResponse}
                t={t}
            />

            <IncidentReportResponseView
                title={t("incident_report.company_response")}
                responseData={report.companyResponse}
                t={t}
            /> */}
        </div>
    );
};

export default IncidentReportViewDetails;
