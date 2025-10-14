"use client";

import ShiftList from "@/components/common/shifting/ShiftingList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function SiteListpage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");

  return (
    <ContentLayout title={t("shifting.shift_list")}>
      <ShiftList t={t} lng={lng} />
    </ContentLayout>
  );
}
