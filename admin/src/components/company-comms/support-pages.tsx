import "server-only";

import { redirect } from "next/navigation";

import { AreaLink } from "@/components/companies/area-link";
import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { FixedTimeZone } from "@/components/team/local-date-time";
import { LoadFailed, listOf } from "@/components/time/page-parts";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { TicketConversation } from "@/app/[lng]/(app)/support/[id]/ticket-conversation";
import { getI18n } from "@/i18n/server";
import type { MessageKey } from "@/i18n/types";
import { errorText } from "@/lib/action-result";
import { firstParam, isObjectId, listHref, readMeta, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import {
  assignChoices,
  assignMode,
  canCloseCompanyTicket,
  companyReplyBlock,
  companyTicketQuery,
  conversationHidden,
  holderOf,
  raisedOf,
  readTicketFilters,
  toCompanyTicket,
  toDefaultSite,
  type CompanyTicket,
} from "@/lib/company-comms/tickets";
import { toHistory, toTicketMessage, type TicketMessage } from "@/lib/support/tickets";
import { formatDayTime } from "@/lib/time/format";
import { escapeSearch } from "@/lib/companies/list";
import { pageApi } from "@/server/api/client";
import { commsPage, type CommsPage } from "@/server/company-comms/page";

import { CreateTicketForm, SupportList, TicketActions, TicketStatusBadge } from "./support";
import { HolderText, MissingItem } from "./parts";

const MESSAGES_PER_PAGE = 30;

const historyWords: Record<string, MessageKey> = {
  TICKET_CREATED: "support.history.created",
  APPROVED: "support.history.approved",
  ASSIGNED: "support.history.assigned",
  REASSIGNED: "support.history.reassigned",
  ESCALATED: "support.history.escalated",
  CLOSED: "support.history.closed",
};

/** The support list of either panel (GET /support/list-ticket, by tab). */
export async function SupportPage({ id, searchParams }: { id: "companySupport" | "siteSupport"; searchParams: Promise<SearchParams> }) {
  const page = await commsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const managed = page.panel === "site" || page.can("supportManaged");
  const filters = readTicketFilters(await searchParams, page.panel, managed);
  const result = await pageApi<unknown>("/support/list-ticket", {
    query: { ...companyTicketQuery(filters), search: filters.search ? escapeSearch(filters.search) : undefined, page: filters.page, limit: filters.limit },
  });
  const title = t("companyComms.pages.support");
  if (!result.ok) return <LoadFailed title={title} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, (row) => toCompanyTicket(row));
  const tickets = rows.filter((row): row is CompanyTicket => row !== null);
  if (tickets.length === 0 && filters.page > 1 && total > 0) {
    redirect(listHref(page.base, { ...filters, tab: filters.tab, page: totalPages }));
  }
  const company = page.panel === "company";
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={title} description={company ? t("companyComms.support.intro") : t("companyComms.support.siteIntro")} />
      <SupportList
        panel={page.panel}
        rows={tickets}
        total={total}
        totalPages={totalPages}
        filters={filters}
        base={page.base}
        zone={page.zone}
        can={{
          managed,
          export: company && page.can("supportExport"),
          create: page.can("supportCreate"),
          approve: page.can("supportApprove"),
          assign: company && page.can("supportAssign"),
        }}
      />
    </div>
  );
}

