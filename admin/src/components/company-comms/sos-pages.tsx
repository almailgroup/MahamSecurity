import "server-only";

import { redirect } from "next/navigation";

import { SosReplies } from "@/app/[lng]/(app)/sos/[id]/sos-replies";
import { SenderRole } from "@/app/[lng]/(app)/sos/sender-role";
import { AreaLink } from "@/components/companies/area-link";
import { PlaceLinks } from "@/components/comms/message-media";
import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { LoadFailed, listOf } from "@/components/time/page-parts";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { firstParam, isObjectId, listHref, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import { readSosListFilters } from "@/lib/company-comms/sos";
import { senderRoleKey, toSos, type Sos } from "@/lib/sos/alerts";
import { formatDayTime } from "@/lib/time/format";
import { pageApi } from "@/server/api/client";
import { commsPage } from "@/server/company-comms/page";

import { MissingItem } from "./parts";
import { SendSosButton, SosCards } from "./sos";

/** SOS alerts of the company (or of the site): GET /sos/history, newest first. Site management can send one. */
export async function SosPage({ id, searchParams }: { id: "companySos" | "siteSos"; searchParams: Promise<SearchParams> }) {
  const page = await commsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const filters = readSosListFilters(await searchParams);
  const result = await pageApi<unknown>("/sos/history", {
    query: { page: filters.page, limit: filters.limit, startDate: filters.from || undefined, endDate: filters.to || undefined },
  });
  const title = t("companyComms.pages.sos");
  if (!result.ok) return <LoadFailed title={title} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, (row) => toSos(row));
  const alerts = rows.filter((row): row is Sos => row !== null).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  if (alerts.length === 0 && filters.page > 1 && total > 0) redirect(listHref(page.base, { ...filters, page: totalPages }));
  const sending = page.can("sosSend");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={title} description={page.panel === "site" ? t("companyComms.sos.siteIntro") : t("companyComms.sos.intro")} />
      {sending ? (
        <section aria-labelledby="send-sos-heading" className="flex flex-col gap-3 rounded-card border-2 border-danger bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <h2 id="send-sos-heading" className="text-heading font-semibold text-fg">
              {t("companyComms.sos.send.heading")}
            </h2>
            <p className="text-body text-fg-muted">{t("companyComms.sos.send.lead")}</p>
          </div>
          <SendSosButton siteName={page.session.user.name} />
        </section>
      ) : null}
      <SosCards rows={alerts} total={total} totalPages={totalPages} filters={filters} base={page.base} zone={page.zone} canExport={page.can("sosExport")} />
    </div>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-label font-medium text-fg-muted">{label}</dt>
      <dd className="text-body break-words text-fg">{children}</dd>
    </div>
  );
}

/** One SOS alert: the site and person large, what and where (map links), and the replies. */
export async function SosDetailPage({ id, params, searchParams }: { id: "companySos" | "siteSos"; params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const page = await commsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t, intlLocale } = await getI18n();
  const { id: sosId } = await params;
  const back = safeReturnPath(firstParam((await searchParams).from), page.base);
  const backLink = (
    <AreaLink href={back} icon="back" variant="secondary" size="md">
      {t("companyComms.sos.back")}
    </AreaLink>
  );
  const missing = <MissingItem title={t("companyComms.pages.sos")} action={backLink} text={t("sos.notFound")} />;
  if (!isObjectId(sosId)) return missing;
  const result = await pageApi<unknown>(`/sos/details/${sosId}`);
  if (!result.ok) {
    if (result.error.kind === "message" && (result.error.status === 404 || result.error.status === 400)) return missing;
    return <LoadFailed title={t("companyComms.pages.sos")} message={errorText(result.error, t)} action={backLink} />;
  }
  const sos = toSos(result.data);
  if (!sos) return missing;
  const name = sos.sender.name || t("sos.unknownPerson");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={sos.site || t("companyComms.sos.noSite")} description={t("companyComms.sos.from", { name })} action={backLink} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={t("sos.details.what")}>
          <dl className="flex flex-col gap-4">
            <Detail label={t("sos.details.message")}>
              <span dir="auto" className="text-heading whitespace-pre-wrap">
                {sos.message || t("sos.noMessage")}
              </span>
            </Detail>
            <Detail label={t("sos.columns.when")}>{formatDayTime(sos.createdAt, intlLocale, page.zone)}</Detail>
            <Detail label={t("sos.columns.who")}>
              <bdi className="block text-heading font-semibold">{name}</bdi>
              <SenderRole kind={senderRoleKey(sos.sender.userType)} guardType={sos.sender.guardType} roleName={sos.sender.roleName} />
            </Detail>
            {sos.supervisors.length > 0 ? (
              <Detail label={t("sos.details.supervisors")}>
                <bdi>{sos.supervisors.join(page.lang === "ar" ? "، " : ", ")}</bdi>
              </Detail>
            ) : null}
          </dl>
        </Section>
        <Section title={t("sos.details.where")}>
          <dl className="flex flex-col gap-4">
            <Detail label={t("sos.details.address")}>
              <span dir="auto">{sos.address || t("sos.noAddress")}</span>
            </Detail>
          </dl>
          <div className="mt-5">
            {sos.latitude !== null && sos.longitude !== null ? (
              <PlaceLinks latitude={sos.latitude} longitude={sos.longitude} label={t("sos.details.map")} />
            ) : (
              <p className="text-body text-fg-muted">{t("sos.details.noMap")}</p>
            )}
          </div>
        </Section>
      </div>
      <SosReplies sosId={sos.id} initial={sos.responses} canReply={page.can("sosReply") && sos.sender.id !== page.me.id} />
    </div>
  );
}
