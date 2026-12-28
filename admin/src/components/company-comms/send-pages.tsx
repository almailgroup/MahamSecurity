import "server-only";

import { redirect } from "next/navigation";

import { AreaLink } from "@/components/companies/area-link";
import { DetailList } from "@/components/companies/detail-list";
import type { PeopleChoices } from "@/components/content/audience-fields";
import { FileList } from "@/components/content/file-list";
import { ResendButton } from "@/components/content/resend-button";
import { SendForm } from "@/components/content/send-form";
import { SendList, SendResult, type SendKind, type SendRow } from "@/components/content/send-list";
import { readSendFilters, rowOf } from "@/components/content/send-pages";
import { TextByLanguage } from "@/components/content/text-by-language";
import { audienceSummary, listWords } from "@/components/content/audience-text";
import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { FixedTimeZone } from "@/components/team/local-date-time";
import { LoadFailed } from "@/components/time/page-parts";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { commsPages, type CommsPageId } from "@/config/company-comms";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { firstParam, isObjectId, listHref, pageCount, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import { CONTENT_LANGS } from "@/lib/content/languages";
import type { SentEmail, SentNotification } from "@/lib/content/sends";
import { formatDayTime } from "@/lib/time/format";
import { cleanLangHtml, fileLinks, findSentEmail, findSentNotification, loadSendRoles, loadSentEmails, loadSentNotifications } from "@/server/content";
import { commsPage, type CommsPage } from "@/server/company-comms/page";
import { loadGuardOptions, loadSupervisorOptions } from "@/server/ops/load";
import { loadSiteOptions } from "@/server/time/load";

import { MissingItem } from "./parts";

/*
 * Send notification (§7.3) and send email (§7.4) in the Company panel: the history of what this
 * person sent, one form (staff roles, or chosen sites, site supervisors or employees of this
 * company), and the details of one send. The Admin list, form and details in the company's words.
 */

type ListId = "companySendNotification" | "companySendEmail";
type NewId = "companySendNotificationNew" | "companySendEmailNew";

const kindOf = (id: CommsPageId): SendKind => (id.startsWith("companySendEmail") ? "email" : "notification");
const listId = (kind: SendKind): ListId => (kind === "email" ? "companySendEmail" : "companySendNotification");
const titleKey = (kind: SendKind): "companyComms.pages.sendEmail" | "companyComms.pages.sendNotification" =>
  kind === "email" ? "companyComms.pages.sendEmail" : "companyComms.pages.sendNotification";

function abilities(page: CommsPage, kind: SendKind) {
  return kind === "email"
    ? { list: page.can("sendEmailList"), send: page.can("sendEmailSend") }
    : { list: page.can("sendNotification"), send: page.can("sendNotificationSend") };
}

/** A company send: the people it went to are names, not roles. */
function companyRow(item: SentNotification | SentEmail, locale: string): SendRow {
  const row = rowOf(item, locale);
  return row.audience && row.audience !== "company" ? { ...row, roles: [], names: row.roles } : row;
}

export async function SentPage({ id, searchParams }: { id: ListId; searchParams: Promise<SearchParams> }) {
  const page = await commsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const kind = kindOf(id);
  const can = abilities(page, kind);
  const { t, locale } = await getI18n();
  const filters = readSendFilters(await searchParams);
  const here = listHref(page.base, { ...filters });
  const dateProblem = Boolean(filters.from && filters.to && filters.from > filters.to);
  const header = (
    <PageHeader
      title={t(titleKey(kind))}
      description={t(`companyComms.sends.${kind}.intro`)}
      action={
        can.send ? (
          <AreaLink href={`${page.base}/new?from=${encodeURIComponent(here)}`} icon="add">
            {t(`sends.${kind}.send`)}
          </AreaLink>
        ) : null
      }
    />
  );
  // A role with "Send email" but not "Email list": the history cannot be read (the server answers 406).
  if (!can.list) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <Notice>{t("companyComms.sends.email.noList")}</Notice>
      </div>
    );
  }
  const data = kind === "email" ? await loadSentEmails(filters) : await loadSentNotifications(filters);
  if (!data.ok) return <LoadFailed title={t(titleKey(kind))} message={errorText(data.error, t)} />;
  if (data.rows.length === 0 && filters.page > 1 && data.meta.total > 0) {
    redirect(listHref(page.base, { ...filters, page: pageCount(data.meta.total, filters.limit) }));
  }
  return (
    <div className="flex flex-col gap-6">
      {header}
      <FixedTimeZone zone={page.zone}>
        <SendList
          kind={kind}
          rows={data.rows.map((row) => companyRow(row, locale))}
          meta={data.meta}
          filters={filters}
          dateProblem={dateProblem}
          base={page.base}
          here={here}
          canSend={can.send}
          scope="company"
        />
      </FixedTimeZone>
    </div>
  );
}

