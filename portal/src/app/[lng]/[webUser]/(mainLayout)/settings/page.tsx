"use client"
import Setting from "@/components/common/settings/Setting"
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { Metadata } from "next";
import { useParams } from "next/navigation";

type Props = {}

export default function SettingsPage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations")
  return (
    <ContentLayout title={t("general_module.settings")}>
      <Setting t={t} lng={lng} />
    </ContentLayout>
  )
}