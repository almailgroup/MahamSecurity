"use client";

import PolicyCreateList from "@/components/common/policy/PolicyCreateList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function PolicyCreatePage() {
    const params = useParams() as { lng: string; webUser: string };
    const { lng } = params;
    const { t } = useTranslation(lng, ["validations", "translation"]);

    return (
        <ContentLayout title={t("policy.create_policy_list") || "Create Policy List"}>
            <PolicyCreateList t={t} lng={lng} />
        </ContentLayout>
    );
}
