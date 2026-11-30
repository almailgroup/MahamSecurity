"use client";

import EditSite from "@/components/common/sites/EditSite";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function SiteEditPage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");
  return (
    <ContentLayout title={t("site.edit_site")}>
      <EditSite t={t} />
    </ContentLayout>
  );
}
