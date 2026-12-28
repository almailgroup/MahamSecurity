import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import type { SearchParams } from "@/lib/companies/list";
import { peerQuery, readPeerFilters, readSelfieFilters, selfieQuery } from "@/lib/time/filters";
import { toPeerCheck, toSelfieRequest } from "@/lib/time/model";
import { pageApi } from "@/server/api/client";
import { loadPenaltyOptions, loadSiteOptions } from "@/server/time/load";
import { timePage } from "@/server/time/page";

import { listOf, LoadFailed } from "./page-parts";
import { PeerChecksView } from "./peer-checks";
import { SelfiesView } from "./selfies";

/** GET /selfie-reminders/missed?listType=sent|responded|missed|resolved. */
export async function SelfiesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const page = await timePage("companySelfies");
  if (!page.allowed) return <PanelNoAccess panel="company" missing={page.missing} />;
  const { t, locale } = await getI18n();
  const filters = readSelfieFilters(await searchParams);
  const send = page.can("selfieSend");
  const [result, sites, sendSites, penalties] = await Promise.all([
    pageApi<unknown>("/selfie-reminders/missed", { query: selfieQuery(filters) }),
    loadSiteOptions({ active: false, permission: true }),
    send ? loadSiteOptions({ active: false, permission: false }) : Promise.resolve(null),
    page.can("selfieReview") ? loadPenaltyOptions(locale) : Promise.resolve(null),
  ]);
  if (!result.ok) return <LoadFailed title={t("time.pages.selfies")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, (row) => toSelfieRequest(row, page.imageBase));
  return (
    <SelfiesView
      rows={rows}
      total={total}
      totalPages={totalPages}
      filters={filters}
      sites={sites}
      sendSites={sendSites}
      penalties={penalties}
      base={page.base}
      zone={page.zone}
      can={{ send, review: page.can("selfieReview"), revoke: page.can("penaltyReview") }}
    />
  );
}

/** GET /peer-verifications (the server also marks checks past their deadline as failed here). */
export async function PeerChecksPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const page = await timePage("companyPeerChecks");
  if (!page.allowed) return <PanelNoAccess panel="company" missing={page.missing} />;
  const { t } = await getI18n();
  const filters = readPeerFilters(await searchParams);
  const [result, sites] = await Promise.all([
    pageApi<unknown>("/peer-verifications", { query: peerQuery(filters) }),
    loadSiteOptions({ active: false, permission: false }),
  ]);
  if (!result.ok) return <LoadFailed title={t("time.pages.peerChecks")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, (row) => toPeerCheck(row, page.imageBase));
  return (
    <PeerChecksView
      rows={rows}
      total={total}
      totalPages={totalPages}
      filters={filters}
      sites={sites}
      zone={page.zone}
      can={{ assign: page.can("peerAssign"), reassign: page.can("peerReassign"), close: page.can("peerClose"), photo: page.can("peerPhoto") }}
    />
  );
}
