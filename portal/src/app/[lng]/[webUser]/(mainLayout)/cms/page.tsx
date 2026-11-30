"use client";
import PrivacyPolicyContainer from "@/components/common/cms/PrivacyPolicy/index";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function InstructionPage() {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");

  return (
    <ContentLayout title={t("cms.cms_list")}>
      <PrivacyPolicyContainer t={t} lng={lng} />
    </ContentLayout>
  );
}
