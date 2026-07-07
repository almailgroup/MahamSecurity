"use client";

import NewsList from "@/components/common/news/NewsList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function NewsPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, ["validations", "translation"]);

    return (
        <ContentLayout title={t("news.news_list")}>
            <NewsList t={t} lng={lng} />
        </ContentLayout>
    );
}
