"use client";

import CompanyList from "@/components/common/company/company-form";
import { ContentLayout } from "@/components/layout/contentLayout";

import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function DashboardPage() {
  const params = useParams() as { lng: string; webUser: string };
  const { lng, webUser } = params;
  const { t } = useTranslation(lng, "validations");

  return (
    <ContentLayout title={t("company_module.company_list")}>
      <CompanyList t={t} webUser={webUser} lng={lng} />
    </ContentLayout>
  );
}
