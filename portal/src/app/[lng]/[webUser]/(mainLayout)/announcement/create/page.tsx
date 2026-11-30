"use client";

import AnnouncementCreateList from "@/components/common/announcement/AnnouncementCreateList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function AnnouncementCreatePage() {
    const params = useParams() as { lng: string; webUser: string };
    const { lng } = params;
    const { t } = useTranslation(lng, ["validations", "translation"]);

    return (
        <ContentLayout title={t("announcement.create_announcement_list")}>
            <AnnouncementCreateList t={t} lng={lng} />
        </ContentLayout>
    );
}
