"use client";

import { MessageSquareHeart, Star } from "lucide-react";
import { useState } from "react";

import { FormDialog } from "@/components/companies/form-dialog";
import { TabLinks } from "@/components/comms/tab-links";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/team/list-controls";
import { LocalDateTime } from "@/components/team/local-date-time";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import { cn } from "@/lib/cn";
import { feedbackViews, ratings, topics, type Feedback, type FeedbackFilters, type FeedbackView } from "@/lib/feedback/feedback";
import { listHref, pageCount, type PageMeta } from "@/lib/team/list-params";
import { isolate } from "@/lib/comms/bidi";

const viewWords: Record<FeedbackView, MessageKey> = {
  subAdmins: "feedback.views.subAdmins",
  companies: "feedback.views.companies",
  sites: "feedback.views.sites",
  guards: "feedback.views.guards",
};
const senderWords: Record<number, MessageKey> = {
  2: "feedback.senders.subAdmin",
  3: "feedback.senders.company",
  4: "feedback.senders.staff",
  5: "feedback.senders.guard",
  6: "feedback.senders.site",
  8: "feedback.senders.supervisor",
};

/** Five stars, filled up to the rating, with the rating's word next to them. */
export function Stars({ rating }: { rating: number }) {
  const { t } = useI18n();
  if (rating < 1) return <span className="text-fg-muted">—</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span aria-hidden="true" className="inline-flex gap-0.5">
        {[1, 2, 3, 4, 5].map((value) => (
          <Star key={value} className={cn("size-4", value <= rating ? "fill-pending text-pending" : "text-outline-strong")} strokeWidth={2} />
        ))}
      </span>
      <span className="text-label font-semibold text-fg whitespace-nowrap">{t(`feedback.ratings.r${rating as 1 | 2 | 3 | 4 | 5}`)}</span>
    </span>
  );
}

export function FeedbackList({ rows, meta, filters, base }: { rows: Feedback[]; meta: PageMeta; filters: FeedbackFilters; base: string }) {
  const { t, locale } = useI18n();
  const values = { from: filters.view === "companies" ? "" : filters.view, topic: filters.topic, rating: filters.rating, search: filters.search, limit: filters.limit, page: filters.page };
  const list = useListUrl(values);
  const [open, setOpen] = useState<Feedback | null>(null);
  const filtered = Boolean(filters.topic || filters.rating || filters.search);
  const topicWord = (topic: number) => t(`feedback.topics.t${topic as 1 | 2 | 3 | 4}`);

  return (
    <div className="flex flex-col gap-6">
      <TabLinks
        label={t("feedback.views.label")}
        current={filters.view}
        tabs={feedbackViews.map((view) => ({
          id: view,
          label: t(viewWords[view]),
          href: listHref(base, { from: view === "companies" ? "" : view, limit: filters.limit }),
        }))}
      />

      <FilterBar
        label={t("feedback.filters.label")}
        active={filtered}
        onClear={() => list.go({ topic: "", rating: "", search: "" })}
        summary={t("feedback.results", { count: meta.total })}
      >
        <Select
          label={t("feedback.filters.topic")}
          value={filters.topic}
          onChange={(event) => list.go({ topic: event.target.value })}
          options={[{ value: "", label: t("feedback.filters.anyTopic") }, ...topics.map((topic) => ({ value: String(topic), label: topicWord(topic) }))]}
        />
        <Select
          label={t("feedback.filters.rating")}
          value={filters.rating}
          onChange={(event) => list.go({ rating: event.target.value })}
          options={[
            { value: "", label: t("feedback.filters.anyRating") },
            ...ratings.map((rating) => ({ value: String(rating), label: t(`feedback.ratings.r${rating}`) })),
          ]}
        />
        <DebouncedSearch
          label={t("feedback.filters.search")}
          placeholder={t("feedback.filters.searchPlaceholder")}
          value={filters.search}
          onSearch={(search) => list.go({ search })}
        />
        <PageSizeSelect label={t("feedback.filters.pageSize")} value={filters.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>

      {rows.length === 0 ? (
        <EmptyState icon={MessageSquareHeart}>
          {filtered ? t("feedback.empty.filtered") : filters.view === "subAdmins" ? t("feedback.empty.subAdmins") : t("feedback.empty.none")}
        </EmptyState>
      ) : (
        <div aria-busy={list.pending || undefined} className={list.pending ? "opacity-70 transition-opacity" : undefined}>
          <DataList
            caption={t(viewWords[filters.view])}
            rows={rows}
            rowKey={(row) => row.id}
            columns={[
              {
                key: "from",
                header: t("feedback.columns.from"),
                primary: true,
                cell: (row) => (
                  <span className="flex flex-col gap-1">
                    <bdi className="break-words">{row.name || t("feedback.unknownSender")}</bdi>
                    {senderWords[row.userType] ? <span className="text-caption font-normal text-fg-muted">{t(senderWords[row.userType]!)}</span> : null}
                  </span>
                ),
              },
              { key: "rating", header: t("feedback.columns.rating"), cell: (row) => <Stars rating={row.rating} /> },
              { key: "topic", header: t("feedback.columns.topic"), cell: (row) => topicWord(row.topic) },
              {
                key: "text",
                header: t("feedback.columns.text"),
                cell: (row) =>
                  row.description ? (
                    <span dir="auto" className="line-clamp-2 block max-w-sm break-words">
                      {row.description}
                    </span>
                  ) : (
                    <span className="text-fg-muted">{t("feedback.noText")}</span>
                  ),
              },
              { key: "sent", header: t("feedback.columns.sent"), nowrap: true, cell: (row) => <LocalDateTime value={row.createdAt} /> },
            ]}
            actions={[
              {
                label: t("feedback.view"),
                variant: "secondary",
                accessibleLabel: (row) => `${t("feedback.view")}: ${row.name}`,
                onClick: (row) => setOpen(row),
              },
            ]}
          />
        </div>
      )}

      <Pagination page={filters.page} totalPages={pageCount(meta.total, meta.limit)} hrefForPage={list.hrefForPage} />

      <FormDialog open={open !== null} title={t("feedback.dialogTitle", { name: isolate(open?.name || t("feedback.unknownSender"), locale) })} onClose={() => setOpen(null)}>
        {open ? (
          <dl className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <dt className="text-label font-medium text-fg-muted">{t("feedback.columns.rating")}</dt>
              <dd>
                <Stars rating={open.rating} />
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-label font-medium text-fg-muted">{t("feedback.columns.topic")}</dt>
              <dd className="text-body text-fg">{topicWord(open.topic)}</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-label font-medium text-fg-muted">{t("feedback.columns.text")}</dt>
              <dd dir="auto" className="text-body whitespace-pre-wrap break-words text-fg">
                {open.description || t("feedback.noText")}
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-label font-medium text-fg-muted">{t("feedback.columns.sent")}</dt>
              <dd className="text-body text-fg">
                <LocalDateTime value={open.createdAt} />
              </dd>
            </div>
          </dl>
        ) : null}
      </FormDialog>
    </div>
  );
}
