"use client";
import ShiftList from "@/components/common/shifting/ShiftingList"
import { ContentLayout } from "@/components/layout/contentLayout"
import { authStore } from "@/context/AuthProvider";
import { useTranslation } from "@/i18n/client"
import { useParams, useRouter } from "next/navigation"
import { useEffect } from "react";

type Props = {}

export default function SiteListpage({ }: Props) {
  const { lng } = useParams()
  const { t } = useTranslation(lng, "validations")
  const { adminData } = authStore();
  const router = useRouter();

  useEffect(() => {
    if (adminData && adminData.userType !== 3 && adminData.userType !== 4) {
      router.replace("/dashboard");
    }
  }, [adminData, router]);

  return (
    <ContentLayout title={t("shifting.shift_list")}>
      <ShiftList t={t} />
    </ContentLayout>
  )
}
