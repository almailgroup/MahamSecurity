"use client";
import GuardTypeList from "@/components/common/guard-type/GuardTypeList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams, useRouter } from "next/navigation";

export default function GuardTypePage() {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");

  return (
    <ContentLayout title={t("guard_type_module.guard_type_list")}>
      <GuardTypeList t={t} lng={lng} />
    </ContentLayout>
  );
}
