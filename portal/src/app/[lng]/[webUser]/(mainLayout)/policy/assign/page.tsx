"use client";

import PolicyAssignList from "@/components/common/policy/PolicyAssignList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function PolicyAssignPage() {
    const params = useParams() as { lng: string; webUser: string };
    const { lng } = params;
    const { t } = useTranslation(lng, ["validations", "translation"]);

    return (
        <ContentLayout title={t("policy.assign_policy_list")}>
            <PolicyAssignList t={t} lng={lng} />
        </ContentLayout>
    );
}
