"use client";

import IncidentReportList from "@/components/common/incident-report/IncidentReportList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { IncidentReportType } from "@/actions/incidentReportTypes";
import { UserType } from "@/actions/clientCommon";

export default function SiteSupervisorIncidentReportsPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");

    return (
        <ContentLayout
            title={
                t("incident_report.site_supervisor_incident_reports") ||
                t("site.site_supervisor")
            }
        >
            <IncidentReportList
                t={t}
                lng={lng}
                reportType={IncidentReportType.SITE}
                creatorUserType={UserType.SITE_SUPERVISOR}
            />
        </ContentLayout>
    );
}
