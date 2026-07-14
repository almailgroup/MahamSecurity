"use client";

import NotesList from "@/components/common/notes/NotesList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { UserType } from "@/actions/clientCommon";

export default function GuardNotesPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng);

    return (
        <ContentLayout title={t("notes.employee_notes")}>
            <NotesList t={t} lng={lng} noteApiUserType={UserType.GUARD} />
        </ContentLayout>
    );
}
