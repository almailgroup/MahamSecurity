"use client";

import { Ban, CalendarRange, Trash2 } from "lucide-react";
import { useState } from "react";

import { AreaLink } from "@/components/companies/area-link";
import { DetailList } from "@/components/companies/detail-list";
import { FormDialog } from "@/components/companies/form-dialog";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { useAreaAction } from "@/components/companies/use-area-action";
import { HtmlView } from "@/components/content/html-view";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { useI18n } from "@/i18n/client";
import type { ScheduleFilters } from "@/lib/time/filters";
import { formatDays, htmlLang, shiftHours } from "@/lib/time/format";
import { scheduleLabel } from "@/lib/time/labels";
import type { Option, Schedule } from "@/lib/time/model";
import { cancelSchedule, deleteSchedule } from "@/server/actions/time-scheduling";

import { DateRange, SiteFilter, Status } from "./parts";

export type ScheduleCan = { add: boolean; edit: boolean; remove: boolean };

/** Employees or site supervisors: the two lists the server keeps apart. */
export function WorkforceSelect({ value, onChange }: { value: string; onChange: (value: "employee" | "supervisor") => void }) {
  const { t } = useI18n();
  return (
    <Select
      label={t("time.filters.workforce")}
      value={value}
      onChange={(event) => onChange(event.target.value === "supervisor" ? "supervisor" : "employee")}
      options={[
        { value: "employee", label: t("time.common.employees") },
        { value: "supervisor", label: t("time.common.supervisors") },
      ]}
    />
  );
}

