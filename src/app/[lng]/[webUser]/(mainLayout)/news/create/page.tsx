"use client";

import NewsCreateList from "@/components/common/news/NewsCreateList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";

export default function NewsCreatePage() {
    const params = useParams() as { lng: string; webUser: string };
    const { lng, webUser } = params;
    const { t } = useTranslation(lng, ["validations", "translation"]);
    const router = useRouter();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const canAccess =
        [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY].includes(adminData?.userType);

    useEffect(() => {
        if (adminData?.userType && !canAccess) {
            router.replace(`/${lng}/${webUser}/news`);
        }
    }, [adminData?.userType, canAccess, lng, webUser, router]);

    if (!canAccess) {
        return (
            <ContentLayout title={t("news.create_news_list")}>
                <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
                    {t("common.loading") || "Loading..."}
                </div>
            </ContentLayout>
        );
    }

    return (
        <ContentLayout title={t("news.create_news_list")}>
            <NewsCreateList t={t} lng={lng} />
        </ContentLayout>
    );
}
