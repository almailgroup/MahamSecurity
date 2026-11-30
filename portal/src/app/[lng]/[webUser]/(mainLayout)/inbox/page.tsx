"use client";

import InboxPage from "@/components/common/inbox/InboxPage";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function InboxRoutePage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng);

    return (
        <ContentLayout title={t("inbox.title") || "Chat"}>
            <InboxPage t={t} />
        </ContentLayout>
    );
}
