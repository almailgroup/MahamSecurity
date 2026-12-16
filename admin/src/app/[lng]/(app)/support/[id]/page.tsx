import { SearchX } from "lucide-react";

import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { LocalDateTime } from "@/components/team/local-date-time";
import { RetryError } from "@/components/team/retry-error";
import { TeamLink } from "@/components/team/team-link";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { canAccess, isOwner } from "@/config/access";
import { supportAccess } from "@/config/comms-access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import type { MessageKey } from "@/i18n/types";
import { canCloseTicket, replyBlock, toHistory, toTicket, toTicketMessage, type TicketMessage } from "@/lib/support/tickets";
import { first, isObjectId, readMeta, safeReturnPath, type SearchParams } from "@/lib/team/list-params";
import { pageApi } from "@/server/api/client";
import { requireAccess } from "@/server/auth";
import { getServerSettings } from "@/server/settings";

import { handlerWords, raisedByWords, statusWords } from "../ticket-words";
import { TicketActions } from "./ticket-actions";
import { TicketConversation } from "./ticket-conversation";

export const generateMetadata = pageMetadata("support");

const MESSAGES_PER_PAGE = 30;

const historyWords: Record<string, MessageKey> = {
  TICKET_CREATED: "support.history.created",
  APPROVED: "support.history.approved",
  ASSIGNED: "support.history.assigned",
  REASSIGNED: "support.history.reassigned",
  ESCALATED: "support.history.escalated",
  CLOSED: "support.history.closed",
};

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-label font-medium text-fg-muted">{label}</dt>
      <dd className="text-body break-words text-fg">{children}</dd>
    </div>
  );
}

/**
 * One support ticket: who raised it and who has it now, the conversation (with the reply box when
 * the server would accept a reply), Close and Give to a team, and the ticket's history.
 */
export default async function TicketPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const access = await requireAccess(supportAccess.list);
  if (!access.allowed) return <NoAccess />;
  const { id } = await params;
  const { t, locale } = await getI18n();
  const base = localizePath(locale, "/support") as `/${string}`;
  const backHref = safeReturnPath(first((await searchParams).from), base);
  const back = (
    <div className="mb-4">
      <TeamLink href={backHref} icon="back" variant="ghost" size="md">
        {t("support.back")}
      </TeamLink>
    </div>
  );
  const notFound = (
    <>
      {back}
      <EmptyState icon={SearchX}>{t("support.notFound")}</EmptyState>
    </>
  );
  if (!isObjectId(id)) return notFound;

  const viewer = access.viewer;
  const canChat = canAccess(viewer, supportAccess.chat);
  const [details, messages, history] = await Promise.all([
    pageApi<unknown>("/support/ticket-details", { query: { id } }),
    canChat ? pageApi<unknown>("/support/chat-list", { query: { ticketId: id, page: 1, limit: MESSAGES_PER_PAGE } }) : null,
    pageApi<unknown>("/support/escalation-history", { query: { ticketId: id } }),
  ]);
  if (!details.ok) {
    if (details.error.kind === "message" && (details.error.status === 404 || details.error.status === 400)) return notFound;
    return (
      <>
        {back}
        <RetryError>{t("support.loadOneFailed")}</RetryError>
      </>
    );
  }
  const ticket = toTicket(details.data);
  if (!ticket) return notFound;

  const owner = isOwner(viewer);
  const abilities = {
    isOwner: owner,
    canSend: canAccess(viewer, supportAccess.send),
    canClose: canAccess(viewer, supportAccess.close),
  };
  const block = replyBlock(ticket, abilities);
  const status = statusWords(ticket.status);
  const initialMessages = messages?.ok
    ? (Array.isArray(messages.data) ? messages.data : []).map(toTicketMessage).filter((entry): entry is TicketMessage => entry !== null)
    : [];
  const messagesMeta = messages?.ok ? readMeta(messages.meta, { page: 1, limit: MESSAGES_PER_PAGE }, initialMessages.length) : null;
  const entries = history.ok ? toHistory(history.data) : [];
  const imageBase = getServerSettings().imageBaseUrl;

  return (
    <>
      {back}
      <PageHeader
        title={ticket.subject || t("support.noSubject")}
        description={ticket.ticketNo ? t("support.ticketNo", { number: ticket.ticketNo }) : undefined}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-6 lg:order-1">
          {canChat ? (
            <TicketConversation
              ticketId={ticket.id}
              viewerId={access.session.user.id}
              initialMessages={initialMessages}
              initialTotal={messagesMeta?.total ?? initialMessages.length}
              loadFailed={!messages?.ok}
              block={block}
              imageBase={imageBase}
            />
          ) : (
            <Section title={t("support.conversation.title")}>
              <p className="text-body text-fg">{t("support.conversation.noPermission")}</p>
            </Section>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-6 lg:order-2">
          <Section title={t("support.details.title")}>
            <dl className="flex flex-col gap-4">
              <Detail label={t("support.columns.status")}>
                <span className="flex flex-col items-start gap-1">
                  <StatusBadge tone={status.tone}>{t(status.key)}</StatusBadge>
                </span>
              </Detail>
              <Detail label={t("support.details.handler")}>{handlerWords(ticket, t)}</Detail>
              <Detail label={t("support.columns.raisedBy")}>
                <bdi>{ticket.raisedBy.name || t("support.unknownPerson")}</bdi>
                <span className="block text-caption text-fg-muted">{t(raisedByWords(ticket.userType))}</span>
              </Detail>
              <Detail label={t("support.columns.raisedOn")}>
                <LocalDateTime value={ticket.createdAt} />
              </Detail>
              {ticket.assignmentNotes ? (
                <Detail label={t("support.details.notes")}>
                  <span dir="auto" className="whitespace-pre-wrap">
                    {ticket.assignmentNotes}
                  </span>
                </Detail>
              ) : null}
              {ticket.escalatedAt ? (
                <Detail label={t("support.details.escalatedAt")}>
                  <LocalDateTime value={ticket.escalatedAt} />
                </Detail>
              ) : null}
            </dl>
            <TicketActions
              ticket={ticket}
              canAssign={canAccess(viewer, supportAccess.assign) && ticket.canApprove}
              canClose={canCloseTicket(ticket, abilities)}
            />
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
                    <span className="text-body font-semibold text-fg">
                      {t(historyWords[entry.action] ?? "support.history.changed")}
                    </span>
                    {entry.by ? (
                      <span className="text-label text-fg">
                        {t("support.history.by", { name: entry.by })}
                      </span>
                    ) : null}
                    {entry.to ? (
                      <span className="text-label text-fg">
                        {entry.toPerson
                          ? t("support.history.toPerson", { team: entry.to, name: entry.toPerson })
                          : t("support.history.to", { team: entry.to })}
                      </span>
                    ) : null}
                    {entry.notes ? (
                      <span dir="auto" className="text-label whitespace-pre-wrap text-fg-muted">
                        {entry.notes}
                      </span>
                    ) : null}
                    <span className="text-caption text-fg-muted">
                      <LocalDateTime value={entry.createdAt} />
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Section>
        </div>
      </div>
    </>
  );
}
