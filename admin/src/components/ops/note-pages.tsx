import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import type { SearchParams } from "@/lib/companies/list";
import { noteQuery, readNoteFilters, toNote } from "@/lib/ops/notes";
import { pageApi } from "@/server/api/client";
import { opsPage } from "@/server/ops/page";

import { NotesView } from "./notes";
import { listOf, LoadFailed } from "./page-parts";

/** GET /note/get-notes with "Written by" (the backend's userType). */
export async function NotesPage({ id, searchParams }: { id: "companyNotes" | "siteNotes"; searchParams: Promise<SearchParams> }) {
  const page = await opsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const filters = readNoteFilters(await searchParams, page.panel);
  const result = await pageApi<unknown>("/note/get-notes", { query: noteQuery(filters) });
  if (!result.ok) return <LoadFailed title={t("ops.pages.notes")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, (row) => toNote(row, page.imageBase));
  return <NotesView rows={rows} total={total} totalPages={totalPages} filters={filters} panel={page.panel} zone={page.zone} meId={page.me.id} site={page.panel === "site" ? page.session.user.name : undefined} />;
}
