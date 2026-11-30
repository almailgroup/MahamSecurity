"use client";

import IncidentReportList from "@/components/common/incident-report/IncidentReportList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { IncidentReportType } from "@/actions/incidentReportTypes";
import { UserType } from "@/actions/clientCommon";

export default function SiteManagementIncidentReportsPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");

    return (
        <ContentLayout
            title={
                t("incident_report.site_management_incident_reports") ||
                t("site.site_management")
            }
        >
            <IncidentReportList
                t={t}
                lng={lng}
                reportType={IncidentReportType.SITE}
                creatorUserType={UserType.SITE_MANAGEMENT}
            />
        </ContentLayout>
    );
}
