"use client";

import SitesList from "@/components/common/sites/SitesList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function SiteListpage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");

  return (
    <ContentLayout title={t("site.site_management")}>
      <SitesList t={t} lng={lng} />
    </ContentLayout>
  );
}
