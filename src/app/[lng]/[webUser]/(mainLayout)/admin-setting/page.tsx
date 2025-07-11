"use client";
import AdminSetting from "@/components/common/admin-setting/AdminSetting"
import { ContentLayout } from "@/components/layout/contentLayout"
import { useTranslation } from "@/i18n/client"
import { useParams } from "next/navigation"

type Props = {}

export default function AdminSettingpage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations")

  return (
    <ContentLayout title={t("admin_setting.admin_setting")}>
      <AdminSetting t={t} />
    </ContentLayout>
  )
}
