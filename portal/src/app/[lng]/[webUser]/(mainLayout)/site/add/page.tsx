"use client";

import AddSite from "@/components/common/sites/AddSite";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function SiteAddpage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");
  return (
    <ContentLayout title={t("site.add_site")}>
      <AddSite t={t} />
    </ContentLayout>
  );
}
