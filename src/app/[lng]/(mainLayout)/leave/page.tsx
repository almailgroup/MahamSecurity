"use client";
import LeaveList from "@/components/common/leave/LeaveList"
import { ContentLayout } from "@/components/layout/contentLayout"
import { useTranslation } from "@/i18n/client"
import { useParams } from "next/navigation"

type Props = {}

export default function LeaveListpage({ }: Props) {
  const { lng } = useParams()
  const { t } = useTranslation(lng, "validations")

  return (
    <ContentLayout title={t("leave.leave_list")}>
      <LeaveList t={t} />
    </ContentLayout>
  )
}
