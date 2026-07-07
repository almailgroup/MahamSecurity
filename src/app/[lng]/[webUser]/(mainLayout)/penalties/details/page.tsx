"use client";

import PenaltyDetails from "@/components/common/penalty/PenaltyDetails";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function PenaltyDetailsPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng);

    return (
        <ContentLayout title={t("penalty.details")}>
            <PenaltyDetails t={t} lng={lng} />
        </ContentLayout>
    );
}
