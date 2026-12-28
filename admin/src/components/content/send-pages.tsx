import "server-only";

import { Bell, Mail } from "lucide-react";
import { redirect } from "next/navigation";

import { AreaLink } from "@/components/companies/area-link";
import { DetailList } from "@/components/companies/detail-list";
import { RetryError } from "@/components/companies/retry-error";
import { NoAccess } from "@/components/shell/no-access";
import { LocalDateTime } from "@/components/team/local-date-time";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { canAccess } from "@/config/access";
import { sendEmailAccess, sendNotificationAccess } from "@/config/content-access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { cleanSearch, firstParam, isObjectId, listHref, pageCount, readLimit, readPage, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import { isAudience } from "@/lib/content/audience";
import { CONTENT_LANGS, pickLang } from "@/lib/content/languages";
import type { SendFilters, SentEmail, SentNotification } from "@/lib/content/sends";
import { requireAccess } from "@/server/auth";
import { cleanLangHtml, fileLinks, findSentEmail, findSentNotification, loadSendRoles, loadSentEmails, loadSentNotifications } from "@/server/content";

import { audienceSummary } from "./audience-text";
import { FileList } from "./file-list";
import { ResendButton } from "./resend-button";
import { SendForm } from "./send-form";
import { SendList, SendResult, type SendKind, type SendRow } from "./send-list";
import { TextByLanguage } from "./text-by-language";

/* The history, send and details pages of notifications and emails, shared. Server Components. */

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const access = { notification: sendNotificationAccess, email: sendEmailAccess } as const;
const paths = { notification: "/send-notification", email: "/send-email" } as const;
const titles = { notification: "pages.sendNotification.title", email: "pages.sendEmail.title" } as const;
const icons = { notification: Bell, email: Mail } as const;

export function readSendFilters(params: SearchParams): SendFilters {
  const audience = firstParam(params.audience);
  const date = (value: string) => (DATE.test(value) && !Number.isNaN(Date.parse(value)) ? value : "");
  return {
    search: cleanSearch(firstParam(params.search)),
    audience: isAudience(audience) ? audience : "",
    from: date(firstParam(params.from)),
    to: date(firstParam(params.to)),
    page: readPage(firstParam(params.page)),
    limit: readLimit(firstParam(params.limit)),
  };
}

export function rowOf(item: SentNotification | SentEmail, locale: string): SendRow {
  const email = "subject" in item;
  return {
    id: item.id,
    title: pickLang(email ? item.subject : item.title, locale).trim(),
    audience: item.audience,
    owner: item.targets.owner,
    everyone: item.targets.everyone,
    roles: item.targets.names,
    sentAt: item.sentAt,
    people: item.recipients,
    result: email ? { sent: item.sent, skipped: item.skipped, failed: item.failed } : undefined,
  };
}

export async function SendHistoryPage({ kind, searchParams }: { kind: SendKind; searchParams: Promise<SearchParams> }) {
  const allowed = await requireAccess(access[kind].list);
  if (!allowed.allowed) return <NoAccess />;
  const filters = readSendFilters(await searchParams);
  const { t, locale } = await getI18n();
  const base = localizePath(locale, paths[kind]);
  const here = listHref(base, { ...filters });
  const canSend = canAccess(allowed.viewer, access[kind].send);
  const dateProblem = Boolean(filters.from && filters.to && filters.from > filters.to);

  const data = kind === "email" ? await loadSentEmails(filters) : await loadSentNotifications(filters);
  if (data.ok && data.rows.length === 0 && filters.page > 1 && data.meta.total > 0) {
    redirect(listHref(base, { ...filters, page: pageCount(data.meta.total, filters.limit) }));
  }

  return (
    <>
      <PageHeader
        title={t(titles[kind])}
        description={t(`sends.${kind}.intro`)}
        action={
          canSend ? (
            <AreaLink href={`${base}/new?from=${encodeURIComponent(here)}`} icon="add">
              {t(`sends.${kind}.send`)}
            </AreaLink>
          ) : null
        }
      />
      {data.ok ? (
        <SendList
          kind={kind}
          rows={data.rows.map((row) => rowOf(row, locale))}
          meta={data.meta}
          filters={filters}
          dateProblem={dateProblem}
          base={base}
          here={here}
          canSend={canSend}
        />
      ) : (
        <RetryError>{errorText(data.error, t)}</RetryError>
      )}
    </>
  );
}

