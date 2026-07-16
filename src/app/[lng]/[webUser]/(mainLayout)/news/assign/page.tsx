"use client";

import NewsAssignList from "@/components/common/news/NewsAssignList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function NewsAssignPage() {
    const params = useParams() as { lng: string; webUser: string };
    const { lng } = params;
    const { t } = useTranslation(lng, ["validations", "translation"]);

    return (
        <ContentLayout title={t("news.assign_news_list")}>
            <NewsAssignList t={t} lng={lng} />
        </ContentLayout>
    );
}
