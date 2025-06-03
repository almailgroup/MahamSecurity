
'use client';
import { Metadata } from "next";
import LeavePolicyList from "@/components/common/leave-policy/PaidLeave/index";
import { ContentLayout } from "@/components/layout/contentLayout";
import { authStore } from "@/context/AuthProvider";
import { useRouter } from "next/navigation";
import { useTranslation } from "@/i18n/client"
import { useParams } from "next/navigation"

import { useEffect } from "react";

export default function InstructionPage() {
  const { adminData } = authStore();
  const router = useRouter();
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations")

  if (adminData?.userType !== 3 && adminData?.userType !== 4) {
    router.replace("/dashboard");
  }


  return (
    <ContentLayout title={t("leavePolicy.leave_policy_list")}>
      <LeavePolicyList t={t} />
    </ContentLayout>
  );
}
