"use client";

import NewsCreateList from "@/components/common/news/NewsCreateList";
import NewsAssignList from "@/components/common/news/NewsAssignList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";
import permissionProvider from "@/context/PermissionProvider";

export default function NewsPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, ["validations", "translation"]);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();

    // Admin always sees management table
    // SubAdmin sees it only if they have admin_news_create_list permission
    // Company always sees management table
    // Supervisor sees it only if they have news_create_list permission
    const showTableList =
        [UserType.ADMIN].includes(adminData?.userType) ||
        ([UserType.SUB_ADMIN].includes(adminData?.userType) && permissions.includes("admin_news_create_list")) ||
        [UserType.COMPANY].includes(adminData?.userType) ||
        ([UserType.COMPANY_ROLE].includes(adminData?.userType) && permissions.includes("news_create_list"));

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
