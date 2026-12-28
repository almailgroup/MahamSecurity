import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { PageHeader } from "@/components/ui/page-header";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { isObjectId, type SearchParams } from "@/lib/companies/list";
import { readVisitorFilters, toScans, toVisitor, visitorQuery } from "@/lib/ops/visitors";
import { obj } from "@/lib/time/read";
import { pageApi } from "@/server/api/client";
import { loadGuardOptions } from "@/server/ops/load";
import { opsPage } from "@/server/ops/page";
import { visitorPassQr } from "@/server/ops/visitor-pass";
import { loadSiteOptions } from "@/server/time/load";

import { detailFrame, listOf, LoadFailed } from "./page-parts";
import { VisitorDetails, VisitorsView } from "./visitors";

type ListId = "companyVisitors" | "siteVisitors";

/** GET /visitor/get-visitors: today's visitors first (Company: every site; Site: its own). */
export async function VisitorsPage({ id, searchParams }: { id: ListId; searchParams: Promise<SearchParams> }) {
  const page = await opsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const filters = readVisitorFilters(await searchParams);
  const company = page.panel === "company";
  const [result, sites, employees] = await Promise.all([
    pageApi<unknown>("/visitor/get-visitors", { query: visitorQuery(filters, page.panel, page.today) }),
    company ? loadSiteOptions() : Promise.resolve(null),
    company && page.has("employee_list") ? loadGuardOptions() : Promise.resolve(null),
  ]);
  if (!result.ok) return <LoadFailed title={t("ops.pages.visitors")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, (row) => toVisitor(row, page.imageBase));
  return (
    <VisitorsView
      rows={rows}
      total={total}
      totalPages={totalPages}
      filters={filters}
      base={page.base}
      zone={page.zone}
      today={page.today}
      sites={sites}
      employees={employees}
      site={company ? undefined : page.session.user.name}
      canExport={page.can("visitorExport")}
    />
  );
}

/** One visitor: visit, pass QR, vehicles, scans; identity only after "Show ID". */
export async function VisitorDetailPage({ id, params, searchParams }: { id: ListId; params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const page = await opsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const { id: visitorId } = await params;
  const query = await searchParams;
  const frame = detailFrame(page, query, t("ops.visitors.detailTitle"), t("ops.visitors.back"));
  if (!isObjectId(visitorId)) return frame.notFound(t("ops.visitors.notFound"));
  const [result, scans] = await Promise.all([pageApi<unknown>(`/visitor/visitor-details/${visitorId}`), pageApi<unknown>(`/visitor/scan-history/${visitorId}`)]);
  if (!result.ok) {
    if (result.error.kind === "message") return frame.notFound(t("ops.visitors.notFound"));
    return <LoadFailed title={t("ops.visitors.detailTitle")} message={errorText(result.error, t)} action={frame.link} />;
  }
  const visitor = toVisitor(obj(result.data).visitor, page.imageBase);
  if (!visitor.id) return frame.notFound(t("ops.visitors.notFound"));
  const pass = await visitorPassQr(visitor.passId || visitor.id);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={visitor.name} description={visitor.passId} action={frame.link} />
      <VisitorDetails
        visitor={visitor}
        scans={scans.ok ? toScans(scans.data) : null}
        zone={page.zone}
        back={frame.back}
        pass={pass}
        canDelete={page.can("visitorDelete")}
      />
    </div>
  );
}