/** A new ticket: the company asks Admin, site management asks its company. */
export async function NewTicketPage({ id, searchParams }: { id: "companySupportNew" | "siteSupportNew"; searchParams: Promise<SearchParams> }) {
  const page = await commsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const list = page.base.replace(/\/new$/, "");
  const back = safeReturnPath(firstParam((await searchParams).from), list);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={page.panel === "site" ? t("companyComms.support.newToCompany") : t("companyComms.support.newToAdmin")}
        action={
          <AreaLink href={back} icon="back" variant="secondary" size="md">
            {t("companyComms.support.back")}
          </AreaLink>
        }
      />
      <CreateTicketForm panel={page.panel} back={back} />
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

async function loadGiveChoices(page: CommsPage, ticket: CompanyTicket, mode: "approve" | "assign" | null) {
  if (!mode) return { roles: [], defaults: null };
  const choices = assignChoices(ticket.userType);
  const [roles, defaults] = await Promise.all([
    pageApi<unknown>("/common/roles-list", { query: { module: "support" } }),
    choices.length > 1 ? pageApi<unknown>("/common/guard-default-site", { query: { ticketId: ticket.id } }) : Promise.resolve(null),
  ]);
  const roleOptions = roles.ok
    ? (Array.isArray(roles.data) ? roles.data : []).flatMap((entry) => {
        const role = (entry ?? {}) as Record<string, unknown>;
        const id = String(role._id ?? "");
        const name = String(role.roleName ?? "").trim();
        return isObjectId(id) && name ? [{ value: id, label: name }] : [];
      })
    : null;
  return { roles: roleOptions, defaults: defaults?.ok ? toDefaultSite(defaults.data) : null };
}

/** One ticket: the conversation (when the viewer may see it), who has it, close and give to someone, history. */
export async function TicketPage({ id, params, searchParams }: { id: "companySupport" | "siteSupport"; params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const page = await commsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t, intlLocale } = await getI18n();
  const { id: ticketId } = await params;
  const query = await searchParams;
  const backHref = safeReturnPath(firstParam(query.from), page.base);
  const backLink = (
    <AreaLink href={backHref} icon="back" variant="secondary" size="md">
      {t("companyComms.support.back")}
    </AreaLink>
  );
  const missing = <MissingItem title={t("companyComms.pages.support")} action={backLink} text={t("support.notFound")} />;
  if (!isObjectId(ticketId)) return missing;

  const details = await pageApi<unknown>("/support/ticket-details", { query: { id: ticketId } });
  if (!details.ok) {
    if (details.error.kind === "message" && (details.error.status === 404 || details.error.status === 400)) return missing;
    return <LoadFailed title={t("companyComms.pages.support")} message={errorText(details.error, t)} action={backLink} />;
  }
  const ticket = toCompanyTicket(details.data);
  if (!ticket) return missing;

  const viewer = {
    id: page.me.id,
    userType: page.me.userType,
    canChatManaged: page.can("supportManagedChat"),
    canSendManaged: page.can("supportManagedSend"),
    canCloseManaged: page.can("supportManagedClose"),
  };
  const hidden = conversationHidden(ticket, viewer);
  const mode = page.panel === "company" ? assignMode(ticket, page.me.userType) : null;
  const allowedMode = mode === "approve" ? (page.can("supportApprove") ? mode : null) : mode === "assign" ? (page.can("supportAssign") ? mode : null) : null;
  const [messages, history, give] = await Promise.all([
    hidden ? Promise.resolve(null) : pageApi<unknown>("/support/chat-list", { query: { ticketId, page: 1, limit: MESSAGES_PER_PAGE } }),
    pageApi<unknown>("/support/escalation-history", { query: { ticketId } }),
    loadGiveChoices(page, ticket, allowedMode),
  ]);
  const initialMessages = messages?.ok
    ? (Array.isArray(messages.data) ? messages.data : []).map(toTicketMessage).filter((entry): entry is TicketMessage => entry !== null)
    : [];
  const meta = messages?.ok ? readMeta(messages.meta, { page: 1, limit: MESSAGES_PER_PAGE }, initialMessages.length) : null;
  const block = companyReplyBlock(ticket, viewer);
  const blockText = block ? t(`companyComms.support.block.${block}` as MessageKey) : undefined;
  const entries = history.ok ? toHistory(history.data) : [];
  const raised = raisedOf(ticket.userType);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={ticket.subject || t("support.noSubject")} description={ticket.ticketNo ? t("support.ticketNo", { number: ticket.ticketNo }) : undefined} action={backLink} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {hidden ? (
            <Section title={t("support.conversation.title")}>
              <p className="text-body text-fg">{t(`companyComms.support.hidden.${hidden}` as MessageKey)}</p>
              {ticket.message ? (
                <p dir="auto" className="mt-3 rounded-control bg-surface-muted p-4 text-body whitespace-pre-wrap break-words text-fg">
                  {ticket.message}
                </p>
              ) : null}
            </Section>
          ) : (
            <FixedTimeZone zone={page.zone}>
              <TicketConversation
                ticketId={ticket.id}
                viewerId={page.me.id}
                initialMessages={initialMessages}
                initialTotal={meta?.total ?? initialMessages.length}
                loadFailed={!messages?.ok}
                block={null}
                blockText={blockText}
                imageBase={page.imageBase}
              />
            </FixedTimeZone>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Section title={t("support.details.title")}>
            <dl className="flex flex-col gap-4">
              <Detail label={t("companyComms.filters.status")}>
                <TicketStatusBadge ticket={ticket} />
              </Detail>
              <Detail label={t("companyComms.support.holderLabel")}>
                <HolderText holder={holderOf(ticket)} />
              </Detail>
              <Detail label={t("companyComms.support.raisedBy")}>
                <bdi>{ticket.raisedBy.name || t("support.unknownPerson")}</bdi>
                {raised ? <span className="block text-caption text-fg-muted">{t(`companyComms.support.raised.${raised}` as MessageKey)}</span> : null}
              </Detail>
              <Detail label={t("companyComms.support.raisedOn")}>{formatDayTime(ticket.createdAt, intlLocale, page.zone)}</Detail>
              {ticket.assignmentNotes ? (
                <Detail label={t("companyComms.support.givenNote")}>
                  <span dir="auto" className="whitespace-pre-wrap">
                    {ticket.assignmentNotes}
                  </span>
                </Detail>
              ) : null}
            </dl>
            <TicketActions ticket={ticket} canClose={canCloseCompanyTicket(ticket, viewer)} give={allowedMode} roles={give.roles} defaults={give.defaults} />
          </Section>
          <Section title={t("support.history.title")}>
            {!history.ok ? (
              <p className="text-body text-fg-muted">{t("support.history.failed")}</p>
            ) : entries.length === 0 ? (
              <p className="text-body text-fg-muted">{t("support.history.none")}</p>
            ) : (
              <ol className="flex flex-col gap-4 border-s-2 border-outline ps-4">
                {entries.map((entry) => (
                  <li key={entry.id} className="flex flex-col gap-1">
                    <span className="text-body font-semibold text-fg">{t(historyWords[entry.action] ?? "support.history.changed")}</span>
                    {entry.by ? <span className="text-label text-fg">{t("support.history.by", { name: entry.by })}</span> : null}
                    {entry.to ? (
                      <span className="text-label text-fg">
                        {entry.toPerson ? t("support.history.toPerson", { team: entry.to, name: entry.toPerson }) : t("support.history.to", { team: entry.to })}
                      </span>
                    ) : null}
                    {entry.notes ? (
                      <span dir="auto" className="text-label whitespace-pre-wrap text-fg-muted">
                        {entry.notes}
                      </span>
                    ) : null}
                    <span className="text-caption text-fg-muted">{formatDayTime(entry.createdAt, intlLocale, page.zone)}</span>
                  </li>
                ))}
              </ol>
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}
