"use client";

import GraceConfigContainer from "@/components/common/settings/GraceConfiguration/GraceConfigContainer";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function GraceConfigurationPage() {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "translation");

  return (
    <ContentLayout title={t("general_module.grace_configuration") || "Attendance Grace Settings"}>
      <GraceConfigContainer t={t} />
    </ContentLayout>
  );
}
