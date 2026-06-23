"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";
import Loading from "@/components/common/loader";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";

export default function NotesIndexPage() {
    const params = useParams() as { lng: string; webUser: string };
    const { lng, webUser } = params;
    const { t } = useTranslation(lng);
    const router = useRouter();
    const useStore = useAuthStore();
    const { adminData } = useStore();

    useEffect(() => {
        if (!adminData) return;
        // Redirect to first available notes sub-page based on userType
        router.replace(`/${lng}/${webUser}/guard-notes/guard`);
    }, [adminData, router, lng, webUser]);

    return (
        <ContentLayout title={t("notes.notes_list")}>
            <Loading />
        </ContentLayout>
    );
}
