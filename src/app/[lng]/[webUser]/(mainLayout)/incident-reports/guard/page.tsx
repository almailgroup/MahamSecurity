"use client";

import IncidentReportList from "@/components/common/incident-report/IncidentReportList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { IncidentReportType } from "@/actions/incidentReportTypes";

export default function GuardIncidentReportsPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");

    return (
        <ContentLayout title={t("incident_report.guard_incident_reports")}>
            <IncidentReportList t={t} lng={lng} reportType={IncidentReportType.GUARD} />
        </ContentLayout>
    );
}
