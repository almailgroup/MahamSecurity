"use client";

import { Megaphone, Newspaper } from "lucide-react";
import { useRouter } from "next/navigation";

import { AreaLink } from "@/components/companies/area-link";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { useFreshOnReturn } from "@/components/realtime/fresh-on-return";
import { useRealtimeEvent } from "@/components/realtime/realtime-provider";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import { formatDay } from "@/lib/time/format";

export type PostCard = { id: string; title: string; summary: string; createdAt: string; by: string };

type CardKind = "news" | "announcements";

/** "Sent by us" and "Sent to us" for those who may manage this kind. */
export function PostViewTabs({ kind, view }: { kind: CardKind; view: "created" | "assigned" }) {
  const { t } = useI18n();
  const list = useListUrl({ view: view === "created" ? "" : view });
  return (
    <SegmentedChoice
      name="view"
      legend={t("companyComms.posts.viewLabel")}
      value={list.shown.view || "created"}
      onValueChange={(value) => list.go({ view: value === "created" ? "" : value })}
      options={[
        { value: "created", label: t(`companyComms.posts.${kind}.created` as MessageKey) },
        { value: "assigned", label: t(`companyComms.posts.${kind}.assigned` as MessageKey) },
      ]}
    />
  );
}

/**
 * What was sent to this person (`type=assigned`): read-only cards, newest first, with a search
 * (English titles, the server's limit) and paging. A change made by the sender shows straight away.
 */
export function AssignedPosts({
  kind,
  rows,
  total,
  totalPages,
  filters,
  base,
  zone,
  view,
}: {
  kind: CardKind;
  rows: PostCard[];
  total: number;
  totalPages: number;
  filters: { search: string; page: number; limit: number };
  base: string;
  zone: string;
  /** The tab in the address, kept on links. */
  view: string;
}) {
  const { t, intlLocale } = useI18n();
  const router = useRouter();
  useFreshOnReturn(rows);
  const list = useListUrl({ view, search: filters.search, limit: filters.limit, page: filters.page });
  useRealtimeEvent(kind === "news" ? "newsUpdate" : "announcementUpdate", () => router.refresh());
  const filtered = Boolean(filters.search);
  const Icon = kind === "news" ? Newspaper : Megaphone;
  const from = encodeURIComponent(`${base}?${new URLSearchParams({ ...(view ? { view } : {}), ...(filters.search ? { search: filters.search } : {}) }).toString()}`);
  return (
    <div className="flex flex-col gap-6">
      <FilterBar label={t("companyComms.filters.label")} active={filtered} onClear={() => list.go({ search: "" })} summary={list.pending ? t("common.loading") : t(`companyComms.posts.${kind}.results` as MessageKey, { count: total })}>
        <DebouncedSearch label={t("companyComms.posts.search")} help={t("content.filters.searchHelp")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <PageSizeSelect label={t("companyComms.filters.pageSize")} value={Number(list.shown.limit)} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState
          icon={Icon}
          action={
            filtered ? (
              <Button variant="secondary" onClick={() => list.go({ search: "" })}>
                {t("common.clearFilters")}
              </Button>
            ) : null
          }
        >
          {filtered ? t(`companyComms.posts.${kind}.filtered` as MessageKey) : t(`companyComms.posts.${kind}.emptyAssigned` as MessageKey)}
        </EmptyState>
      ) : (
        <ul aria-busy={list.pending || undefined} className={list.pending ? "grid gap-4 opacity-70 md:grid-cols-2" : "grid gap-4 md:grid-cols-2"}>
          {rows.map((row) => (
            <li key={row.id} className="flex flex-col gap-3 rounded-card border border-outline bg-surface p-5">
              <p className="text-caption text-fg-muted">
                {formatDay(row.createdAt, intlLocale, zone)}
                {row.by ? (
                  <>
                    {" · "}
                    <bdi>{row.by}</bdi>
                  </>
                ) : null}
              </p>
              <h2 className="text-heading font-semibold break-words text-fg">
                <bdi>{row.title || t("content.list.untitled")}</bdi>
              </h2>
              {row.summary ? (
                <p className="line-clamp-3 text-body text-fg">
                  <bdi>{row.summary}</bdi>
                </p>
              ) : null}
              <div className="mt-auto">
                <AreaLink href={`${base}/${row.id}?view=assigned&from=${from}`} icon="forward" variant="secondary" size="md" ariaLabel={`${t("companyComms.posts.read")}: ${row.title}`}>
                  {t("companyComms.posts.read")}
                </AreaLink>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}

