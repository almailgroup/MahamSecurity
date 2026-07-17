"use client";

import AdminSetting from "@/components/common/settings/AdminSetting";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function AdminSettingPage() {
  const params = useParams() as { lng: string };
  const { t } = useTranslation(params.lng, "validations");

  return (
    <ContentLayout title={t("common_setting.common_setting")}>
      <AdminSetting t={t} />
    </ContentLayout>
  );
}
