"use client";

import PeerVerificationList from "@/components/common/peerVerification/PeerVerificationList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function PeerVerificationPage() {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng);

  return (
    <ContentLayout title={t("peer_verification.title")}>
      <PeerVerificationList t={t} lng={lng} />
    </ContentLayout>
  );
}
