"use client";

import SiteSupervisorList from "@/components/common/site-supervisor/SiteSupervisorList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function SiteSupervisorListPage() {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");

  return (
    <ContentLayout title={t("site.site_supervisor")}>
      <SiteSupervisorList t={t} lng={lng} />
    </ContentLayout>
  );
}
