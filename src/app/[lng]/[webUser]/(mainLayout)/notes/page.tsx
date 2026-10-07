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
        const firstNotesPage =
            adminData.userType === UserType.SITE_MANAGEMENT
                ? "notes/site"
                : adminData.userType === UserType.COMPANY ||
                    adminData.userType === UserType.COMPANY_ROLE
                  ? "notes/company"
                  : "notes/guard";
        router.replace(`/${lng}/${webUser}/${firstNotesPage}`);
    }, [adminData, router, lng, webUser]);

    return (
        <ContentLayout title={t("notes.notes_list")}>
            <Loading />
        </ContentLayout>
    );
}
