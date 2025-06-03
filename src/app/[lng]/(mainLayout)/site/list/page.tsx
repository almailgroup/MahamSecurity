"use client";
import SitesList from "@/components/common/sites/SitesList"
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
    <ContentLayout title={t("site.sites")}>
      <SitesList t={t} />
    </ContentLayout>
  )
}
