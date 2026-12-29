"use client";

import { Eye, EyeOff, Megaphone, Newspaper, Pencil, ScrollText, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { useAreaAction } from "@/components/companies/use-area-action";
import { LocalDateTime } from "@/components/team/local-date-time";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { StatusBadge } from "@/components/ui/status-badge";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import { pageCount, type PageMeta } from "@/lib/companies/list";
import { AUDIENCES, type Audience, type AudienceScope } from "@/lib/content/audience";
import type { PostFilters, PostKind } from "@/lib/content/posts";
import { deletePost, togglePost } from "@/server/actions/content";

import { audienceSummary } from "./audience-text";

/** What a list row needs (the server picks the title in the page's language and shortens the text). */
export type PostRow = {
  id: string;
  title: string;
  summary: string;
  audience: Audience | null;
  owner: boolean;
  roles: string[];
  active: boolean;
  createdAt: string;
  template: string;
};

const icons = { news: Newspaper, announcements: Megaphone, policies: ScrollText } as const;

export function PostStatus({ active }: { active: boolean }) {
  const { t } = useI18n();
  return <StatusBadge tone={active ? "success" : "neutral"}>{active ? t("content.status.on") : t("content.status.off")}</StatusBadge>;
}

/** News, announcements or policies: newest first, search, who it is for, status, paging. */
export function PostList({
  kind,
  rows,
  meta,
  filters,
  base,
  here,
  canEdit,
  canDelete,
  canStatus,
  scope = "admin",
  confirmHide = false,
}: {
  kind: PostKind;
  rows: PostRow[];
  meta: PageMeta;
  filters: PostFilters;
  base: string;
  here: string;
  canEdit: boolean;
  canDelete: boolean;
  canStatus: boolean;
  /** "company": the audience in a company's own words (C6). */
  scope?: AudienceScope;
  /** Ask before hiding (the Company panel's policies, C8b); showing again needs no question. */
  confirmHide?: boolean;
}) {
  const { t, intlLocale } = useI18n();
  const list = useListUrl({
    search: filters.search,
    audience: filters.audience,
    status: filters.status,
    limit: filters.limit,
    page: filters.page,
  });
  const action = useAreaAction();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<PostRow | null>(null);
  const [hiding, setHiding] = useState<PostRow | null>(null);
  const filtered = Boolean(filters.search || filters.audience || filters.status);
  const from = `?from=${encodeURIComponent(here)}`;
  const nameOf = (row: PostRow) => row.title || t("content.list.untitled");

  const toggle = (row: PostRow) => {
    setBusyId(row.id);
    action.run(() => togglePost({ kind, id: row.id, showing: row.active }), () => setBusyId(null));
  };

  const actions: RowAction<PostRow>[] = [
    canEdit
      ? {
          label: t("content.list.edit"),
          icon: Pencil,
          accessibleLabel: (row) => t("content.list.editLabel", { name: nameOf(row) }),
          href: (row) => `${base}/${row.id}/edit${from}`,
        }
      : {
          label: t("content.list.open"),
          accessibleLabel: (row) => t("content.list.openLabel", { name: nameOf(row) }),
          href: (row) => `${base}/${row.id}${from}`,
        },
  ];
  if (canDelete) {
    actions.push({
      label: t("content.list.delete"),
      icon: Trash2,
      variant: "ghost",
      accessibleLabel: (row) => t("content.list.deleteLabel", { name: nameOf(row) }),
      onClick: (row) => setDeleting(row),
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <FilterBar
        label={t("content.filters.label")}
        active={filtered}
        onClear={() => list.go({ search: "", audience: "", status: "" })}
        summary={t(`content.kinds.${kind}.results`, { count: meta.total })}
      >
        <DebouncedSearch
          label={t("content.filters.search")}
          help={t("content.filters.searchHelp")}
          value={filters.search}
          onSearch={(search) => list.go({ search })}
        />
        <Select
          label={t("content.filters.audience")}
          value={list.shown.audience}
          onChange={(event) => list.go({ audience: event.target.value as Audience | "" })}
          options={[
            { value: "", label: t("content.filters.any") },
            ...AUDIENCES.map((audience) => ({ value: audience, label: scope === "company" ? t(`companyComms.audience.${audience}` as MessageKey) : t(`content.audience.${audience}`) })),
          ]}
        />
        <Select
          label={t("content.filters.status")}
          value={list.shown.status}
          onChange={(event) => list.go({ status: event.target.value as PostFilters["status"] })}
          options={[
            { value: "", label: t("content.filters.any") },
            { value: "on", label: t("content.status.on") },
            { value: "off", label: t("content.status.off") },
          ]}
        />
        <PageSizeSelect label={t("content.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>

      {rows.length === 0 ? (
        <EmptyState icon={icons[kind]}>
          {filtered ? t(`content.kinds.${kind}.emptyFiltered`) : t(`content.kinds.${kind}.emptyAll`)}
        </EmptyState>
      ) : (
        <div aria-busy={list.pending || undefined} className={list.pending ? "opacity-70 transition-opacity" : undefined}>
          <DataList
            caption={t(`content.kinds.${kind}.caption`)}
            rows={rows}
            rowKey={(row) => row.id}
            columns={[
              {
                key: "title",
                header: t("content.list.title"),
                primary: true,
                cell: (row) => (
                  <span className="flex min-w-0 flex-col gap-1">
                    <Link
                      href={`${base}/${row.id}${from}`}
                      className="font-semibold underline decoration-2 underline-offset-4 hover:no-underline"
                    >
                      <bdi>{nameOf(row)}</bdi>
                    </Link>
                    {row.summary ? (
                      <span className="line-clamp-2 text-caption text-fg-muted">
                        <bdi>{row.summary}</bdi>
                      </span>
                    ) : null}
                  </span>
                ),
              },
              {
                key: "audience",
                header: t("content.list.audience"),
                cell: (row) => {
                  const text = audienceSummary(t, intlLocale, row.audience, row.owner, row.roles, scope);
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
              ...(kind === "policies"
                ? [
                    {
                      key: "template",
                      header: t("content.list.template"),
                      cell: (row: PostRow) => (row.template ? <bdi>{row.template}</bdi> : "—"),
                    },
                  ]
                : []),
              {
                key: "status",
                header: t("content.list.status"),
                cell: (row) => (
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <PostStatus active={row.active} />
                    {canStatus ? (
                      <Button
                        variant="ghost"
                        size="md"
                        icon={row.active ? EyeOff : Eye}
                        busy={action.pending && busyId === row.id}
                        aria-label={
                          row.active
                            ? t("content.status.hideLabel", { name: nameOf(row) })
                            : t("content.status.showLabel", { name: nameOf(row) })
                        }
                        onClick={() => (confirmHide && row.active ? setHiding(row) : toggle(row))}
                      >
                        {row.active ? t("content.status.hide") : t("content.status.show")}
                      </Button>
                    ) : null}
                  </span>
                ),
              },
              {
                key: "created",
                header: t("content.list.created"),
                nowrap: true,
                cell: (row) => <LocalDateTime value={row.createdAt} dateOnly />,
              },
            ]}
            actions={actions as [RowAction<PostRow>] | [RowAction<PostRow>, RowAction<PostRow>]}
          />
        </div>
      )}

      <Pagination page={filters.page} totalPages={pageCount(meta.total, meta.limit)} hrefForPage={list.hrefForPage} />

      <ConfirmDialog
        open={deleting !== null}
        title={t(`content.kinds.${kind}.deleteTitle`, { name: deleting ? nameOf(deleting) : "" })}
        message={t(`content.kinds.${kind}.deleteMessage`)}
        confirmLabel={t(`content.kinds.${kind}.deleteConfirm`)}
        cancelLabel={t(`content.kinds.${kind}.deleteCancel`)}
        busy={action.pending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && action.run(() => deletePost({ kind, id: deleting.id }), () => setDeleting(null))}
      />
      {confirmHide ? (
        <ConfirmDialog
          open={hiding !== null}
          title={t("companyPolicies.hide.title", { name: hiding ? nameOf(hiding) : "" })}
          message={t("companyPolicies.hide.message")}
          confirmLabel={t("companyPolicies.hide.confirm")}
          cancelLabel={t("companyPolicies.hide.cancel")}
          busy={action.pending}
          onCancel={() => setHiding(null)}
          onConfirm={() => {
            if (!hiding) return;
            setBusyId(hiding.id);
            action.run(() => togglePost({ kind, id: hiding.id, showing: true }), () => {
              setBusyId(null);
              setHiding(null);
            });
          }}
        />
      ) : null}
    </div>
  );
}
