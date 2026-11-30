"use client";
import EditGuard from "@/components/common/guard/EditGuard";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function GuardAddpage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, ["validations", "translation"]);
  return (
    <ContentLayout title={t("guard_module.edit_guard")}>
      <EditGuard t={t} />
    </ContentLayout>
  );
}