export function SchedulingView({
  rows,
  total,
  totalPages,
  filters,
  sites,
  can,
  base,
  site,
}: {
  rows: Schedule[];
  total: number;
  totalPages: number;
  filters: ScheduleFilters;
  sites: Option[] | null;
  can: ScheduleCan;
  /** This page's address with the language. */
  base: string;
  site?: string;
}) {
  const { t, intlLocale } = useI18n();
  const list = useListUrl({
    workforce: filters.workforce === "employee" ? "" : filters.workforce,
    search: filters.search,
    site: filters.site,
    status: filters.status,
    from: filters.from,
    to: filters.to,
    limit: filters.limit,
    page: filters.page,
  });
  const [open, setOpen] = useState<Schedule | null>(null);
  const filtered = Boolean(filters.search || filters.site || filters.status || filters.from || filters.to);
  const clear = () => list.go({ search: "", site: "", status: "", from: "", to: "" });
  const supervisor = filters.workforce === "supervisor";
  const actions: [RowAction<Schedule>] = [
    { label: t("time.common.open"), accessibleLabel: (row) => t("time.scheduling.openLabel", { name: row.person.name }), onClick: (row) => setOpen(row) },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("time.pages.scheduling")}
        description={site ? t("time.scheduling.siteIntro", { site }) : t("time.scheduling.intro")}
        action={
          can.add || can.edit ? (
            <div className="flex flex-wrap gap-3">
              {can.edit ? (
                <AreaLink href={`${base}/change-period`} variant="secondary" icon="edit">
                  {t("time.changePeriod.open")}
                </AreaLink>
              ) : null}
              {can.add ? (
                <AreaLink href={`${base}/new`} icon="add">
                  {t("time.scheduling.add")}
                </AreaLink>
              ) : null}
            </div>
          ) : null
        }
      />
      <FilterBar label={t("time.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("time.common.results", { count: total })}>
        <WorkforceSelect value={list.shown.workforce || "employee"} onChange={(workforce) => list.go({ workforce: workforce === "employee" ? "" : workforce })} />
        <DebouncedSearch label={t("time.scheduling.search")} help={t("time.scheduling.searchHelp")} value={filters.search} onSearch={(search) => list.go({ search })} />
        {site ? null : <SiteFilter sites={sites} value={list.shown.site} onChange={(value) => list.go({ site: value })} />}
        {site ? null : (
          <Select
            label={t("time.filters.status")}
            value={list.shown.status}
            onChange={(event) => list.go({ status: event.target.value as ScheduleFilters["status"] })}
            options={[
              { value: "", label: t("time.filters.all") },
              { value: "active", label: t("time.scheduling.notCancelled") },
              { value: "cancelled", label: t("time.scheduling.state.cancelled") },
            ]}
          />
        )}
        <DateRange
          from={list.shown.from}
          to={list.shown.to}
          fromLabel={t("time.scheduling.startsFrom")}
          toLabel={t("time.scheduling.startsBy")}
          onChange={(changes) => list.go(changes)}
        />
        <PageSizeSelect label={t("time.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>

      {rows.length === 0 ? (
        <EmptyState
          icon={CalendarRange}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : can.add ? (
              <AreaLink href={`${base}/new`} icon="add">
                {t("time.scheduling.add")}
              </AreaLink>
            ) : null
          }
        >
          {filtered ? t("time.scheduling.filtered") : supervisor ? t("time.scheduling.emptySupervisors") : t("time.scheduling.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("time.pages.scheduling")}
          actions={actions}
          columns={[
            {
              key: "person",
              header: supervisor ? t("time.common.supervisor") : t("time.common.employee"),
              primary: true,
              cell: (row) => <bdi className="break-words">{row.person.name || t("time.common.notSet")}</bdi>,
            },
            { key: "site", header: t("time.common.site"), cell: (row) => (row.site?.name ? <bdi>{row.site.name}</bdi> : t("time.common.notSet")) },
            {
              key: "shift",
              header: t("time.common.shift"),
              cell: (row) =>
                row.shift ? (
                  <span className="flex flex-col">
                    <bdi>{row.shift.name}</bdi>
                    <bdi dir="ltr" className="text-caption text-fg-muted">
                      {shiftHours(row.shift.start, row.shift.end, intlLocale)}
                    </bdi>
                  </span>
                ) : (
                  t("time.common.notSet")
                ),
            },
            { key: "days", header: t("time.scheduling.days"), cell: (row) => formatDays(row.from, row.to, intlLocale) },
            { key: "state", header: t("time.filters.status"), cell: (row) => <Status label={scheduleLabel(row.state)} /> },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
      {open ? <ScheduleDetails row={open} can={can} base={base} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}

function ScheduleDetails({ row, can, base, onClose }: { row: Schedule; can: ScheduleCan; base: string; onClose: () => void }) {
  const { t, intlLocale } = useI18n();
  const action = useAreaAction();
  const [confirm, setConfirm] = useState<"cancel" | "delete" | null>(null);
  // Cancel: a schedule that is not cancelled and has not ended. Delete: only before its first day (the server's rule).
  const cancellable = can.edit && (row.state === "upcoming" || row.state === "running");
  const deletable = can.remove && row.state === "upcoming";
  const editable = can.edit && (row.state === "upcoming" || row.state === "running");
  const editHref = `${base}/${row.id}/edit?person=${row.person.id}${row.workforce === "supervisor" ? "&workforce=supervisor" : ""}`;
  return (
    <>
      <FormDialog open={!confirm} title={row.person.name || t("time.pages.scheduling")} onClose={onClose}>
        <div className="flex flex-col gap-6">
          <DetailList
            empty={t("time.common.notSet")}
            items={[
              { label: row.workforce === "supervisor" ? t("time.common.supervisor") : t("time.common.employee"), value: row.person.name },
              { label: t("time.common.email"), value: row.person.email, ltr: true },
              { label: t("time.common.site"), value: row.site?.name ?? "" },
              { label: t("time.common.shift"), value: row.shift ? `${row.shift.name} · ${shiftHours(row.shift.start, row.shift.end, intlLocale)}` : "" },
              { label: t("time.scheduling.days"), value: formatDays(row.from, row.to, intlLocale) },
              { label: t("time.filters.status"), value: <Status label={scheduleLabel(row.state)} /> },
            ]}
          />
          <section className="flex flex-col gap-3">
            <h3 className="text-h4 font-semibold text-fg">{t("time.scheduling.instructions")}</h3>
            {row.instructions.length === 0 ? (
              <p className="text-body text-fg-muted">{t("time.scheduling.noInstructions")}</p>
            ) : (
              row.instructions.map((entry) => (
                <div key={entry.id} className="flex flex-col gap-2 rounded-card border border-outline p-4">
                  <bdi className="text-body font-semibold text-fg">{entry.title}</bdi>
                  {entry.description ? <HtmlView html={entry.description} lang={htmlLang(entry.description)} /> : null}
                </div>
              ))
            )}
          </section>
          {cancellable || deletable || editable ? (
            <ButtonRow>
              {deletable ? (
                <Button variant="danger" icon={Trash2} onClick={() => setConfirm("delete")}>
                  {t("time.scheduling.delete")}
                </Button>
              ) : null}
              {cancellable ? (
                <Button variant="secondary" icon={Ban} onClick={() => setConfirm("cancel")}>
                  {t("time.scheduling.cancel")}
                </Button>
              ) : null}
              {editable ? (
                <AreaLink href={editHref} icon="edit">
                  {t("time.scheduling.edit")}
                </AreaLink>
              ) : null}
            </ButtonRow>
          ) : null}
        </div>
      </FormDialog>
      <ConfirmDialog
        open={confirm === "cancel"}
        title={t("time.scheduling.cancelTitle", { name: row.person.name })}
        message={t("time.scheduling.cancelMessage", { days: formatDays(row.from, row.to, intlLocale) })}
        confirmLabel={t("time.scheduling.cancelConfirm")}
        cancelLabel={t("time.common.keep")}
        busy={action.pending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => action.run(() => cancelSchedule({ id: row.id }), onClose)}
      />
      <ConfirmDialog
        open={confirm === "delete"}
        title={t("time.scheduling.deleteTitle", { name: row.person.name })}
        message={t("time.scheduling.deleteMessage")}
        confirmLabel={t("time.scheduling.deleteConfirm")}
        cancelLabel={t("time.common.keep")}
        busy={action.pending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => action.run(() => deleteSchedule({ id: row.id }), onClose)}
      />
    </>
  );
}

