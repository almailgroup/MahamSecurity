"use client";

import IncidentTypeList from "@/components/common/incident-report/IncidentTypeList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function IncidentTypePage() {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng);

  return (
    <ContentLayout title={t("incident_type.type_list")}>
      <IncidentTypeList t={t} lng={lng} />
    </ContentLayout>
  );
}
