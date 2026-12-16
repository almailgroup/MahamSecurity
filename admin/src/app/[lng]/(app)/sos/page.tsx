import { redirect } from "next/navigation";

import { SosLive } from "@/components/comms/sos-live";
import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { RetryError } from "@/components/team/retry-error";
import { PageHeader } from "@/components/ui/page-header";
import { sosAccess } from "@/config/comms-access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { readSosFilters, toSosList } from "@/lib/sos/alerts";
import { listHref, pageCount, readMeta, type SearchParams } from "@/lib/team/list-params";
import { pageApi } from "@/server/api/client";
import { requireAccess } from "@/server/auth";

import { SosList } from "./sos-list";

export const generateMetadata = pageMetadata("sos");

/**
 * SOS alerts (inventory-admin-comms §11): every alert in the system, newest first, with when, who,
 * where and which company; a live banner for alerts active now; Excel and PDF export.
 */
export default async function SosPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requireAccess(sosAccess.list);
  if (!access.allowed) return <NoAccess />;
  const filters = readSosFilters(await searchParams);
  const { t, locale } = await getI18n();
  const base = localizePath(locale, "/sos");
  const result = await pageApi<unknown>("/sos/history", {
    query: { page: filters.page, limit: filters.limit, startDate: filters.start || undefined, endDate: filters.end || undefined },
  });
  const rows = result.ok ? toSosList(result.data) : [];
  const meta = readMeta(result.ok ? result.meta : null, filters, rows.length);
  if (result.ok && rows.length === 0 && filters.page > 1 && meta.total > 0) {
    redirect(listHref(base, { start: filters.start, end: filters.end, limit: filters.limit, page: pageCount(meta.total, filters.limit) }));
  }

  return (
    <>
      <PageHeader title={t("pages.sos.title")} description={t("sos.description")} />
      <div className="flex flex-col gap-6">
        <SosLive detailsBase={base} knownIds={rows.map((row) => row.id)} />
        {result.ok ? <SosList rows={rows} meta={meta} filters={filters} base={base} /> : <RetryError>{t("sos.loadFailed")}</RetryError>}
      </div>
    </>
  );
}
