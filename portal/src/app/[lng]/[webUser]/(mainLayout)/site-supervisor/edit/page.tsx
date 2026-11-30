"use client";

import AddSiteSupervisor from "@/components/common/site-supervisor/AddSiteSupervisor";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams, useSearchParams } from "next/navigation";
import Error404Container from "@/components/Other/Error/Error404";

export default function SiteSupervisorEditPage() {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const searchParams = useSearchParams() as { get: (key: string) => string | null };
  const siteSupervisorId = searchParams.get("id");
  const { t } = useTranslation(lng, ["validations", "translation"]);

  return (
    <ContentLayout title={t("site.edit_site_supervisor")}>
      {siteSupervisorId ? <AddSiteSupervisor t={t} siteSupervisorId={siteSupervisorId} /> : <Error404Container />}
    </ContentLayout>
  );
}
