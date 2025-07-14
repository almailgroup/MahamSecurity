"use client";
import AttendanceDaysSetting from "@/components/common/settings/AttendanceDaysSetting/AttendanceDaysSetting"
import { ContentLayout } from "@/components/layout/contentLayout"
import { useTranslation } from "@/i18n/client"
import { useParams } from "next/navigation"

type Props = {}

export default function AttendanceDaysSettingPage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations")

  return (
    <ContentLayout title={t("attendance_setting.attendance_setting")}>
      <AttendanceDaysSetting t={t} />
    </ContentLayout>
  )
}
