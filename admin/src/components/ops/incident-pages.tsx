import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { opsPages } from "@/config/company-ops";
import { localizePath } from "@/i18n/config";
import { PageHeader } from "@/components/ui/page-header";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { isObjectId, type SearchParams } from "@/lib/companies/list";
import { ymdInZone } from "@/lib/companies/dates";
import { canAssign, canChange, canReply, incidentQuery, readIncidentFilters, toIncident } from "@/lib/ops/incidents";
import { hhmmInZone } from "@/lib/time/format";
import { pageApi } from "@/server/api/client";
import { loadGuardOptions, loadIncidentRoles, loadIncidentTypes, loadSupervisorOptions } from "@/server/ops/load";
import { opsPage } from "@/server/ops/page";
import { loadSiteOptions } from "@/server/time/load";

import { IncidentDetails, IncidentForm, IncidentsView } from "./incidents";
import { detailFrame, listOf, LoadFailed } from "./page-parts";

type ListId = "companyIncidents" | "siteIncidents";

/** GET /incident-report/list-incident-reports (Company: the company's or, for staff, those given to them; Site: its site). */
export async function IncidentsPage({ id, searchParams }: { id: ListId; searchParams: Promise<SearchParams> }) {
  const page = await opsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const filters = readIncidentFilters(await searchParams);
  const company = page.panel === "company";
  // Pickers: the site filter as the old portal (isPermission); people need their own list permission.
  const showEmployees = company && page.has("employee_list");
  const showSupervisors = company && page.has("site_supervisor_list");
  const [result, sites, employees, supervisors] = await Promise.all([
    pageApi<unknown>("/incident-report/list-incident-reports", { query: incidentQuery(filters, page.panel) }),
    company ? loadSiteOptions() : Promise.resolve(null),
    showEmployees ? loadGuardOptions() : Promise.resolve(null),
    showSupervisors ? loadSupervisorOptions() : Promise.resolve(null),
  ]);
  if (!result.ok) return <LoadFailed title={t("ops.pages.incidents")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, (row) => toIncident(row, page.imageBase, page.lang));
  return (
    <IncidentsView
      rows={rows}
      total={total}
      totalPages={totalPages}
      filters={filters}
      base={page.base}
      zone={page.zone}
      sites={sites}
      employees={employees}
      supervisors={supervisors}
      site={company ? undefined : page.session.user.name}
      can={{ export: page.can("incidentExport"), file: page.can("incidentFile") }}
    />
  );
}

/** GET /incident-report/get-incident-report-details, with every action the viewer may take. */
export async function IncidentDetailPage({ id, params, searchParams }: { id: ListId; params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const page = await opsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const { id: reportId } = await params;
  const query = await searchParams;
  const frame = detailFrame(page, query, t("ops.incidents.detailTitle"), t("ops.incidents.back"));
  if (!isObjectId(reportId)) return frame.notFound(t("ops.incidents.notFound"));
  const result = await pageApi<unknown>("/incident-report/get-incident-report-details", { query: { incidentReportId: reportId } });
  if (!result.ok) {
    if (result.error.kind === "message") return frame.notFound(t("ops.incidents.notFound"));
    return <LoadFailed title={t("ops.incidents.detailTitle")} message={errorText(result.error, t)} action={frame.link} />;
  }
  const row = toIncident(result.data, page.imageBase, page.lang);
  if (!row.id) return frame.notFound(t("ops.incidents.notFound"));
  const assign = page.can("incidentAssign") && canAssign(row);
  const [roles, sites] = await Promise.all([
    assign ? loadIncidentRoles() : Promise.resolve(null),
    assign && !row.site ? loadSiteOptions() : Promise.resolve(null),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={row.subject || t("ops.incidents.detailTitle")} description={row.type?.name} action={frame.link} />
      <IncidentDetails
        row={row}
        zone={page.zone}
        panel={page.panel}
        base={page.base}
        back={frame.back}
        roles={roles}
        sites={sites}
        can={{
          reply: page.can("incidentRespond") && canReply(row, page.me),
          assign,
          history: page.can("incidentHistory"),
          change: page.can("incidentFile") && canChange(row, page.me),
        }}
      />
    </div>
  );
}

/** Site management files a report (`/site/incidents/new`) or changes its own (`/site/incidents/<id>/edit`). */
export async function IncidentFormPage({ params, searchParams }: { params?: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const page = await opsPage(params ? "siteIncidents" : "siteIncidentNew");
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const query = await searchParams;
  const reportId = params ? (await params).id : "";
  const list = localizePath(page.lang, opsPages.siteIncidents.path);
  const frame = detailFrame({ ...page, base: list }, query, params ? t("ops.incidents.editTitle") : t("ops.pages.incidentNew"), t("ops.incidents.back"));
  const types = await loadIncidentTypes(page.lang);
  const now = { day: page.today, time: page.nowTime };
  if (!params) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t("ops.pages.incidentNew")} description={t("ops.incidents.formIntro")} action={frame.link} />
        <IncidentForm row={null} types={types} now={now} zone={page.zone} back={frame.back} />
      </div>
    );
  }
  if (!isObjectId(reportId)) return frame.notFound(t("ops.incidents.notFound"));
  const result = await pageApi<unknown>("/incident-report/get-incident-report-details", { query: { incidentReportId: reportId } });
  if (!result.ok) {
    if (result.error.kind === "message") return frame.notFound(t("ops.incidents.notFound"));
    return <LoadFailed title={t("ops.incidents.editTitle")} message={errorText(result.error, t)} action={frame.link} />;
  }
  const row = toIncident(result.data, page.imageBase, page.lang);
  if (!row.id) return frame.notFound(t("ops.incidents.notFound"));
  if (!canChange(row, page.me)) return frame.notFound(t("ops.incidents.lockedNow"));
  const happened = row.happenedAt || row.createdAt;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.incidents.editTitleFor", { name: row.subject })} action={frame.link} />
      <IncidentForm
        row={row}
        types={types}
        now={now}
        zone={page.zone}
        back={frame.back}
        initial={{ date: ymdInZone(happened, page.zone), time: hhmmInZone(happened, page.zone) }}
      />
    </div>
  );
}