/** Who can be picked: the company's sites, site supervisors and employees (dropdown lists). */
async function peopleChoices(): Promise<PeopleChoices> {
  const [sites, supervisors, guards] = await Promise.all([loadSiteOptions({ permission: true }), loadSupervisorOptions(), loadGuardOptions({ permission: true })]);
  return { site_management: sites, site_supervisor: supervisors, guard: guards };
}

export async function NewSendPage({ id, searchParams }: { id: NewId; searchParams: Promise<SearchParams> }) {
  const page = await commsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const kind = kindOf(id);
  const { t } = await getI18n();
  const list = localizePath(page.lang, commsPages[listId(kind)].path);
  const back = safeReturnPath(firstParam((await searchParams).from), list);
  const [roles, people] = await Promise.all([loadSendRoles(), peopleChoices()]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t(`sends.${kind}.title`)}
        description={t(`companyComms.sends.${kind}.intro`)}
        action={
          <AreaLink href={back} icon="back" variant="secondary" size="md">
            {t(titleKey(kind))}
          </AreaLink>
        }
      />
      <SendForm kind={kind} roles={roles.ok ? roles.value : null} backHref={back} base={list} scope="company" people={people} />
    </div>
  );
}

export async function SentItemPage({ id, params, searchParams }: { id: ListId; params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const page = await commsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const kind = kindOf(id);
  const can = abilities(page, kind);
  const { t, locale, intlLocale } = await getI18n();
  const { id: itemId } = await params;
  const back = safeReturnPath(firstParam((await searchParams).from), page.base);
  const backLink = (
    <AreaLink href={back} icon="back" variant="secondary" size="md">
      {t(titleKey(kind))}
    </AreaLink>
  );
  if (!can.list) return <PanelNoAccess panel={page.panel} missing={[]} />;
  const found = !isObjectId(itemId) ? { ok: true as const, value: null } : kind === "email" ? await findSentEmail(itemId) : await findSentNotification(itemId);
  if (!found.ok) return <LoadFailed title={t(titleKey(kind))} message={errorText(found.error, t)} action={backLink} />;
  if (!found.value) return <MissingItem title={t(titleKey(kind))} action={backLink} text={t(`sends.${kind}.notFound`)} />;
  const item = found.value;
  const row = companyRow(item, locale);
  const summary = audienceSummary(t, intlLocale, row.audience, row.owner, row.roles, "company");
  const detail = row.names?.length ? listWords(row.names, intlLocale) : summary.detail;
  const email = "subject" in item;
  const name = row.title || t("sends.list.untitled");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={name} action={backLink} />
      <div className="flex max-w-4xl flex-col gap-6">
        <Section title={t("sends.details.title")}>
          <DetailList
            empty={t("content.details.none")}
            items={[
              { label: t("sends.details.audience"), value: detail ? `${summary.kind}: ${detail}` : summary.kind },
              { label: t("sends.details.sentAt"), value: formatDayTime(row.sentAt, intlLocale, page.zone) },
              { label: t("sends.details.people"), value: t("sends.counts.people", { count: row.people }) },
              ...(email ? [{ label: t("sends.details.result"), value: <SendResult result={row.result} /> }] : []),
            ]}
          />
          {email && row.result && (row.result.skipped > 0 || row.result.failed > 0) ? (
            <p className="text-caption text-fg-muted">
              {row.result.skipped > 0 ? t("sends.counts.skippedHelp") : null} {row.result.failed > 0 ? t("sends.counts.failedHelp") : null}
            </p>
          ) : null}
          {!email && can.send ? <ResendButton id={item.id} name={name} people={row.people} /> : null}
        </Section>
        <Section title={t("sends.details.message")}>
          {email ? <TextByLanguage titles={item.subject} html={cleanLangHtml(item.body)} langs={CONTENT_LANGS} /> : <TextByLanguage titles={item.title} html={item.text} langs={CONTENT_LANGS} plain />}
        </Section>
        {email ? (
          <Section title={t("sends.details.files")}>
            <FileList files={fileLinks(item.files)} />
          </Section>
        ) : null}
        {email && can.send ? <Notice>{t("sends.email.noAgain")}</Notice> : null}
      </div>
    </div>
  );
}
