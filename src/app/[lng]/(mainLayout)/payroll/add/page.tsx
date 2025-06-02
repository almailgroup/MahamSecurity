"use client";
import AddPayRoll from "@/components/common/payroll/AddPayRoll"
import { ContentLayout } from "@/components/layout/contentLayout"
import { useTranslation } from "@/i18n/client"
import { useParams } from "next/navigation"

type Props = {}

export default function PayrollAddpage({ }: Props) {
  const { lng } = useParams()
  const { t } = useTranslation(lng, "validations")


  return (
    <ContentLayout title={t("payroll.add_payroll")}>
      <AddPayRoll t={t} />
    </ContentLayout>
  )
}