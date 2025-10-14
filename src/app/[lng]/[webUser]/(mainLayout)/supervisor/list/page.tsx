"use client";

import SupervisorList from "@/components/common/supervisor/SuperVisorList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function SupervisorListpage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");

  return (
    <ContentLayout title={t("role.supervisor_list")}>
      <SupervisorList t={t} lng={lng} />
    </ContentLayout>
  );
}
