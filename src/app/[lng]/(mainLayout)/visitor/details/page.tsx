"use client";
import { ContentLayout } from "@/components/layout/contentLayout"
import { useTranslation } from "@/i18n/client"
import VisitorModel from "@/modals/visitorModel";
import { useParams } from "next/navigation"
type Props = {}


export default function VisitorViewPage({ }: Props) {
  const { lng } = useParams()
  const { t } = useTranslation(lng, "validations")
  return (
    <ContentLayout title={t("visitor.visitor_details")}>
      <VisitorModel t={t} close={() => {}} />
    </ContentLayout>
  )
}