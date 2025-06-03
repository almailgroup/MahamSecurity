"use client";
import ShiftList from "@/components/common/shifting/ShiftingList"
import { ContentLayout } from "@/components/layout/contentLayout"
import { authStore } from "@/context/AuthProvider";
import { useTranslation } from "@/i18n/client"
import { useParams, useRouter } from "next/navigation"
import { useEffect } from "react";

type Props = {}

export default function SiteListpage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations")

  return (
    <ContentLayout title={t("shifting.shift_list")}>
      <ShiftList t={t} />
    </ContentLayout>
  )
}
