"use client";

import GuardAvailabilityList from "@/components/common/guard-availability/GuardAvailabilityList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function EmployeeAvailabilityPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");

    return (
        <ContentLayout title={t("dashboard.guard_availability_list")}>
            <GuardAvailabilityList t={t} lng={lng} />
        </ContentLayout>
    );
}
