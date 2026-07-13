"use client";

import NewsCreateList from "@/components/common/news/NewsCreateList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";

export default function NewsPage() {
    const params = useParams() as { lng: string; webUser: string };
    const { lng, webUser } = params;
    const { t } = useTranslation(lng, ["validations", "translation"]);
    const router = useRouter();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const userType = adminData?.userType;
    const isSiteUser = [UserType.SITES].includes(userType);

    useEffect(() => {
        if (isSiteUser) {
            router.replace(`/${lng}/${webUser}/news/assign`);
        }
    }, [isSiteUser, lng, webUser, router]);

    if (isSiteUser) {
        return (
            <ContentLayout title={t("news.news_list")}>
                <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
                    {t("common.loading") || "Loading..."}
                </div>
            </ContentLayout>
        );
    }

    return (
        <ContentLayout title={t("news.news_list")}>
            <NewsCreateList t={t} lng={lng} />
        </ContentLayout>
    );
}
