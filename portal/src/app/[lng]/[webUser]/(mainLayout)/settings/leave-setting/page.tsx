"use client";
import LeaveSetting from "@/components/common/settings/LeaveSetting/LeaveSetting"
import { ContentLayout } from "@/components/layout/contentLayout"
import { useTranslation } from "@/i18n/client"
import { useParams } from "next/navigation"

type Props = {}

export default function HolidaySettingpage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations")

  return (
    <ContentLayout title={t("general_module.leave_setting")}>
      <LeaveSetting t={t} />
    </ContentLayout>
  )
}
