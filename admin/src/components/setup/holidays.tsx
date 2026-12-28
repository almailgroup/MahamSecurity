"use client";

import { CalendarPlus, CalendarX2, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { FormDialog } from "@/components/companies/form-dialog";
import { useListUrl } from "@/components/companies/list-controls";
import { DialogButtons } from "@/components/time/parts";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataList, type DataColumn } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { DateField, Select, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { StatusBadge } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { ActionError } from "@/lib/action-result";
import { firstOpenDay, holidaySchema, HOLIDAY_TITLE_MAX, yearChoices, type Holiday } from "@/lib/setup/holidays";
import { formatDay } from "@/lib/time/format";
import { goToSignIn, useServerForm } from "@/lib/use-server-form";
import { addHoliday, deleteHoliday } from "@/server/actions/setup-settings";

const weekday = (day: string, intlLocale: string) => new Intl.DateTimeFormat(intlLocale, { weekday: "long", timeZone: "UTC" }).format(Date.parse(`${day}T00:00:00Z`));

function AddForm({ today, onDone }: { today: string; onDone: () => void }) {
  const { t, intlLocale } = useI18n();
  const toast = useToast();
  const form = useServerForm(holidaySchema(today));
  const first = firstOpenDay(today);
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => addHoliday(values),
        (result) => {
          toast.success(result.message ?? t("time.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <TextField name="title" label={t("setup.holidays.title")} help={t("setup.holidays.titleHelp")} maxLength={HOLIDAY_TITLE_MAX} autoComplete="off" error={form.fieldError("title")} />
      <DateField name="day" label={t("setup.holidays.day")} help={t("setup.holidays.dayHelp", { first: formatDay(first, intlLocale) })} min={first} defaultValue={first} error={form.fieldError("day")} />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("time.common.cancel")} save={t("setup.holidays.save")} busy={form.pending} />
    </form>
  );
}

/** One year's holidays, in date order; a holiday is added or deleted at once. */
export function HolidaysView({
  holidays,
  year,
  thisYear,
  today,
  zone,
  canEdit,
}: {
  holidays: Holiday[];
  year: number;
  thisYear: number;
  today: string;
  zone: string;
  canEdit: boolean;
}) {
  const { t, intlLocale, locale } = useI18n();
  const toast = useToast();
  const list = useListUrl({ year: year === thisYear ? "" : String(year) });
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Holiday | null>(null);
  const [problem, setProblem] = useState<ActionError | null>(null);
  const [busy, startBusy] = useTransition();
  const remove = () =>
    startBusy(async () => {
      if (!deleting) return;
      setProblem(null);
      const result = await deleteHoliday({ id: deleting.id });
      setDeleting(null);
      if (!result.ok) {
        if (result.error.kind === "signedOut") return goToSignIn(locale);
        return setProblem(result.error);
      }
      toast.success(result.message ?? t("setup.holidays.deleted"));
    });
  const columns: DataColumn<Holiday>[] = [
    {
      key: "day",
      header: t("setup.holidays.day"),
      primary: true,
      cell: (row) => (
        <span className="flex min-w-36 flex-col">
          <span className="whitespace-nowrap">{formatDay(row.day, intlLocale)}</span>
          <span className="text-label font-normal text-fg-muted">{weekday(row.day, intlLocale)}</span>
        </span>
      ),
    },
    {
      key: "title",
      header: t("setup.holidays.title"),
      cell: (row) => (
        <span className="flex flex-wrap items-center gap-2">
          <bdi>{row.title}</bdi>
          {row.day <= today ? <StatusBadge tone="neutral">{t("setup.holidays.past")}</StatusBadge> : null}
        </span>
      ),
    },
  ];
  const shownYear = Number(list.shown.year || thisYear);
  return (
    <div className="flex flex-col gap-6">
      <p className="text-body text-fg-muted">{t("setup.holidays.intro", { zone })}</p>
      {canEdit ? null : <Notice kind="info">{t("setup.holidays.readOnly")}</Notice>}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <Select
          label={t("setup.holidays.year")}
          value={String(shownYear)}
          className="sm:max-w-48"
          onChange={(event) => list.go({ year: Number(event.target.value) === thisYear ? "" : event.target.value })}
          options={yearChoices(thisYear).map((value) => ({ value: String(value), label: String(value) }))}
        />
        {canEdit ? (
          <Button icon={CalendarPlus} size="lg" onClick={() => setAdding(true)}>
            {t("setup.holidays.add")}
          </Button>
        ) : null}
      </div>
      <p className="text-body font-semibold text-fg" aria-live="polite">
        {list.pending ? t("common.loading") : t("setup.holidays.count", { count: holidays.length, year: String(year) })}
      </p>
      <FormProblem problem={problem} />
      {holidays.length === 0 ? (
        <EmptyState icon={CalendarX2}>{t("setup.holidays.empty", { year: String(year) })}</EmptyState>
      ) : (
        <DataList
          rows={holidays}
          rowKey={(row) => row.id}
          caption={t("setup.pages.holidays")}
          columns={columns}
          actions={canEdit ? [{ label: t("common.delete"), icon: Trash2, variant: "ghost", accessibleLabel: (row) => t("setup.holidays.deleteLabel", { title: row.title }), onClick: setDeleting }] : []}
        />
      )}
      <FormDialog open={adding} title={t("setup.holidays.addTitle")} onClose={() => setAdding(false)}>
        {adding ? <AddForm today={today} onDone={() => setAdding(false)} /> : null}
      </FormDialog>
      <ConfirmDialog
        open={deleting !== null}
        title={deleting ? t("setup.holidays.deleteTitle", { title: deleting.title }) : ""}
        message={deleting ? t("setup.holidays.deleteMessage", { title: deleting.title, day: formatDay(deleting.day, intlLocale) }) : ""}
        confirmLabel={t("setup.holidays.deleteConfirm")}
        cancelLabel={t("setup.holidays.keep")}
        busy={busy}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
