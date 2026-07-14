"use client";

import NewsCreateList from "@/components/common/news/NewsCreateList";
import NewsAssignList from "@/components/common/news/NewsAssignList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";

export default function NewsPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, ["validations", "translation"]);
    const useStore = useAuthStore();
    const { adminData } = useStore();

    const showTableList = [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY].includes(
        adminData?.userType
    );

    return (
        <ContentLayout title={t("news.news_list")}>
            {showTableList ? (
                <NewsCreateList t={t} lng={lng} />
            ) : (
                <NewsAssignList t={t} lng={lng} />
            )}
        </ContentLayout>
    );
}
