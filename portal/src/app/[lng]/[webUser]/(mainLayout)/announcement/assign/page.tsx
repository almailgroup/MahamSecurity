"use client";

import AnnouncementAssignList from "@/components/common/announcement/AnnouncementAssignList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function AnnouncementAssignPage() {
    const params = useParams() as { lng: string; webUser: string };
    const { lng } = params;
    const { t } = useTranslation(lng, ["validations", "translation"]);

    return (
        <ContentLayout title={t("announcement.assign_announcement_list")}>
            <AnnouncementAssignList t={t} lng={lng} />
        </ContentLayout>
    );
}
