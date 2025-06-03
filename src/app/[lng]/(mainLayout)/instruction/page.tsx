
'use client';
import { Metadata } from "next";
import InstructionList from "@/components/common/instruction/InstructionList";
import { ContentLayout } from "@/components/layout/contentLayout";

import { useTranslation } from "@/i18n/client"
import { useParams } from "next/navigation"

export default function InstructionPage() {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations")

  // if (adminData?.userType !== 3 && adminData?.userType !== 4) {
  //   router.replace("/dashboard");
  // }


  return (
    <ContentLayout title={t("instruction.instruction_list")}>
      <InstructionList t={t} />
    </ContentLayout>
  );
}
