"use client";

import { Clock, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { DetailList } from "@/components/companies/detail-list";
import { FormDialog } from "@/components/companies/form-dialog";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { useAreaAction } from "@/components/companies/use-area-action";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select, TextArea, TextField } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { StatusBadge } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { ShiftFilters } from "@/lib/time/filters";
import { shiftHours } from "@/lib/time/format";
import type { Option, Shift } from "@/lib/time/model";
import { SHIFT_NAME_MAX, shiftSchema } from "@/lib/time/schemas";
import { useServerForm } from "@/lib/use-server-form";
import { deleteShift, saveShift, setShiftActive } from "@/server/actions/time-setup";

import { SiteFilter } from "./parts";

export type ShiftCan = { add: boolean; edit: boolean; remove: boolean };

export function ActiveStatus({ active }: { active: boolean }) {
  const { t } = useI18n();
  return <StatusBadge tone={active ? "success" : "neutral"}>{active ? t("time.common.on") : t("time.common.off")}</StatusBadge>;
}

/** Shifts: the list (search, site, on or off), one shift opened in a dialog, Add and Edit in one form. */
export function ShiftsView({
  rows,
  total,
  totalPages,
  filters,
  sites,
  can,
  site,
}: {
  rows: Shift[];
  total: number;
  totalPages: number;
  filters: ShiftFilters;
  sites: Option[] | null;
  can: ShiftCan;
  /** Site management: its own site's name (no site filter). */
  site?: string;
}) {
  const { t, intlLocale } = useI18n();
  const list = useListUrl({ search: filters.search, site: filters.site, status: filters.status, limit: filters.limit, page: filters.page });
  const [open, setOpen] = useState<Shift | null>(null);
  const [form, setForm] = useState<Shift | "new" | null>(null);
  const filtered = Boolean(filters.search || filters.site || filters.status);
  const clear = () => list.go({ search: "", site: "", status: "" });

  const actions: [RowAction<Shift>] = [
    { label: t("time.common.open"), accessibleLabel: (row) => t("time.shifts.openLabel", { name: row.name }), onClick: (row) => setOpen(row) },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("time.pages.shifts")}
        description={site ? t("time.shifts.siteIntro", { site }) : t("time.shifts.intro")}
        action={
          can.add ? (
            <Button icon={Plus} onClick={() => setForm("new")}>
              {t("time.shifts.add")}
            </Button>
          ) : null
        }
      />
      <FilterBar label={t("time.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("time.common.results", { count: total })}>
        <DebouncedSearch label={t("time.shifts.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        {site ? null : <SiteFilter sites={sites} value={list.shown.site} onChange={(value) => list.go({ site: value })} />}
        <Select
          label={t("time.filters.status")}
          value={list.shown.status}
          onChange={(event) => list.go({ status: event.target.value as ShiftFilters["status"] })}
          options={[
            { value: "", label: t("time.filters.all") },
            { value: "active", label: t("time.common.on") },
            { value: "off", label: t("time.common.off") },
          ]}
        />
        <PageSizeSelect label={t("time.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>

      {rows.length === 0 ? (
        <EmptyState
          icon={Clock}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : can.add ? (
              <Button icon={Plus} onClick={() => setForm("new")}>
                {t("time.shifts.add")}
              </Button>
            ) : null
          }
        >
          {filtered ? t("time.shifts.filtered") : t("time.shifts.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("time.pages.shifts")}
          actions={actions}
          columns={[
            { key: "name", header: t("time.shifts.name"), primary: true, cell: (row) => <bdi className="break-words">{row.name}</bdi> },
            { key: "site", header: t("time.common.site"), cell: (row) => (row.site?.name ? <bdi>{row.site.name}</bdi> : t("time.common.notSet")) },
            {
              key: "hours",
              header: t("time.shifts.hours"),
              nowrap: true,
              cell: (row) => (
                <span className="flex flex-col">
                  <bdi dir="ltr">{shiftHours(row.start, row.end, intlLocale)}</bdi>
                  {row.overnight ? <span className="text-caption text-fg-muted">{t("time.shifts.overnight")}</span> : null}
                </span>
              ),
            },
            { key: "status", header: t("time.filters.status"), cell: (row) => <ActiveStatus active={row.active} /> },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />

      {open ? (
        <ShiftDetails
          shift={open}
          can={can}
          onClose={() => setOpen(null)}
          onEdit={() => {
            setForm(open);
            setOpen(null);
          }}
        />
      ) : null}
      {form ? (
        <FormDialog open title={form === "new" ? t("time.shifts.addTitle") : t("time.shifts.editTitle", { name: form.name })} onClose={() => setForm(null)}>
          <ShiftForm shift={form === "new" ? null : form} sites={sites} onDone={() => setForm(null)} />
        </FormDialog>
      ) : null}
    </div>
  );
}

function ShiftDetails({ shift, can, onClose, onEdit }: { shift: Shift; can: ShiftCan; onClose: () => void; onEdit: () => void }) {
  const { t, intlLocale } = useI18n();
  const action = useAreaAction();
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <FormDialog open={!confirm} title={shift.name} onClose={onClose}>
        <div className="flex flex-col gap-6">
          <DetailList
            empty={t("time.common.notSet")}
            items={[
              { label: t("time.common.site"), value: shift.site?.name ?? "" },
              { label: t("time.shifts.hours"), value: shiftHours(shift.start, shift.end, intlLocale), ltr: true },
              { label: t("time.shifts.endsNextDay"), value: shift.overnight ? t("time.common.yes") : t("time.common.no") },
              { label: t("time.filters.status"), value: <ActiveStatus active={shift.active} /> },
              { label: t("time.shifts.description"), value: shift.description },
            ]}
          />
          {can.edit || can.remove ? (
            <ButtonRow>
              {can.remove ? (
                <Button variant="danger" icon={Trash2} onClick={() => setConfirm(true)}>
                  {t("time.shifts.delete")}
                </Button>
              ) : null}
              {can.edit ? (
                <Button variant="secondary" busy={action.pending} onClick={() => action.run(() => setShiftActive({ id: shift.id, siteId: shift.siteId, active: !shift.active }), onClose)}>
                  {shift.active ? t("time.shifts.turnOff") : t("time.shifts.turnOn")}
                </Button>
              ) : null}
              {can.edit ? (
                <Button icon={Pencil} onClick={onEdit}>
                  {t("time.shifts.edit")}
                </Button>
              ) : null}
            </ButtonRow>
          ) : null}
        </div>
      </FormDialog>
      <ConfirmDialog
        open={confirm}
        title={t("time.shifts.deleteTitle", { name: shift.name })}
        message={t("time.shifts.deleteMessage")}
        confirmLabel={t("time.shifts.deleteConfirm")}
        cancelLabel={t("time.common.keep")}
        busy={action.pending}
        onCancel={() => setConfirm(false)}
        onConfirm={() => action.run(() => deleteShift({ id: shift.id, name: shift.name }), onClose)}
      />
    </>
  );
}

function ShiftForm({ shift, sites, onDone }: { shift: Shift | null; sites: Option[] | null; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(shiftSchema);
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => saveShift({ ...values, id: shift?.id ?? "" }),
        (result) => {
          toast.success(result.message ?? t("time.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      {shift ? (
        <>
          <input type="hidden" name="siteId" value={shift.siteId} />
          <p className="text-body text-fg">{t("time.shifts.siteFixed", { site: shift.site?.name ?? "" })}</p>
        </>
      ) : (
        <>
          {sites === null ? <Notice kind="error">{t("time.common.sitesFailed")}</Notice> : null}
          <Select name="siteId" label={t("time.common.site")} placeholder={t("time.common.chooseSite")} options={sites ?? []} error={form.fieldError("siteId")} />
        </>
      )}
      <TextField
        name="shiftName"
        label={t("time.shifts.name")}
        help={t("time.shifts.nameHelp", { max: SHIFT_NAME_MAX })}
        maxLength={SHIFT_NAME_MAX}
        defaultValue={shift?.name}
        error={form.fieldError("shiftName")}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField name="startTime" type="time" label={t("time.shifts.start")} defaultValue={shift?.start} error={form.fieldError("startTime")} />
        <TextField name="endTime" type="time" label={t("time.shifts.end")} help={t("time.shifts.endHelp")} defaultValue={shift?.end} error={form.fieldError("endTime")} />
      </div>
      <TextArea name="description" label={t("time.shifts.description")} optional defaultValue={shift?.description} maxLength={1000} />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <ButtonRow>
        <Button type="button" variant="secondary" onClick={onDone}>
          {t("time.common.cancel")}
        </Button>
        <Button type="submit" busy={form.pending}>
          {shift ? t("time.common.saveChanges") : t("time.shifts.add")}
        </Button>
      </ButtonRow>
    </form>
  );
}
