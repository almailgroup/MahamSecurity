"use client";

import SiteDetailsList from "@/components/common/company/site-list";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function SiteDetailsListpage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");

  return (
    <ContentLayout title={t("company_module.site_details")}>
      <SiteDetailsList t={t} lng={lng} />
    </ContentLayout>
  );
}
