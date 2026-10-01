"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useTranslation } from "@/i18n/client";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import IncidentReportList from "@/components/common/incident-report/IncidentReportList";
import { ContentLayout } from "@/components/layout/contentLayout";
import Loading from "@/components/common/loader";
import { IncidentReportType } from "@/actions/incidentReportTypes";

export default function IncidentReportsPage() {
    const router = useRouter();
    const params = useParams() as { lng: string; webUser: string };
    const { lng, webUser } = params;
    const { t } = useTranslation(lng, "validations");
    const useStore = useAuthStore();
    const { adminData } = useStore();

    useEffect(() => {
        if (adminData == null) return;
        if (adminData.userType !== UserType.SITE_SUPERVISOR) {
            router.replace(`/${lng}/${webUser}/incident-reports/site`);
        }
    }, [adminData, router, lng, webUser]);

    if (adminData == null) {
        return (
            <ContentLayout title={t("incident_report.incident_reports")}>
                <Loading />
            </ContentLayout>
        );
    }

    if (adminData.userType !== UserType.SITE_SUPERVISOR) {
        return null;
    }

    return (
        <ContentLayout title={t("incident_report.site_incident_reports")}>
            <IncidentReportList t={t} lng={lng} reportType={IncidentReportType.SITE} />
        </ContentLayout>
    );
}
