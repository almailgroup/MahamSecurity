"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";
import IncidentReportList from "@/components/common/incident-report/IncidentReportList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { IncidentReportType } from "@/actions/incidentReportTypes";

/** Site portal: own site reports. Company legacy URL → site-management. */
export default function SiteIncidentReportsPage() {
    const params = useParams() as { lng: string; webUser: string };
    const router = useRouter();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");
    const userType = Number(adminData?.userType);

    useEffect(() => {
        if (userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE) {
            router.replace(
                `/${params.lng}/${params.webUser}/incident-reports/site-management`
            );
        }
    }, [userType, params.lng, params.webUser, router]);

    if (userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE) {
        return null;
    }

    return (
        <ContentLayout title={t("incident_report.incident_reports")}>
            <IncidentReportList
                t={t}
                lng={lng}
                reportType={IncidentReportType.SITE}
                creatorUserType={UserType.SITE_MANAGEMENT}
            />
        </ContentLayout>
    );
}
