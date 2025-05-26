"use client";
import SchedulingList from "@/components/common/scheduling/SchedulingList"
import { ContentLayout } from "@/components/layout/contentLayout"
import { useTranslation } from "@/i18n/client"
import { useParams } from "next/navigation"

type Props = {}

export default function SiteListpage({ }: Props) {
  const { lng } = useParams()
  const { t } = useTranslation(lng, "validations")

  return (
    <ContentLayout title={t("scheduling.scheduling_list")}>
      <SchedulingList t={t} />
    </ContentLayout>
  )
}
