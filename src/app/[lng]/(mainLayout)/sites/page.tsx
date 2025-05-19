"use client";
import SitesList from "@/components/common/sites/SitesList"
import { ContentLayout } from "@/components/layout/contentLayout"
import { useTranslation } from "@/i18n/client"
import { useParams } from "next/navigation"

type Props = {}

export default function GoogleAuthenticatorPage({ }: Props) {
  const { lng } = useParams()
  const { t } = useTranslation(lng, "validations")
  return (
    <ContentLayout title={t("site.sites")}>
      <SitesList t={t} />
    </ContentLayout>
  )
}