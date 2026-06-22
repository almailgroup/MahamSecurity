"use client";

import ManualEntryDetails from "@/components/common/manual-entry/ManualEntryDetails";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function ManualEntryDetailsPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, ["validations", "translation"]);

    return (
        <ContentLayout title={t("attendance.manual_entry_details")}>
            <ManualEntryDetails t={t} lng={lng} />
        </ContentLayout>
    );
}
