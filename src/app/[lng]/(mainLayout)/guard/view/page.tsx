"use client";
import ViewGuard from "@/components/common/guard/ViewGuard"
import { ContentLayout } from "@/components/layout/contentLayout"
import { useTranslation } from "@/i18n/client"
import { useParams } from "next/navigation"
import { authStore } from "@/context/AuthProvider";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

type Props = {}

export default function GuardAddpage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations")

  const { adminData } = authStore();
  const router = useRouter();

  if (adminData?.userType !== 3 && adminData?.userType !== 4) {
    router.replace("/dashboard");
  }
  return (
    <ContentLayout title={t("guard_module.view_guard")}>
      <ViewGuard t={t} />
    </ContentLayout>
  )
}