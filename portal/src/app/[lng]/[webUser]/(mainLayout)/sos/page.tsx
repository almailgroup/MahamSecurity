"use client";
import SosList from "@/components/common/sos/sosList";
import { ContentLayout } from "@/components/layout/contentLayout";

import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function SosPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");

    return (
        <ContentLayout title={"SOS History"}>
            <SosList t={t} />
        </ContentLayout>
    );
}
