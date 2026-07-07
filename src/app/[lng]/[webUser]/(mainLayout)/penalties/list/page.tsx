"use client";

import PenaltyList from "@/components/common/penalty/PenaltyList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function PenaltyListPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng);

    return (
        <ContentLayout title={t("penalty.penalties")}>
            <PenaltyList t={t} lng={lng} />
        </ContentLayout>
    );
}
