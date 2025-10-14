"use client";
import InstructionList from "@/components/common/instruction/InstructionList";
import { ContentLayout } from "@/components/layout/contentLayout";

import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function InstructionPage() {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");

  return (
    <ContentLayout title={t("instruction.instruction_list")}>
      <InstructionList t={t} lng={lng} />
    </ContentLayout>
  );
}
