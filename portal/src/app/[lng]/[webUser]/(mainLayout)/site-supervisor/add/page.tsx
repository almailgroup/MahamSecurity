"use client";

import AddSiteSupervisor from "@/components/common/site-supervisor/AddSiteSupervisor";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function SiteSupervisorAddPage() {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, ["validations", "translation"]);

  return (
    <ContentLayout title={t("site.add_site_supervisor")}>
      <AddSiteSupervisor t={t} />
    </ContentLayout>
  );
}
