"use client";

import AddLeavePolicy from "@/components/common/company-leave-policy/AddLeavePolicy";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function Leave1AddPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");

    return (
        <ContentLayout title={t("leavePolicy1.add_leave_policy")}>
            <AddLeavePolicy t={t} />
        </ContentLayout>
    );
}
