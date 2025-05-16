"use client"
import Setting from "@/components/common/settings/Setting"
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { Metadata } from "next";
import { useParams } from "next/navigation";

type Props = {}

export default function SettingsPage({ }: Props) {
  const { lng } = useParams()
  const { t } = useTranslation(lng, "validations")
  return (
    <ContentLayout title={t("general_module.settings")}>
      <Setting t={t} />
    </ContentLayout>
  )
}