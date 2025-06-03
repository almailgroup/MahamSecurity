"use client";

import { Metadata } from "next";
import CompanyList from "../../../../components/common/company/company-form";
import { ContentLayout } from "@/components/layout/contentLayout";
import { authStore } from "@/context/AuthProvider";

import { useTranslation } from "@/i18n/client"
import { useParams, useRouter } from "next/navigation"

export default function DashboardPage() {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations")

  return (
    <ContentLayout title={t("company_module.company_list")}>
      <CompanyList t={t} />
    </ContentLayout>
  )
}
