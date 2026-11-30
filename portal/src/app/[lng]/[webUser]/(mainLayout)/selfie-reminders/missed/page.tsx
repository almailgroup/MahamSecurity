"use client";

import MissedSelfieList from "@/components/common/selfieReminder/MissedSelfieList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function MissedSelfieListPage() {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng);

  return (
    <ContentLayout title={t("selfie_reminder.missed_selfie_list_title")}>
      <MissedSelfieList t={t} lng={lng} />
    </ContentLayout>
  );
}
