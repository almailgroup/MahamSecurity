import { FileQuestion } from "lucide-react";
import type { ReactNode } from "react";

import { AreaLink } from "@/components/companies/area-link";
import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { formatDay } from "@/lib/time/format";
import { firstParam, isObjectId, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import { approvalQuery, manualQuery, readApprovalFilters, readManualFilters } from "@/lib/time/filters";
import { toApproval, toManualEntry } from "@/lib/time/model";
import { pageApi } from "@/server/api/client";
import { loadPenaltyOptions, loadSiteOptions } from "@/server/time/load";
import { timePage, type TimePage } from "@/server/time/page";

import { ApprovalDetails, ApprovalsView } from "./approvals";
import { ManualEntriesView, ManualEntryDetails } from "./manual-entries";
import { listOf, LoadFailed } from "./page-parts";

export async function ApprovalsPage({ id, searchParams }: { id: "companyApprovals" | "siteApprovals"; searchParams: Promise<SearchParams> }) {
  const page = await timePage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const filters = readApprovalFilters(await searchParams);
  const result = await pageApi<unknown>("/attendance/approval/list", { query: approvalQuery(filters, id === "siteApprovals" ? "site" : "company") });
  if (!result.ok) return <LoadFailed title={t("time.pages.approvals")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, (row) => toApproval(row, page.imageBase));
  return (
    <ApprovalsView
      rows={rows}
      total={total}
      totalPages={totalPages}
      filters={filters}
      base={page.base}
      zone={page.zone}
      site={page.panel === "site" ? page.session.user.name : undefined}
    />
  );
}

async function detailFrame(page: TimePage, query: SearchParams, title: string, backLabel: string) {
  const back = safeReturnPath(firstParam(query.from), page.base);
  const link = (
    <AreaLink href={back} icon="back" variant="secondary" size="md">
      {backLabel}
    </AreaLink>
  );
  return { link, notFound: (text: string) => <Missing title={title} link={link} text={text} /> };
}

function Missing({ title, link, text }: { title: string; link: ReactNode; text: string }) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={title} action={link} />
      <EmptyState icon={FileQuestion}>{text}</EmptyState>
    </div>
  );
}

/** GET /attendance/approval/detail. */
export async function ApprovalDetailPage({
  id,
  params,
  searchParams,
}: {
  id: "companyApprovals" | "siteApprovals";
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const page = await timePage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t, intlLocale, locale } = await getI18n();
  const { id: requestId } = await params;
  const frame = await detailFrame(page, await searchParams, t("time.approvals.detailTitle"), t("time.approvals.back"));
  if (!isObjectId(requestId)) return frame.notFound(t("time.approvals.notFound"));
  const decide = page.can("approvalDecide");
  const [result, penalties] = await Promise.all([
    pageApi<unknown>("/attendance/approval/detail", { query: { approvalRequestId: requestId } }),
    decide ? loadPenaltyOptions(locale) : Promise.resolve(null),
  ]);
  if (!result.ok) {
    if (result.error.kind === "message") return frame.notFound(t("time.approvals.notFound"));
    return <LoadFailed title={t("time.approvals.detailTitle")} message={errorText(result.error, t)} action={frame.link} />;
  }
  const row = toApproval(result.data, page.imageBase);
  if (!row.id) return frame.notFound(t("time.approvals.notFound"));
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={row.person.name || t("time.approvals.detailTitle")} description={formatDay(row.actual || row.createdAt, intlLocale, page.zone)} action={frame.link} />
      <ApprovalDetails row={row} zone={page.zone} penalties={penalties} can={{ decide, revoke: page.can("penaltyReview") }} />
    </div>
  );
}

export async function ManualEntriesPage({ id, searchParams }: { id: "companyManualEntries" | "siteManualEntries"; searchParams: Promise<SearchParams> }) {
  const page = await timePage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const filters = readManualFilters(await searchParams);
  const company = page.panel === "company";
  const [result, sites] = await Promise.all([
    pageApi<unknown>("/attendance/manual/list", { query: manualQuery(filters, page.panel) }),
    company ? loadSiteOptions() : Promise.resolve(null),
  ]);
  if (!result.ok) return <LoadFailed title={t("time.pages.manualEntries")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, (row) => toManualEntry(row, page.zone));
  return (
    <ManualEntriesView
      rows={rows}
      total={total}
      totalPages={totalPages}
      filters={filters}
      sites={sites}
      base={page.base}
      site={company ? undefined : page.session.user.name}
    />
  );
}

/** GET /attendance/manual/detail. */
export async function ManualEntryDetailPage({
  id,
  params,
  searchParams,
}: {
  id: "companyManualEntries" | "siteManualEntries";
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const page = await timePage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t, intlLocale } = await getI18n();
  const { id: entryId } = await params;
  const frame = await detailFrame(page, await searchParams, t("time.manual.detailTitle"), t("time.manual.back"));
  if (!isObjectId(entryId)) return frame.notFound(t("time.manual.notFound"));
  const result = await pageApi<unknown>("/attendance/manual/detail", { query: { id: entryId } });
  if (!result.ok) {
    if (result.error.kind === "message") return frame.notFound(t("time.manual.notFound"));
    return <LoadFailed title={t("time.manual.detailTitle")} message={errorText(result.error, t)} action={frame.link} />;
  }
  const row = toManualEntry(result.data, page.zone);
  if (!row.id || (page.panel === "site" && row.site?.id && row.site.id !== page.ownSite)) return frame.notFound(t("time.manual.notFound"));
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={row.person.name || t("time.manual.detailTitle")} description={formatDay(row.date, intlLocale)} action={frame.link} />
      <ManualEntryDetails row={row} zone={page.zone} can={{ decide: page.can("manualDecide"), revoke: page.can("penaltyReview") }} />
    </div>
  );
}
