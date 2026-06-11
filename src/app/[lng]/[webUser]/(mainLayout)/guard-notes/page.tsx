"use client";

import GuardNotesList from "@/components/common/guard-notes/GuardNotesList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function GuardNotesPage() {
  const params = useParams() as { lng: string; webUser: string };
  const { lng, webUser } = params;
  const { t } = useTranslation(lng);

  return (
    <ContentLayout title={t("notes.employee_notes") || "Employee Notes"}>
      <GuardNotesList t={t} webUser={webUser} lng={lng} />
    </ContentLayout>
  );
}
