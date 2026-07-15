"use client";

import SelfieReminderSettings from "@/components/common/settings/SelfieReminderSettings/SelfieReminderSettings";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function SelfieReminderSettingPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");

    return (
        <ContentLayout title={t("selfie_reminder_setting.selfie_reminder_settings")}>
            <SelfieReminderSettings t={t} />
        </ContentLayout>
    );
}
