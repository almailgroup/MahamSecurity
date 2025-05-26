
'use client';
import { Metadata } from "next";
import InstructionList from "@/components/common/instruction/InstructionList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { authStore } from "@/context/AuthProvider";
import { useRouter } from "next/navigation";
import { useTranslation } from "@/i18n/client"
import { useParams } from "next/navigation"

import { useEffect } from "react";

export default function InstructionPage() {
  const { adminData } = authStore();
  const router = useRouter();
    const { lng } = useParams()
  const { t } = useTranslation(lng, "validations")

 if (adminData?.userType !== 3 && adminData?.userType !== 4) {
        router.replace("/dashboard");
    }


  return (
    <ContentLayout title={t("instruction.instruction_list")}>
      <InstructionList t={t}/>
    </ContentLayout>
  );
}
