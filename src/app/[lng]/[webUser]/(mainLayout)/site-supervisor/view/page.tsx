"use client";

import ViewSiteSupervisor from "@/components/common/site-supervisor/ViewSiteSupervisor";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function SiteSupervisorViewPage() {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, ["validations", "translation"]);

  return (
    <ContentLayout title={t("site.site_supervisor_details")}>
      <ViewSiteSupervisor t={t} />
    </ContentLayout>
  );
}
