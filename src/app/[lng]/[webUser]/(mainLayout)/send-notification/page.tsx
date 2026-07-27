"use client";

import SendNotificationList from "@/components/common/sendNotification/SendNotificationList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function SendNotificationPage() {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "translation");

  return (
    <ContentLayout title={t("send_notification.send_notification")}>
      <SendNotificationList t={t} lng={lng} />
    </ContentLayout>
  );
}
