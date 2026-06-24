"use client";

import LeaveList from "@/components/common/company-leave-policy/LeaveList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function Leave1ListPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");

    return (
        <ContentLayout title={t("leavePolicy1.leave_policy")}>
            <LeaveList t={t} lng={lng} />
        </ContentLayout>
    );
}
