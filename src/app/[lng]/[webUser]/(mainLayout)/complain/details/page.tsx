"use client";
import ComplainDetails from "@/components/common/complain/ComplainDetails";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function ComplainDetailspage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");
  return (
    <ContentLayout title={t("complain.complain_details")}>
      <ComplainDetails t={t} />
    </ContentLayout>
  );
}
