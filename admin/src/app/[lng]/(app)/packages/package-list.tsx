"use client";

import { Building2, MapPin, Package as PackageIcon, Trash2, Users } from "lucide-react";
import { useState } from "react";

import { AreaLink } from "@/components/companies/area-link";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { TypedConfirmDialog } from "@/components/companies/typed-confirm-dialog";
import { useAreaAction } from "@/components/companies/use-area-action";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import { formatKwd } from "@/lib/companies/format";
import { pageCount, type ListState, type PageMeta } from "@/lib/companies/list";
import type { Package } from "@/lib/companies/model";
import { deletePackage } from "@/server/actions/packages";

/** A package with how many companies use it (`null`: not known, the person cannot see companies). */
export type PackageCard = Package & { companies: number | null };

export function PackageList({
  cards,
  meta,
  filters,
  base,
  here,
  canAdd,
  canEdit,
  canDelete,
}: {
  cards: PackageCard[];
  meta: PageMeta;
  filters: Pick<ListState, "search" | "page" | "limit">;
  base: string;
  here: string;
  canAdd: boolean;
  canEdit: boolean;
  canDelete: boolean;
}) {
  const { t, intlLocale } = useI18n();
  const list = useListUrl({ search: filters.search, limit: filters.limit, page: filters.page });
  const action = useAreaAction();
  const [deleting, setDeleting] = useState<PackageCard | null>(null);
  const filtered = Boolean(filters.search);
  const from = `?from=${encodeURIComponent(here)}`;

  const remove = () => {
    if (!deleting) return;
    action.run(
      () => deletePackage({ id: deleting.id }),
      () => setDeleting(null),
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <FilterBar
        label={t("packages.filters.label")}
        active={filtered}
        onClear={() => list.go({ search: "" })}
        summary={list.pending ? t("common.loading") : t("packages.results", { count: meta.total })}
      >
        <DebouncedSearch
          label={t("packages.filters.search")}
          help={t("packages.filters.searchHelp")}
          value={filters.search}
          onSearch={(search) => list.go({ search })}
        />
        <PageSizeSelect
          label={t("packages.filters.pageSize")}
          value={list.shown.limit}
          onChange={(limit) => list.go({ limit })}
        />
      </FilterBar>

      {cards.length === 0 ? (
        <EmptyState
          icon={PackageIcon}
          action={
            filtered ? (
              <ButtonLink variant="secondary" size="lg" href={base}>
                {t("common.clearFilters")}
              </ButtonLink>
            ) : canAdd ? (
              <ButtonLink variant="primary" size="lg" href={`${base}/new${from}`}>
                {t("packages.add")}
              </ButtonLink>
            ) : null
          }
        >
          {filtered ? t("packages.empty.filtered", { search: filters.search }) : t("packages.empty.none")}
        </EmptyState>
      ) : (
        <ul aria-label={t("packages.list")} className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {cards.map((card) => {
            const interval = ["1", "2", "3"].includes(String(card.interval))
              ? t(`packages.interval.${card.interval}` as MessageKey)
              : "";
            return (
              <li
                key={card.id}
                className="flex flex-col gap-4 rounded-card border border-outline bg-surface p-5 sm:p-6"
              >
                <div className="flex flex-col gap-1">
                  <h2 className="text-heading font-semibold break-words text-fg">{card.title}</h2>
                  <p className="text-body text-fg">
                    <span className="text-title font-bold" dir="ltr">
                      {formatKwd(card.amount, intlLocale)}
                    </span>
                    {interval ? <span className="ms-2 text-fg-muted">{interval}</span> : null}
                  </p>
                </div>
                <ul className="flex flex-col gap-2 text-body text-fg">
                  <li className="flex items-center gap-2">
                    <Users aria-hidden="true" className="size-5 shrink-0 text-fg-muted" />
                    {t("packages.employees", { count: card.guardLimit })}
                  </li>
                  <li className="flex items-center gap-2">
                    <MapPin aria-hidden="true" className="size-5 shrink-0 text-fg-muted" />
                    {t("packages.sites", { count: card.siteLimit })}
                  </li>
                  {card.companies !== null ? (
                    <li className="flex items-center gap-2">
                      <Building2 aria-hidden="true" className="size-5 shrink-0 text-fg-muted" />
                      {t("packages.inUse", { count: card.companies })}
                    </li>
                  ) : null}
                </ul>
                {canEdit || canDelete ? (
                  <div className="mt-auto flex flex-wrap gap-2 border-t border-outline pt-4">
                    {canEdit ? (
                      <AreaLink
                        href={`${base}/${card.id}/edit${from}`}
                        icon="edit"
                        variant="secondary"
                        size="md"
                        ariaLabel={t("packages.editLabel", { name: card.title })}
                      >
                        {t("common.edit")}
                      </AreaLink>
                    ) : null}
                    {canDelete ? (
                      <Button
                        variant="ghost"
                        size="md"
                        icon={Trash2}
                        aria-label={t("packages.deleteLabel", { name: card.title })}
                        onClick={() => setDeleting(card)}
                      >
                        {t("common.delete")}
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <Pagination
        page={filters.page}
        totalPages={pageCount(meta.total, filters.limit)}
        hrefForPage={list.hrefForPage}
      />

      {deleting && deleting.companies === 0 ? (
        <ConfirmDialog
          open
          title={t("packages.remove.title", { name: deleting.title })}
          message={t("packages.remove.unused")}
          confirmLabel={t("packages.remove.confirm")}
          cancelLabel={t("packages.remove.cancel")}
          busy={action.pending}
          onConfirm={remove}
          onCancel={() => setDeleting(null)}
        />
      ) : null}
      {deleting && deleting.companies !== 0 ? (
        <TypedConfirmDialog
          open
          title={t("packages.remove.title", { name: deleting.title })}
          message={
            deleting.companies === null
              ? t("packages.remove.unknown")
              : t("packages.remove.used", { count: deleting.companies, name: deleting.title })
          }
          name={deleting.title}
          typeLabel={t("packages.remove.typeLabel", { name: deleting.title })}
          mismatch={t("packages.remove.mismatch")}
          confirmLabel={t("packages.remove.confirm")}
          cancelLabel={t("packages.remove.cancel")}
          busy={action.pending}
          onConfirm={remove}
          onCancel={() => setDeleting(null)}
        />
      ) : null}
    </div>
  );
}
