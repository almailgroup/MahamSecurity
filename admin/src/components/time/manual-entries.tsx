"use client";

import { Check, FilePenLine, Undo2, X } from "lucide-react";
import { useState } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { DetailList } from "@/components/companies/detail-list";
import { FormDialog } from "@/components/companies/form-dialog";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { RadioGroup, Select, TextArea, TextField } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { formatClock, formatDay, formatDayTime, formatPenalty } from "@/lib/time/format";
import { MANUAL_STATUSES, type ManualFilters } from "@/lib/time/filters";
import { manualActionKey, manualLabel } from "@/lib/time/labels";
import { canRevokeManual, isSimpleManualRequest, MANUAL_STATUS, type ManualEntry, type Option } from "@/lib/time/model";
import { manualApproveSchema, REASON_MAX, reasonSchema } from "@/lib/time/schemas";
import { useServerForm } from "@/lib/use-server-form";
import { approveManual, rejectManual, revokeManual } from "@/server/actions/time-attendance";

import { DateRange, DialogButtons, RevokeDialog, SiteFilter, Status } from "./parts";
import { WorkforceSelect } from "./scheduling";

/** Manual entry requests (GET /attendance/manual/list): asked for by a site or supervisor, decided by the company. */
export function ManualEntriesView({
  rows,
  total,
  totalPages,
  filters,
  sites,
  base,
  site,
}: {
  rows: ManualEntry[];
  total: number;
  totalPages: number;
  filters: ManualFilters;
  sites: Option[] | null;
  base: string;
  site?: string;
}) {
  const { t, intlLocale } = useI18n();
  const list = useListUrl({
    workforce: filters.workforce === "employee" ? "" : filters.workforce,
    status: filters.status,
    search: filters.search,
    site: filters.site,
    from: filters.from,
    to: filters.to,
    limit: filters.limit,
    page: filters.page,
  });
  const filtered = Boolean(filters.status || filters.search || filters.site || filters.from || filters.to);
  const clear = () => list.go({ status: "", search: "", site: "", from: "", to: "" });
  const back = encodeURIComponent(list.hrefForPage(filters.page));
  const actions: [RowAction<ManualEntry>] = [
    { label: t("time.common.open"), accessibleLabel: (row) => t("time.manual.openLabel", { name: row.person.name }), href: (row) => `${base}/${row.id}?from=${back}` },
  ];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("time.pages.manualEntries")} description={site ? t("time.manual.siteIntro", { site }) : t("time.manual.intro")} />
      <FilterBar label={t("time.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("time.common.results", { count: total })}>
        <WorkforceSelect value={list.shown.workforce || "employee"} onChange={(workforce) => list.go({ workforce: workforce === "employee" ? "" : workforce })} />
        <DebouncedSearch label={t("time.manual.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <Select
          label={t("time.filters.status")}
          value={list.shown.status}
          onChange={(event) => list.go({ status: event.target.value as ManualFilters["status"] })}
          options={[{ value: "", label: t("time.filters.all") }, ...MANUAL_STATUSES.map((status) => ({ value: status, label: t(`time.manual.status.${status}`) }))]}
        />
        {site ? null : <SiteFilter sites={sites} value={list.shown.site} onChange={(value) => list.go({ site: value })} />}
        <DateRange from={list.shown.from} to={list.shown.to} fromLabel={t("time.manual.askedFrom")} toLabel={t("time.manual.askedTo")} onChange={(changes) => list.go(changes)} />
        <PageSizeSelect label={t("time.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState
          icon={FilePenLine}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : null
          }
        >
          {filtered ? t("time.manual.filtered") : t("time.manual.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("time.pages.manualEntries")}
          actions={actions}
          columns={[
            { key: "person", header: t("time.common.person"), primary: true, cell: (row) => <bdi>{row.person.name}</bdi> },
            { key: "date", header: t("time.common.day"), nowrap: true, cell: (row) => formatDay(row.date, intlLocale) },
            { key: "site", header: t("time.common.site"), cell: (row) => (row.site?.name ? <bdi>{row.site.name}</bdi> : t("time.common.notSet")) },
            {
              key: "action",
              header: t("time.manual.asked"),
              cell: (row) => {
                const key = manualActionKey(row.action);
                return key ? t(key) : t("time.common.notSet");
              },
            },
            { key: "status", header: t("time.filters.status"), cell: (row) => <Status label={manualLabel(row.status)} /> },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}

export type ManualCan = { decide: boolean; revoke: boolean };

export function ManualEntryDetails({ row, zone, can }: { row: ManualEntry; zone: string; can: ManualCan }) {
  const { t, intlLocale } = useI18n();
  const [dialog, setDialog] = useState<"approve" | "refuse" | "revoke" | null>(null);
  const close = () => setDialog(null);
  const pending = row.status === MANUAL_STATUS.pending;
  const decide = can.decide && pending;
  const revoke = can.revoke && canRevokeManual(row);
  const asked = manualActionKey(row.action);
  const applied = manualActionKey(row.applied.action);
  const hours = (start: string, end: string) => [formatClock(start, intlLocale), formatClock(end, intlLocale)].filter(Boolean).join(" – ");
  return (
    <div className="flex flex-col gap-8">
      <Section title={t("time.manual.request")}>
        <DetailList
          empty={t("time.common.notSet")}
          items={[
            { label: t("time.common.person"), value: row.person.name },
            { label: t("time.common.day"), value: formatDay(row.date, intlLocale) },
            { label: t("time.common.site"), value: row.site?.name ?? "" },
            { label: t("time.common.shift"), value: row.shift ? `${row.shift.name} · ${hours(row.shift.start, row.shift.end)}` : "" },
            { label: t("time.manual.asked"), value: asked ? t(asked) : "" },
            { label: t("time.manual.askedTimes"), value: hours(row.checkIn, row.checkOut), ltr: true },
            { label: t("time.penalty.amount"), value: formatPenalty(row.penalty, intlLocale) },
            { label: t("time.common.reason"), value: row.reason },
            { label: t("time.manual.requestedByLabel"), value: row.requestedBy },
            { label: t("time.manual.askedOn"), value: formatDayTime(row.createdAt, intlLocale, zone) },
            { label: t("time.filters.status"), value: <Status label={manualLabel(row.status)} /> },
          ]}
        />
      </Section>
      {row.sessionIn || row.sessionOut ? (
        <Section title={t("time.manual.session")}>
          <DetailList
            empty={t("time.common.notSet")}
            items={[
              { label: t("time.attendance.checkIn"), value: formatDayTime(row.sessionIn, intlLocale, zone) },
              { label: t("time.attendance.checkOut"), value: formatDayTime(row.sessionOut, intlLocale, zone) },
            ]}
          />
        </Section>
      ) : null}
      {row.status !== MANUAL_STATUS.pending ? (
        <Section title={t("time.manual.decision")}>
          <DetailList
            empty={t("time.common.notSet")}
            items={[
              { label: t("time.manual.applied"), value: applied ? t(applied) : "" },
              { label: t("time.manual.appliedTimes"), value: hours(row.applied.checkIn, row.applied.checkOut), ltr: true },
              { label: t("time.penalty.amount"), value: formatPenalty(row.applied.penalty, intlLocale) },
              { label: t("time.manual.decidedBy"), value: row.appliedBy || row.rejectedBy },
              { label: t("time.manual.refusalReason"), value: row.rejectionReason },
            ]}
          />
        </Section>
      ) : null}
      {decide || revoke ? (
        <ButtonRow>
          {revoke ? (
            <Button variant="secondary" icon={Undo2} onClick={() => setDialog("revoke")}>
              {t("time.revoke.open")}
            </Button>
          ) : null}
          {decide ? (
            <Button variant="danger" icon={X} onClick={() => setDialog("refuse")}>
              {t("time.manual.refuse")}
            </Button>
          ) : null}
          {decide ? (
            <Button icon={Check} onClick={() => setDialog("approve")}>
              {t("time.manual.approve")}
            </Button>
          ) : null}
        </ButtonRow>
      ) : null}
      {dialog === "approve" ? (
        <FormDialog open title={t("time.manual.approveTitle", { name: row.person.name })} onClose={close}>
          <ApproveForm row={row} onDone={close} />
        </FormDialog>
      ) : null}
      {dialog === "refuse" ? (
        <FormDialog open title={t("time.manual.refuseTitle", { name: row.person.name })} onClose={close}>
          <RefuseForm id={row.id} onDone={close} />
        </FormDialog>
      ) : null}
      {revoke ? (
        <RevokeDialog
          open={dialog === "revoke"}
          onClose={close}
          title={t("time.revoke.titleFor", { name: row.person.name })}
          previous={row.previous}
          action={(values) => revokeManual({ ...values, id: row.id })}
        />
      ) : null}
    </div>
  );
}

/** Delete and edit requests are approved as asked; the others pick the outcome, filled in from the request. */
function ApproveForm({ row, onDone }: { row: ManualEntry; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const simple = isSimpleManualRequest(row);
  const form = useServerForm(manualApproveSchema(simple));
  const [outcome, setOutcome] = useState(String(row.action && row.action <= 3 ? row.action : 3));
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => approveManual({ ...values, id: row.id, simple }),
        (result) => {
          toast.success(result.message ?? t("time.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      {simple ? (
        <Notice kind="info">{row.action === 4 ? t("time.manual.approveDelete") : t("time.manual.approveEdit")}</Notice>
      ) : (
        <>
          <RadioGroup
            name="appliedActionType"
            legend={t("time.attendance.outcome")}
            value={outcome}
            onValueChange={setOutcome}
            error={form.fieldError("appliedActionType")}
            options={[
              { value: "2", label: t("time.outcome.halfDay") },
              { value: "1", label: t("time.outcome.penalty") },
              { value: "3", label: t("time.outcome.absent") },
            ]}
          />
          {outcome !== "3" ? (
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField name="appliedCheckInTime" type="time" label={t("time.attendance.checkIn")} defaultValue={row.checkIn || row.shift?.start} error={form.fieldError("appliedCheckInTime")} />
              <TextField name="appliedCheckOutTime" type="time" label={t("time.attendance.checkOut")} defaultValue={row.checkOut || row.shift?.end} error={form.fieldError("appliedCheckOutTime")} />
            </div>
          ) : null}
          {outcome === "1" ? (
            <TextField
              name="appliedPenaltyAmount"
              label={t("time.penalty.amount")}
              help={t("time.penalty.amountHelp")}
              inputMode="decimal"
              dir="ltr"
              defaultValue={row.penalty ? String(row.penalty) : ""}
              error={form.fieldError("appliedPenaltyAmount")}
            />
          ) : null}
        </>
      )}
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("time.common.cancel")} save={t("time.manual.approve")} busy={form.pending} />
    </form>
  );
}

function RefuseForm({ id, onDone }: { id: string; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(reasonSchema);
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => rejectManual({ ...values, id }),
        (result) => {
          toast.success(result.message ?? t("time.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <TextArea name="rejectionReason" label={t("time.common.reason")} help={t("time.common.reasonHelp", { max: REASON_MAX })} maxLength={REASON_MAX} error={form.fieldError("rejectionReason")} />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("time.common.cancel")} save={t("time.manual.refuse")} busy={form.pending} danger />
    </form>
  );
}
