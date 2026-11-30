"use client";

import DeliveryTypeList from "@/components/common/delivery/DeliveryTypeList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function DeliveryTypesPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "translation");

    return (
        <ContentLayout title={t("delivery.types")}>
            <DeliveryTypeList t={t} lng={lng} />
        </ContentLayout>
    );
}
