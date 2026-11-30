"use client";
import ViewGuard from "@/components/common/guard/ViewGuard";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function GuardAddpage({ }: Props) {
  const params = useParams() as { lng: string; webUser: string };
  const { lng, webUser } = params;
  const { t } = useTranslation(lng, "validations");
  console.log();

  return (
    <ContentLayout title={t("guard_module.view_guard")}>
      <ViewGuard t={t} webUser={webUser} />
    </ContentLayout>
  );
}
