"use client";

import { useParams } from "next/navigation";
import { useTranslation } from "@/i18n/client";
import { ContentLayout } from "@/components/layout/contentLayout";
import ProfileUpdateRequestList from "@/components/common/profile-update-request/ProfileUpdateRequestList";

export default function ProfileUpdateRequestsPage() {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng);

  return (
    <ContentLayout title={t("profile_request.profile_update_requests")}>
      <ProfileUpdateRequestList t={t} lng={lng} />
    </ContentLayout>
  );
}

