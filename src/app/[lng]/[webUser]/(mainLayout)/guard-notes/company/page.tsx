"use client";

import NotesList from "@/components/common/notes/NotesList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { NoteType } from "@/actions/noteTypes";

export default function CompanyNotesPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng);

    return (
        <ContentLayout title={t("notes.company_notes")}>
            <NotesList t={t} lng={lng} noteType={NoteType.COMPANY} />
        </ContentLayout>
    );
}
