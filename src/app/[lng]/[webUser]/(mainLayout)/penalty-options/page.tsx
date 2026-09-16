"use client";

import PenaltyOptionList from "@/components/common/penalty/PenaltyOptionList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function PenaltyOptionPage() {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng);

  return (
    <ContentLayout title={t("penalty_option.option_list")}>
      <PenaltyOptionList t={t} lng={lng} />
    </ContentLayout>
  );
}
