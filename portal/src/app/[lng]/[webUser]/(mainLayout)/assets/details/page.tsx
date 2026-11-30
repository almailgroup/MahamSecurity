"use client";

import AssetsDetails from "@/components/common/assets/AssetsDetails";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function AssetsDetailsPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng);

    return (
        <ContentLayout title={t("asset.details")}>
            <AssetsDetails t={t} lng={lng} />
        </ContentLayout>
    );
}
