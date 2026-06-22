"use client";

import ViewLeavePolicy from "@/components/common/company-leave-policy/ViewLeavePolicy";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function Leave1ViewPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");

    return (
        <ContentLayout title={t("leavePolicy1.leave_policy_details")}>
            <ViewLeavePolicy t={t} lng={lng} />
        </ContentLayout>
    );
}
