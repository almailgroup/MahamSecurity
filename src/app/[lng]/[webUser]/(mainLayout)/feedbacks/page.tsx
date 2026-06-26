"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import Loading from "@/components/common/loader";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";

export default function FeedbacksIndexPage() {
    const params = useParams() as { lng: string; webUser: string };
    const { lng, webUser } = params;
    const { t } = useTranslation(lng);
    const router = useRouter();
    const useStore = useAuthStore();
    const { adminData } = useStore();

    useEffect(() => {
        if (!adminData) return;
        // Redirect to first available feedbacks sub-page based on userType
        router.replace(`/${lng}/${webUser}/feedbacks/guard`);
    }, [adminData, router, lng, webUser]);

    return (
        <ContentLayout title={t("feedback.feedbacks_list")}>
            <Loading />
        </ContentLayout>
    );
}
