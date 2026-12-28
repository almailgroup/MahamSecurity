"use client";

import { Bell, Mail, Repeat2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { useAreaAction } from "@/components/companies/use-area-action";
import { LocalDateTime } from "@/components/team/local-date-time";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { DateField, Select } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import { pageCount, type PageMeta } from "@/lib/companies/list";
import { AUDIENCES, type Audience, type AudienceScope } from "@/lib/content/audience";
import type { SendFilters } from "@/lib/content/sends";
import { resendNotification } from "@/server/actions/sends";

import { audienceSummary, listWords } from "./audience-text";

export type SendKind = "notification" | "email";

export type SendRow = {
  id: string;
  title: string;
  audience: Audience | null;
  owner: boolean;
  everyone: boolean;
  roles: string[];
  sentAt: string;
  people: number;
  /** Emails only. */
  result?: { sent: number; skipped: number; failed: number };
  /** A company's send: the sites, site supervisors or employees it went to (C6). */
  names?: string[];
};

/** Who it went to, in short words. */
export function useSentTo(scope: AudienceScope = "admin") {
  const { t, intlLocale } = useI18n();
  return (row: Pick<SendRow, "audience" | "owner" | "roles" | "names">) => {
    const summary = audienceSummary(t, intlLocale, row.audience, row.owner, row.roles, scope);
    if (scope === "company" && row.audience !== "company" && row.names?.length) return { ...summary, detail: listWords(row.names, intlLocale) };
    return summary;
  };
}

/** The history of notifications or emails the signed-in person sent, newest first. */
export function SendList({
  kind,
  rows,
  meta,
  filters,
  dateProblem,
  base,
  here,
  canSend,
  scope = "admin",
}: {
  kind: SendKind;
  rows: SendRow[];
  meta: PageMeta;
  filters: SendFilters;
  /** "From" is after "To". */
  dateProblem: boolean;
  base: string;
  here: string;
  canSend: boolean;
  /** "company": the audience in a company's own words (C6). */
  scope?: AudienceScope;
}) {
  const { t } = useI18n();
  const sentTo = useSentTo(scope);
  const list = useListUrl({
    search: filters.search,
    audience: filters.audience,
    from: filters.from,
    to: filters.to,
    limit: filters.limit,
    page: filters.page,
  });
  const action = useAreaAction();
  const [again, setAgain] = useState<SendRow | null>(null);
  const filtered = Boolean(filters.search || filters.audience || filters.from || filters.to);
  const from = `?from=${encodeURIComponent(here)}`;
  const nameOf = (row: SendRow) => row.title || t("sends.list.untitled");

  const actions: RowAction<SendRow>[] = [
    {
      label: t("sends.list.open"),
      accessibleLabel: (row) => t("sends.list.openLabel", { name: nameOf(row) }),
      href: (row) => `${base}/${row.id}${from}`,
    },
  ];
  if (kind === "notification" && canSend) {
    actions.push({
      label: t("sends.list.again"),
      icon: Repeat2,
      variant: "ghost",
      accessibleLabel: (row) => t("sends.list.againLabel", { name: nameOf(row) }),
      onClick: (row) => setAgain(row),
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <FilterBar
        label={t("sends.filters.label")}
        active={filtered}
        onClear={() => list.go({ search: "", audience: "", from: "", to: "" })}
        summary={t(`sends.${kind}.results`, { count: meta.total })}
      >
        <DebouncedSearch
          label={t("sends.filters.search")}
          help={kind === "email" ? t("sends.filters.emailSearchHelp") : t("sends.filters.notificationSearchHelp")}
          value={filters.search}
          onSearch={(search) => list.go({ search })}
        />
        <Select
          label={t("sends.filters.audience")}
          value={list.shown.audience}
          onChange={(event) => list.go({ audience: event.target.value as Audience | "" })}
          options={[
            { value: "", label: t("content.filters.any") },
            ...AUDIENCES.map((audience) => ({ value: audience, label: scope === "company" ? t(`companyComms.audience.${audience}` as MessageKey) : t(`content.audience.${audience}`) })),
          ]}
        />
        <DateField
          label={t("sends.filters.from")}
          value={list.shown.from}
          max={list.shown.to || undefined}
          onChange={(event) => list.go({ from: event.target.value })}
        />
        <DateField
          label={t("sends.filters.to")}
          value={list.shown.to}
          min={list.shown.from || undefined}
          error={dateProblem ? t("sends.filters.dateOrder") : undefined}
          onChange={(event) => list.go({ to: event.target.value })}
        />
        <PageSizeSelect label={t("sends.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      <p className="text-caption text-fg-muted">{t("sends.list.onlyYours")}</p>

      {rows.length === 0 ? (
        <EmptyState icon={kind === "email" ? Mail : Bell}>
          {filtered ? t(`sends.${kind}.emptyFiltered`) : t(`sends.${kind}.emptyAll`)}
        </EmptyState>
      ) : (
        <div aria-busy={list.pending || undefined} className={list.pending ? "opacity-70 transition-opacity" : undefined}>
          <DataList
            caption={t(`sends.${kind}.caption`)}
            rows={rows}
            rowKey={(row) => row.id}
            columns={[
              {
                key: "title",
                header: kind === "email" ? t("sends.list.subject") : t("sends.list.title"),
                primary: true,
                cell: (row) => (
                  <Link href={`${base}/${row.id}${from}`} className="font-semibold underline decoration-2 underline-offset-4 hover:no-underline">
                    <bdi>{nameOf(row)}</bdi>
                  </Link>
                ),
              },
              {
                key: "audience",
                header: t("sends.list.audience"),
                cell: (row) => {
                  const text = sentTo(row);
                  return (
                    <span className="flex flex-col">
                      <span>{text.kind}</span>
                      {text.detail ? (
                        <span className="text-caption text-fg-muted">
                          <bdi>{text.detail}</bdi>
                        </span>
                      ) : null}
                    </span>
                  );
                },
              },
              {
                key: "sent",
                header: t("sends.list.sentAt"),
                nowrap: true,
                cell: (row) => <LocalDateTime value={row.sentAt} />,
              },
              kind === "email"
                ? {
                    key: "result",
                    header: t("sends.list.delivery"),
                    cell: (row: SendRow) => <SendResult result={row.result} />,
                  }
                : {
                    key: "people",
                    header: t("sends.list.people"),
                    nowrap: true,
                    cell: (row: SendRow) => t("sends.counts.people", { count: row.people }),
                  },
            ]}
            actions={actions as [RowAction<SendRow>] | [RowAction<SendRow>, RowAction<SendRow>]}
          />
        </div>
      )}

      <Pagination page={filters.page} totalPages={pageCount(meta.total, meta.limit)} hrefForPage={list.hrefForPage} />

      <ConfirmDialog
        open={again !== null}
        title={t("sends.notification.againTitle", { name: again ? nameOf(again) : "" })}
        message={
          again
            ? `${t("sends.notification.againPeople", { count: again.people })} ${t("sends.notification.againMessage")}`
            : ""
        }
        confirmLabel={t("sends.notification.againConfirm")}
        cancelLabel={t("sends.notification.againCancel")}
        busy={action.pending}
        onCancel={() => setAgain(null)}
        onConfirm={() => again && action.run(() => resendNotification({ id: again.id }), () => setAgain(null))}
      />
    </div>
  );
}

/** "12 sent · 1 skipped · 0 failed". */
export function SendResult({ result }: { result?: { sent: number; skipped: number; failed: number } }) {
  const { t } = useI18n();
  if (!result) return null;
  return (
    <span className="flex flex-col text-caption">
      <span className="font-semibold text-fg">{t("sends.counts.sent", { count: result.sent })}</span>
      {result.skipped > 0 ? <span className="text-fg-muted">{t("sends.counts.skipped", { count: result.skipped })}</span> : null}
      {result.failed > 0 ? <span className="font-semibold text-danger-fg">{t("sends.counts.failed", { count: result.failed })}</span> : null}
    </span>
  );
}
