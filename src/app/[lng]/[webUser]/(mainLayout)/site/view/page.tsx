"use client";

import ViewSite from "@/components/common/sites/ViewSite";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function SiteViewpage({ }: Props) {
  const params = useParams() as { lng: string; webUser: string };
  const { lng, webUser } = params;
  const { t } = useTranslation(lng, "validations");

  return (
    <ContentLayout title={t("site.site_management")}>
      <ViewSite t={t} webUser={webUser} />
    </ContentLayout>
  );
}
