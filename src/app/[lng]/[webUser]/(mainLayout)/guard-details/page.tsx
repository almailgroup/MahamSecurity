"use client";
import GuardDetailsList from "@/components/common/company/guard-list";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function GuardDetailsListpage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");

  return (
    <ContentLayout title={t("company_module.guard_details")}>
      <GuardDetailsList t={t} lng={lng} />
    </ContentLayout>
  );
}
