import { redirect } from "next/navigation";

import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { RetryError } from "@/components/team/retry-error";
import { PageHeader } from "@/components/ui/page-header";
import { canAccess } from "@/config/access";
import { notesAccess } from "@/config/comms-access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { noteViews, ownView, readNoteFilters, teamViews, toNotes, viewUserType } from "@/lib/notes/notes";
import { listHref, pageCount, readMeta, type SearchParams } from "@/lib/team/list-params";
import { pageApi } from "@/server/api/client";
import { requireAccess } from "@/server/auth";
import { getServerSettings } from "@/server/settings";

import { NotesList } from "./notes-list";

export const generateMetadata = pageMetadata("notes");

/**
 * Notes (inventory-admin-comms §4) in one page with a view per writer: the platform owner, sub
 * admins, companies, site management, site supervisors and employees. The last four need
 * `admin_employee_list_notes`. Anyone can add a note; only the writer can change or delete it.
 */
export default async function NotesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requireAccess(notesAccess.team);
  if (!access.allowed) return <NoAccess />;
  const viewer = access.viewer;
  const seesOthers = canAccess(viewer, notesAccess.others);
  const views = noteViews.filter((view) => seesOthers || teamViews.includes(view));
  const own = ownView(viewer.userType);
  const filters = readNoteFilters(await searchParams, own);
  if (!views.includes(filters.view)) return <NoAccess />;

  const { t, locale } = await getI18n();
  const base = localizePath(locale, "/notes");
  // The backend escapes the search text itself (noteController.getNotes), so it goes as typed.
  const result = await pageApi<unknown>("/note/get-notes", {
    query: { page: filters.page, limit: filters.limit, search: filters.search || undefined, userType: viewUserType[filters.view] },
  });
  const notes = result.ok ? toNotes(result.data) : [];
  const meta = readMeta(result.ok ? result.meta : null, filters, notes.length);
  if (result.ok && notes.length === 0 && filters.page > 1 && meta.total > 0) {
    redirect(listHref(base, { by: filters.view === own ? "" : filters.view, search: filters.search, limit: filters.limit, page: pageCount(meta.total, filters.limit) }));
  }

  return (
    <>
      <PageHeader title={t("pages.notes.title")} description={t("notes.description")} />
      {result.ok ? (
        <NotesList
          notes={notes}
          meta={meta}
          filters={filters}
          views={views}
          ownView={own}
          viewerId={access.session.user.id}
          base={base}
          imageBase={getServerSettings().imageBaseUrl}
        />
      ) : (
        <RetryError>{t("notes.loadFailed")}</RetryError>
      )}
    </>
  );
}
