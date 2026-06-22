"use client";
import NotificationList from "@/components/common/notification/notificationList";
import { ContentLayout } from "@/components/layout/contentLayout";

import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function InstructionPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, ["validations", "translation"]);

    return (
        <ContentLayout title={"Notification List"}>
            <NotificationList t={t} />
        </ContentLayout>
    );
}
