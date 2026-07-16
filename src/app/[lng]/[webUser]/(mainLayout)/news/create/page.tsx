"use client";

import NewsCreateList from "@/components/common/news/NewsCreateList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function NewsCreatePage() {
    const params = useParams() as { lng: string; webUser: string };
    const { lng } = params;
    const { t } = useTranslation(lng, ["validations", "translation"]);

    return (
        <ContentLayout title={t("news.create_news_list")}>
            <NewsCreateList t={t} lng={lng} />
        </ContentLayout>
    );
}