async function back(kind: SendKind, searchParams: Promise<SearchParams>) {
  const { t, locale } = await getI18n();
  const base = localizePath(locale, paths[kind]);
  const href = safeReturnPath(firstParam((await searchParams).from), base);
  return {
    base,
    href,
    node: (
      <AreaLink href={href} icon="back" variant="ghost" size="md" className="mb-4 self-start">
        {t(titles[kind])}
      </AreaLink>
    ),
  };
}

export async function NewSendPage({ kind, searchParams }: { kind: SendKind; searchParams: Promise<SearchParams> }) {
  const allowed = await requireAccess(access[kind].send);
  if (!allowed.allowed) return <NoAccess />;
  const { t } = await getI18n();
  const link = await back(kind, searchParams);
  const roles = await loadSendRoles();
  return (
    <div className="flex flex-col">
      {link.node}
      <PageHeader title={t(`sends.${kind}.title`)} description={t(`sends.${kind}.intro`)} />
      <SendForm kind={kind} roles={roles.ok ? roles.value : null} backHref={link.href} base={link.base} />
    </div>
  );
}

export async function sendTitle(kind: SendKind, id: string) {
  const { t, locale } = await getI18n();
  if (!isObjectId(id)) return t(titles[kind]);
  const found = kind === "email" ? await findSentEmail(id) : await findSentNotification(id);
  if (!found.ok || !found.value) return t(titles[kind]);
  const item = found.value;
  return pickLang("subject" in item ? item.subject : item.title, locale) || t(titles[kind]);
}

export async function SendDetailsPage({
  kind,
  params,
  searchParams,
}: {
  kind: SendKind;
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const allowed = await requireAccess(access[kind].list);
  if (!allowed.allowed) return <NoAccess />;
  const { id } = await params;
  const { t, locale, intlLocale } = await getI18n();
  const link = await back(kind, searchParams);
  const found = !isObjectId(id)
    ? { ok: true as const, value: null }
    : kind === "email"
      ? await findSentEmail(id)
      : await findSentNotification(id);
  if (!found.ok || !found.value) {
    return (
      <div className="flex flex-col">
        {link.node}
        {!found.ok ? (
          <RetryError>{errorText(found.error, t)}</RetryError>
        ) : (
          <EmptyState icon={icons[kind]}>{t(`sends.${kind}.notFound`)}</EmptyState>
        )}
      </div>
    );
  }
  const item = found.value;
  const row = rowOf(item, locale);
  const who = audienceSummary(t, intlLocale, row.audience, row.owner, row.roles);
  const email = "subject" in item;
  const canSend = canAccess(allowed.viewer, access[kind].send);

  return (
    <div className="flex flex-col">
      {link.node}
      <PageHeader title={row.title || t("sends.list.untitled")} />
      <div className="flex max-w-4xl flex-col gap-6">
        <Section title={t("sends.details.title")}>
          <DetailList
            empty={t("content.details.none")}
            items={[
              { label: t("sends.details.audience"), value: who.detail ? `${who.kind}: ${who.detail}` : who.kind },
              { label: t("sends.details.sentAt"), value: row.sentAt ? <LocalDateTime value={row.sentAt} /> : "" },
              { label: t("sends.details.people"), value: t("sends.counts.people", { count: row.people }) },
              ...(email ? [{ label: t("sends.details.result"), value: <SendResult result={row.result} /> }] : []),
            ]}
          />
          {email && row.result && (row.result.skipped > 0 || row.result.failed > 0) ? (
            <p className="text-caption text-fg-muted">
              {row.result.skipped > 0 ? t("sends.counts.skippedHelp") : null} {row.result.failed > 0 ? t("sends.counts.failedHelp") : null}
            </p>
          ) : null}
          {!email && canSend ? <ResendButton id={item.id} name={row.title || t("sends.list.untitled")} people={row.people} /> : null}
        </Section>
        <Section title={t("sends.details.message")}>
          {email ? (
            <TextByLanguage titles={item.subject} html={cleanLangHtml(item.body)} langs={CONTENT_LANGS} />
          ) : (
            <TextByLanguage titles={item.title} html={item.text} langs={CONTENT_LANGS} plain />
          )}
        </Section>
        {email ? (
          <Section title={t("sends.details.files")}>
            <FileList files={fileLinks(item.files)} />
          </Section>
        ) : null}
        {email && canSend ? <Notice>{t("sends.email.noAgain")}</Notice> : null}
      </div>
    </div>
  );
}
