"use client";
import ManualEntryList from "@/components/common/manual-entry/ManualEntryList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function ManualEntryPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, ["validations", "translation"]);

    return (
        <ContentLayout title={t("attendance.manual_entry_list")}>
            <ManualEntryList t={t} lng={lng} />
        </ContentLayout>
    );
}
