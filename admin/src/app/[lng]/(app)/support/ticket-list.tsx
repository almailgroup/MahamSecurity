"use client";

import { ArrowRight, Inbox, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ExportButtons } from "@/components/comms/export-buttons";
import { TabLinks } from "@/components/comms/tab-links";
import { useRealtimeEvent } from "@/components/realtime/realtime-provider";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/team/list-controls";
import { LocalDateTime } from "@/components/team/local-date-time";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { DateField, Select } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { StatusBadge } from "@/components/ui/status-badge";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import {
  filterValues,
  isFiltered,
  reviewFilters,
  statusFilters,
  whoFilters,
  type ReviewFilter,
  type StatusFilter,
  type Ticket,
  type TicketFilters,
  type WhoFilter,
} from "@/lib/support/tickets";
import { listHref, pageCount, type PageMeta } from "@/lib/team/list-params";
import { exportTickets } from "@/server/actions/support";

import { AssignDialog } from "./assign-dialog";
import { handlerWords, raisedByWords, statusWords } from "./ticket-words";

const whoWords: Record<WhoFilter, MessageKey> = {
  all: "support.who.all",
  owner: "support.who.owner",
  staff: "support.who.staff",
};
const statusFilterWords: Record<StatusFilter, MessageKey> = {
  all: "support.filters.statusAll",
  open: "support.status.open",
  responded: "support.status.responded",
  closed: "support.status.closed",
};
const reviewFilterWords: Record<ReviewFilter, MessageKey> = {
  all: "support.filters.reviewAll",
  pending: "support.handler.notAssigned",
  assigned: "support.handler.subAdmin",
  escalated: "support.handler.escalated",
};

export function TicketList({
  tickets,
  meta,
  filters,
  base,
  can,
}: {
  tickets: Ticket[];
  meta: PageMeta;
  filters: TicketFilters;
  base: string;
  can: { assign: boolean };
}) {
  const { t } = useI18n();
  const router = useRouter();
  const list = useListUrl(filterValues(filters));
  const [assigning, setAssigning] = useState<Ticket | null>(null);
  const filtered = isFiltered(filters);
  const ticketHref = (ticket: Ticket) => `${base}/${ticket.id}?from=${encodeURIComponent(listHref(base, filterValues(filters)))}`;

  // A ticket was raised, answered or closed somewhere else: read the list again.
  useRealtimeEvent("notification", (payload) => {
    const type = Number((payload as { data?: { notificationType?: unknown } } | null)?.data?.notificationType);
    if (!Number.isFinite(type) || [10, 11, 12, 27, 28, 29].includes(type)) router.refresh();
  });

  const actions: [RowAction<Ticket>, RowAction<Ticket>] = [
    {
      label: t("support.open"),
      icon: ArrowRight,
      variant: "secondary",
      accessibleLabel: (ticket) => `${t("support.open")}: ${ticket.subject || ticket.ticketNo}`,
      href: ticketHref,
    },
    {
      label: t("support.assign.button"),
      icon: UserPlus,
      variant: "ghost",
      accessibleLabel: (ticket) => `${t("support.assign.button")}: ${ticket.subject || ticket.ticketNo}`,
      hidden: (ticket) => !can.assign || !ticket.canApprove,
      onClick: (ticket) => setAssigning(ticket),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <TabLinks
        label={t("support.who.label")}
        current={filters.who}
        tabs={whoFilters.map((who) => ({
          id: who,
          label: t(whoWords[who]),
          href: listHref(base, { ...filterValues(filters), who: who === "all" ? "" : who, page: 1 }),
        }))}
      />

      <FilterBar
        label={t("support.filters.label")}
        active={filtered}
        onClear={() => list.go({ who: "", status: "", review: "", from: "", to: "", search: "" })}
        summary={t("support.results", { count: meta.total })}
      >
        <Select
          label={t("support.filters.status")}
          value={filters.status}
          onChange={(event) => list.go({ status: event.target.value === "all" ? "" : event.target.value })}
          options={statusFilters.map((value) => ({ value, label: t(statusFilterWords[value]) }))}
        />
        <Select
          label={t("support.filters.review")}
          value={filters.review}
          onChange={(event) => list.go({ review: event.target.value === "all" ? "" : event.target.value })}
          options={reviewFilters.map((value) => ({ value, label: t(reviewFilterWords[value]) }))}
        />
        <DebouncedSearch
          label={t("support.filters.search")}
          placeholder={t("support.filters.searchPlaceholder")}
          value={filters.search}
          onSearch={(search) => list.go({ search })}
        />
        <DateField
          label={t("support.filters.from")}
          value={filters.from}
          max={filters.to || undefined}
          onChange={(event) => list.go({ from: event.target.value })}
        />
        <DateField
          label={t("support.filters.to")}
          value={filters.to}
          min={filters.from || undefined}
          onChange={(event) => list.go({ to: event.target.value })}
        />
        <PageSizeSelect label={t("support.filters.pageSize")} value={filters.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>

      {meta.total > 0 ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-body text-fg-muted">{t("support.order")}</p>
          <ExportButtons onExport={(format) => exportTickets({ format, filters: filterValues(filters) })} />
        </div>
      ) : null}

      {tickets.length === 0 ? (
        <EmptyState icon={Inbox}>{filtered ? t("support.empty.filtered") : t("support.empty.none")}</EmptyState>
      ) : (
        <div aria-busy={list.pending || undefined} className={list.pending ? "opacity-70 transition-opacity" : undefined}>
          <DataList
            caption={t("pages.support.title")}
            rows={tickets}
            rowKey={(ticket) => ticket.id}
            columns={[
              {
                key: "subject",
                header: t("support.columns.ticket"),
                primary: true,
                cell: (ticket) => (
                  <span className="flex flex-col gap-1">
                    <span dir="auto" className="break-words">
                      {ticket.subject || t("support.noSubject")}
                    </span>
                    {ticket.ticketNo ? (
                      <span className="text-caption font-normal text-fg-muted">{t("support.ticketNo", { number: ticket.ticketNo })}</span>
                    ) : null}
                  </span>
                ),
              },
              {
                key: "raisedBy",
                header: t("support.columns.raisedBy"),
                cell: (ticket) => (
                  <span className="flex flex-col gap-1">
                    <bdi className="break-words">{ticket.raisedBy.name || t("support.unknownPerson")}</bdi>
                    <span className="text-caption text-fg-muted">{t(raisedByWords(ticket.userType))}</span>
                  </span>
                ),
              },
              {
                key: "status",
                header: t("support.columns.status"),
                cell: (ticket) => {
                  const words = statusWords(ticket.status);
                  return (
                    <span className="flex flex-col items-start gap-1">
                      <StatusBadge tone={words.tone}>{t(words.key)}</StatusBadge>
                      <span className="text-caption text-fg-muted">{handlerWords(ticket, t)}</span>
                    </span>
                  );
                },
              },
              {
                key: "created",
                header: t("support.columns.raisedOn"),
                nowrap: true,
                cell: (ticket) => <LocalDateTime value={ticket.createdAt} />,
              },
            ]}
            actions={actions}
          />
        </div>
      )}

      <Pagination page={filters.page} totalPages={pageCount(meta.total, meta.limit)} hrefForPage={list.hrefForPage} />

      <AssignDialog ticket={assigning} onClose={() => setAssigning(null)} />
    </div>
  );
}
