"use client";

import SendEmailList from "@/components/common/sendEmail/SendEmailList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function SendEmailPage() {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "translation");

  return (
    <ContentLayout title={t("send_email.send_email")}>
      <SendEmailList t={t} lng={lng} />
    </ContentLayout>
  );
}
