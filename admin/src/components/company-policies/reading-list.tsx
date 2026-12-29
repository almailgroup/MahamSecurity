"use client";

import { ScrollText } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";

import { AreaLink } from "@/components/companies/area-link";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { StatusBadge } from "@/components/ui/status-badge";
import { useI18n } from "@/i18n/client";
import { listHref } from "@/lib/companies/list";
import { isUnread, policyVersion, readSeen, seenStorageKey, withSeen } from "@/lib/company-policies/policies";
import { formatDay } from "@/lib/time/format";

export type ReadingRow = {
  id: string;
  title: string;
  summary: string;
  createdAt: string;
  updatedAt: string;
  by: string;
  /** Sent or changed in the last 30 days (worked out on the server). */
  recent: boolean;
};

/* The browser's record of opened policies (the server records no reads). ------------------------ */

const CHANGED = "maham-policies-read";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** The opened policies of this account in this browser (none while the page is drawn on the server). */
function useSeen(userId: string) {
  const raw = useSyncExternalStore(
    subscribe,
    () => readStored(seenStorageKey(userId)),
    () => null,
  );
  return { raw, seen: readSeen(raw) };
}

/** Remembers that this account opened this version of the policy (the details page). */
export function MarkPolicyRead({ userId, id, createdAt, updatedAt }: { userId: string; id: string; createdAt: string; updatedAt: string }) {
  useEffect(() => {
    const key = seenStorageKey(userId);
    try {
      window.localStorage.setItem(key, withSeen(readStored(key), id, policyVersion({ createdAt, updatedAt })));
      window.dispatchEvent(new Event(CHANGED));
    } catch {
      // Private windows may refuse storage: the "New" mark then simply stays.
    }
  }, [userId, id, createdAt, updatedAt]);
  return null;
}

/**
 * Policies sent to this person (`type=assigned`, only those that are showing), newest first: a
 * plain reading list with a search (English titles and text, the server's limit), paging and a
 * "New" mark for what was sent or changed lately and not opened here yet.
 */
export function PolicyReadingList({
  rows,
  total,
  totalPages,
  filters,
  base,
  zone,
  view,
  userId,
  site,
}: {
  rows: ReadingRow[];
  total: number;
  totalPages: number;
  filters: { search: string; page: number; limit: number };
  base: string;
  zone: string;
  /** The tab in the address ("assigned" next to "Our policies"), kept on links. */
  view: string;
  userId: string;
  site: boolean;
}) {
  const { t, intlLocale } = useI18n();
  const list = useListUrl({ view, search: filters.search, limit: filters.limit, page: filters.page });
  const { seen } = useSeen(userId);
  const filtered = Boolean(filters.search);
  const from = encodeURIComponent(listHref(base, { view, search: filters.search, limit: filters.limit, page: filters.page }));

  return (
    <div className="flex flex-col gap-6">
      <FilterBar
        label={t("companyComms.filters.label")}
        active={filtered}
        onClear={() => list.go({ search: "" })}
        summary={list.pending ? t("common.loading") : t("companyPolicies.reading.results", { count: total })}
      >
        <DebouncedSearch label={t("companyPolicies.reading.search")} help={t("content.filters.searchHelp")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <PageSizeSelect label={t("companyComms.filters.pageSize")} value={Number(list.shown.limit)} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          action={
            filtered ? (
              <Button variant="secondary" onClick={() => list.go({ search: "" })}>
                {t("common.clearFilters")}
              </Button>
            ) : null
          }
        >
          {filtered ? t("companyPolicies.reading.filtered") : t(site ? "companyPolicies.reading.emptySite" : "companyPolicies.reading.empty")}
        </EmptyState>
      ) : (
        <>
          {rows.some((row) => row.recent) ? <p className="text-caption text-fg-muted">{t("companyPolicies.reading.newHelp")}</p> : null}
          <ul aria-busy={list.pending || undefined} className={list.pending ? "flex flex-col gap-4 opacity-70" : "flex flex-col gap-4"}>
            {rows.map((row) => {
              const unread = isUnread(row, seen);
              const title = row.title || t("content.list.untitled");
              const changed = row.updatedAt && row.updatedAt !== row.createdAt && formatDay(row.updatedAt, intlLocale, zone) !== formatDay(row.createdAt, intlLocale, zone);
              return (
                <li
                  key={row.id}
                  className={
                    unread
                      ? "flex flex-col gap-3 rounded-card border-2 border-info/60 bg-surface p-5 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
                      : "flex flex-col gap-3 rounded-card border border-outline bg-surface p-5 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
                  }
                >
                  <div className="flex min-w-0 flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-heading font-semibold break-words text-fg">
                        <bdi>{title}</bdi>
                      </h2>
                      {unread ? <StatusBadge tone="info">{t("companyPolicies.reading.newMark")}</StatusBadge> : null}
                    </div>
                    <p className="text-caption text-fg-muted">
                      {t("companyPolicies.reading.sent", { date: formatDay(row.createdAt, intlLocale, zone) })}
                      {changed ? ` · ${t("companyPolicies.reading.changed", { date: formatDay(row.updatedAt, intlLocale, zone) })}` : ""}
                      {row.by ? (
                        <>
                          {" · "}
                          {t("companyPolicies.reading.from", { name: "" })}
                          <bdi>{row.by}</bdi>
                        </>
                      ) : null}
                    </p>
                    {row.summary ? (
                      <p className="line-clamp-2 text-body text-fg">
                        <bdi>{row.summary}</bdi>
                      </p>
                    ) : null}
                  </div>
                  <div className="flex-none">
                    <AreaLink
                      href={`${base}/${row.id}?${view ? "view=assigned&" : ""}from=${from}`}
                      icon="forward"
                      variant={unread ? "primary" : "secondary"}
                      size="md"
                      className="w-full sm:w-auto"
                      ariaLabel={t("companyPolicies.reading.readLabel", { name: title })}
                    >
                      {t("companyPolicies.reading.read")}
                    </AreaLink>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}

/** "Our policies" and "Sent to me", for those who may manage the company's policies. */
export function PolicyViewTabs({ view }: { view: "created" | "assigned" }) {
  const { t } = useI18n();
  const list = useListUrl({ view: view === "created" ? "" : view });
  return (
    <SegmentedChoice
      name="view"
      legend={t("companyPolicies.views.label")}
      value={list.shown.view || "created"}
      onValueChange={(value) => list.go({ view: value === "created" ? "" : value })}
      options={[
        { value: "created", label: t("companyPolicies.views.created") },
        { value: "assigned", label: t("companyPolicies.views.assigned") },
      ]}
    />
  );
}
