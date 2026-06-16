"use client";

import IncidentReportList from "@/components/common/incident-report/IncidentReportList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function IncidentReportsPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");

    return (
        <ContentLayout title={t("incident_report.incident_reports")}>
            <IncidentReportList t={t} lng={lng} />
        </ContentLayout>
    );
}
