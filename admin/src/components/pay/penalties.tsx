"use client";

import { Check, Gavel, Plus, Undo2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { DetailList } from "@/components/companies/detail-list";
import { FormDialog } from "@/components/companies/form-dialog";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { ExportButtons } from "@/components/comms/export-buttons";
import { TabLinks, type TabLink } from "@/components/comms/tab-links";
import { Button, ButtonLink } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { DateField, Select, TextArea, TextField } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { DateRange, DialogButtons, PenaltyFields, Picture, SiteFilter, Status } from "@/components/time/parts";
import { WorkforceSelect } from "@/components/time/scheduling";
import { useI18n } from "@/i18n/client";
import { listHref } from "@/lib/companies/list";
import { errorText } from "@/lib/action-result";
import { formatKwd } from "@/lib/companies/format";
import { PENALTY_STATUSES, type PenaltyFilters } from "@/lib/pay/filters";
import { penaltyLabel } from "@/lib/pay/labels";
import { firstOfLastMonth, PENALTY, type Penalty, type SalaryLimit } from "@/lib/pay/model";
import { COMMENTS_MAX, penaltyReviewSchema, penaltySchema } from "@/lib/pay/schemas";
import { formatDay, formatDayTime } from "@/lib/time/format";
import type { Option, PenaltyOption, Workforce } from "@/lib/time/model";
import { useServerForm } from "@/lib/use-server-form";
import { exportPenalties, issuePenalty, loadPenaltyLimit, reviewPenalty, revokePenalty } from "@/server/actions/pay-penalties";

import { Money, PenaltyRevokeDialog, ReasonDialog } from "./parts";

export type PenaltyCan = { view: boolean; add: boolean; review: boolean };

/** Penalties and task penalties are two views of one page in the Company panel. */
export function PenaltyTabs({ current, penaltiesHref, tasksHref }: { current: "penalties" | "tasks"; penaltiesHref: string; tasksHref: string }) {
  const { t } = useI18n();
  const tabs: TabLink[] = [
    { id: "penalties", label: t("pay.penalties.tab"), href: penaltiesHref },
    { id: "tasks", label: t("pay.taskPenalties.tab"), href: tasksHref },
  ];
  return <TabLinks tabs={tabs} current={current} label={t("pay.penalties.tabsLabel")} />;
}

/** GET /penalties (site management: its own site). */
export function PenaltiesView({
  rows,
  total,
  totalPages,
  filters,
  sites,
  base,
  site,
  can,
  zone,
  tasksHref,
}: {
  rows: Penalty[];
  total: number;
  totalPages: number;
  filters: PenaltyFilters;
  sites: Option[] | null;
  base: string;
  site?: string;
  can: PenaltyCan;
  zone: string;
  tasksHref?: string;
}) {
  const { t, intlLocale } = useI18n();
  const current = {
    workforce: filters.workforce === "employee" ? "" : filters.workforce,
    search: filters.search,
    status: filters.status,
    site: filters.site,
    from: filters.from,
    to: filters.to,
    limit: filters.limit,
    page: filters.page,
  };
  const list = useListUrl(current);
  const filtered = Boolean(filters.search || filters.status || filters.site || filters.from || filters.to);
  const clear = () => list.go({ search: "", status: "", site: "", from: "", to: "" });
  // From this render's filters (the list hook's copy is a render behind).
  const back = encodeURIComponent(listHref(base, current));
  const actions: [RowAction<Penalty>] | [] = can.view
    ? [{ label: t("time.common.open"), accessibleLabel: (row) => t("pay.penalties.openLabel", { name: row.person.name }), href: (row) => `${base}/${row.id}?from=${back}` }]
    : [];
  const exportFilters = {
    workforce: list.shown.workforce,
    search: list.shown.search,
    status: list.shown.status,
    site: list.shown.site,
    from: list.shown.from,
    to: list.shown.to,
  };
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("pay.pages.penalties")}
        description={site ? t("pay.penalties.siteIntro", { site }) : t("pay.penalties.intro")}
        action={
          can.add ? (
            <ButtonLink href={`${base}/new?from=${back}`} icon={Plus}>
              {t("pay.penalties.issue")}
            </ButtonLink>
          ) : undefined
        }
      />
      {tasksHref ? <PenaltyTabs current="penalties" penaltiesHref={base} tasksHref={tasksHref} /> : null}
      <FilterBar label={t("time.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("time.common.results", { count: total })}>
        <WorkforceSelect value={list.shown.workforce || "employee"} onChange={(workforce) => list.go({ workforce: workforce === "employee" ? "" : workforce })} />
        <DebouncedSearch label={t("pay.penalties.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <Select
          label={t("time.filters.status")}
          value={list.shown.status}
          onChange={(event) => list.go({ status: event.target.value as PenaltyFilters["status"] })}
          options={[{ value: "", label: t("time.filters.all") }, ...PENALTY_STATUSES.map((status) => ({ value: status, label: t(`pay.penalties.status.${status}`) }))]}
        />
        {site ? null : <SiteFilter sites={sites} value={list.shown.site} onChange={(value) => list.go({ site: value })} />}
        <DateRange from={list.shown.from} to={list.shown.to} onChange={(changes) => list.go(changes)} />
        <PageSizeSelect label={t("time.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {rows.length > 0 ? <ExportButtons onExport={(format) => exportPenalties({ format, filters: exportFilters })} /> : null}
      {rows.length === 0 ? (
        <EmptyState
          icon={Gavel}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : null
          }
        >
          {filtered ? t("pay.penalties.filtered") : t("pay.penalties.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("pay.pages.penalties")}
          actions={actions}
          columns={[
            { key: "person", header: t("time.common.person"), primary: true, cell: (row) => <bdi>{row.person.name}</bdi> },
            { key: "option", header: t("pay.penalties.option"), cell: (row) => <bdi>{row.option || t("time.common.notSet")}</bdi> },
            { key: "amount", header: t("pay.penalties.amount"), align: "end", nowrap: true, cell: (row) => <Money value={row.amount} /> },
            { key: "date", header: t("time.common.day"), nowrap: true, cell: (row) => formatDay(row.date, intlLocale, zone) },
            { key: "site", header: t("time.common.site"), cell: (row) => (row.site?.name ? <bdi>{row.site.name}</bdi> : t("time.common.notSet")) },
            { key: "status", header: t("time.filters.status"), cell: (row) => <Status label={penaltyLabel(row.status)} /> },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}

/** One penalty, and (Company panel) its review and revoke. */
export function PenaltyDetails({ row, zone, canReview }: { row: Penalty; zone: string; canReview: boolean }) {
  const { t, intlLocale } = useI18n();
  const [dialog, setDialog] = useState<"approve" | "refuse" | "revoke" | null>(null);
  const close = () => setDialog(null);
  const pending = canReview && row.status === PENALTY.pending;
  const revoke = canReview && row.status === PENALTY.approved;
  return (
    <div className="flex flex-col gap-8">
      <Section title={t("pay.penalties.details")}>
        <DetailList
          empty={t("time.common.notSet")}
          items={[
            { label: t("time.common.person"), value: row.person.name },
            { label: t("time.filters.workforce"), value: row.workforce === "supervisor" ? t("time.common.supervisor") : t("time.common.employee") },
            { label: t("time.common.site"), value: row.site?.name ?? "" },
            { label: t("pay.penalties.option"), value: row.option },
            { label: t("pay.penalties.siteAmount"), value: <Money value={row.siteAmount} /> },
            ...(row.companyAmount !== null ? [{ label: t("pay.penalties.companyAmount"), value: <Money value={row.companyAmount} /> }] : []),
            { label: t("time.common.day"), value: formatDay(row.date, intlLocale, zone) },
            { label: t("pay.penalties.comments"), value: row.comments },
            { label: t("pay.penalties.issuedBy"), value: row.createdBy },
            { label: t("pay.penalties.issuedOn"), value: formatDayTime(row.createdAt, intlLocale, zone) },
            { label: t("time.filters.status"), value: <Status label={penaltyLabel(row.status)} /> },
            ...(row.actionBy ? [{ label: t("pay.penalties.decidedBy"), value: row.actionBy }] : []),
            ...(row.actionAt ? [{ label: t("pay.penalties.decidedOn"), value: formatDayTime(row.actionAt, intlLocale, zone) }] : []),
            ...(row.rejectReason ? [{ label: t("pay.penalties.refusalReason"), value: row.rejectReason }] : []),
            ...(row.revokeReason ? [{ label: t("pay.penalties.revokeReason"), value: row.revokeReason }] : []),
          ]}
        />
      </Section>
      {row.pictures.length > 0 ? (
        <Section title={t("pay.penalties.pictures")}>
          <div className="flex flex-wrap gap-4">
            {row.pictures.map((src, index) => (
              <Picture key={src} src={src} label={t("pay.penalties.pictureLabel", { number: index + 1 })} />
            ))}
          </div>
        </Section>
      ) : null}
      {row.dayFinal ? <Notice kind="info">{t("pay.penalties.dayFinalNote")}</Notice> : null}
      {pending || revoke ? (
        <ButtonRow>
          {revoke ? (
            <Button variant="secondary" icon={Undo2} onClick={() => setDialog("revoke")}>
              {t("pay.penalties.revoke")}
            </Button>
          ) : null}
          {pending ? (
            <Button variant="danger" icon={X} onClick={() => setDialog("refuse")}>
              {t("pay.penalties.refuse")}
            </Button>
          ) : null}
          {pending ? (
            <Button icon={Check} onClick={() => setDialog("approve")}>
              {t("pay.penalties.approve")}
            </Button>
          ) : null}
        </ButtonRow>
      ) : null}
      {dialog === "approve" ? (
        <FormDialog open title={t("pay.penalties.approveTitle", { name: row.person.name })} onClose={close}>
          <ApproveForm row={row} onDone={close} />
        </FormDialog>
      ) : null}
      <ReasonDialog
        open={dialog === "refuse"}
        kind="refuse"
        title={t("pay.penalties.refuseTitle", { name: row.person.name })}
        save={t("pay.penalties.refuse")}
        onClose={close}
        action={(reason) => reviewPenalty({ id: row.id, decision: "refuse", rejectReason: reason })}
      />
      <PenaltyRevokeDialog
        open={dialog === "revoke"}
        onClose={close}
        title={t("pay.penalties.revokeTitle", { name: row.person.name })}
        dayFinal={row.dayFinal}
        previous={row.previous}
        action={(values) => revokePenalty({ ...values, id: row.id })}
      />
    </div>
  );
}

function ApproveForm({ row, onDone }: { row: Penalty; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(penaltyReviewSchema);
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => reviewPenalty({ ...values, id: row.id }),
        (result) => {
          toast.success(result.message ?? t("pay.penalties.approved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <input type="hidden" name="decision" value="approve" />
      <p className="text-body text-fg">{t("pay.penalties.approveIntro")}</p>
      <TextField
        name="companyPenaltyAmount"
        label={t("pay.penalties.amountKwd")}
        help={t("pay.penalties.amountHelp")}
        inputMode="decimal"
        dir="ltr"
        defaultValue={String(row.siteAmount)}
        error={form.fieldError("companyPenaltyAmount")}
      />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("time.common.cancel")} save={t("pay.penalties.approve")} busy={form.pending} />
    </form>
  );
}

/**
 * Issue a penalty (POST /penalties). The company's penalties are approved at once; site management's
 * wait for the company. The amount cannot be more than the person's monthly net wage.
 */
export function PenaltyForm({
  people,
  options,
  otherOptions,
  today,
  back,
}: {
  people: Record<Workforce, Option[] | null>;
  options: PenaltyOption[] | null;
  otherOptions: string[];
  today: string;
  back: string;
}) {
  const { t, intlLocale } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const form = useServerForm(penaltySchema(today, otherOptions));
  const [workforce, setWorkforce] = useState<Workforce>("employee");
  const [person, setPerson] = useState("");
  const [date, setDate] = useState(today);
  const [limit, setLimit] = useState<SalaryLimit | null>(null);
  const [limitError, setLimitError] = useState("");
  const [, startLimit] = useTransition();
  useEffect(() => {
    if (!person) return;
    startLimit(async () => {
      const result = await loadPenaltyLimit({ personId: person, date });
      if (result.ok) {
        setLimit(result.data);
        setLimitError("");
      } else {
        setLimit(null);
        setLimitError(errorText(result.error, t));
      }
    });
  }, [person, date, t]);
  const choices = people[workforce];
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => issuePenalty({ ...values, workforce }),
        (result) => {
          toast.success(result.message ?? t("pay.penalties.issued"));
          router.push(back);
        },
      )}
      className="flex max-w-3xl flex-col gap-8"
    >
      <Section title={t("pay.penalties.whoSection")}>
        <div className="flex flex-col gap-5">
          <WorkforceSelect
            value={workforce}
            onChange={(next) => {
              setWorkforce(next);
              setPerson("");
              setLimit(null);
            }}
          />
          {choices === null ? <Notice kind="error">{t("pay.errors.peopleFailed")}</Notice> : null}
          <Select
            name="guardId"
            label={workforce === "supervisor" ? t("time.common.supervisor") : t("time.common.employee")}
            placeholder={t("pay.leave.choosePerson")}
            value={person}
            onChange={(event) => {
              setPerson(event.target.value);
              setLimit(null);
            }}
            options={choices ?? []}
            error={form.fieldError("guardId")}
          />
          {limit ? (
            limit.hasSalary ? (
              <Notice kind="info">{t("pay.penalties.limit", { amount: formatKwd(limit.max, intlLocale) })}</Notice>
            ) : (
              <Notice kind="error">{t("pay.penalties.noSalary")}</Notice>
            )
          ) : null}
          {limitError ? <Notice kind="error">{limitError}</Notice> : null}
        </div>
      </Section>
      <Section title={t("pay.penalties.whatSection")}>
        <div className="flex flex-col gap-5">
          <PenaltyFields options={options} optionName="penaltyOptionId" amountName="penaltyAmount" optionError={form.fieldError("penaltyOptionId")} amountError={form.fieldError("penaltyAmount")} />
          <DateField
            name="date"
            label={t("time.common.day")}
            help={t("pay.penalties.dateHelp", { from: formatDay(firstOfLastMonth(today), intlLocale), to: formatDay(today, intlLocale) })}
            value={date}
            min={firstOfLastMonth(today)}
            max={today}
            onChange={(event) => setDate(event.target.value)}
            error={form.fieldError("date")}
          />
          <TextArea name="comments" label={t("pay.penalties.comments")} help={t("pay.penalties.commentsHelp", { max: COMMENTS_MAX })} maxLength={COMMENTS_MAX} error={form.fieldError("comments")} />
          <Notice kind="info">{t("time.common.storedAmount")}</Notice>
        </div>
      </Section>
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <ButtonRow>
        <Button type="button" variant="secondary" size="lg" onClick={() => router.push(back)}>
          {t("time.common.cancel")}
        </Button>
        <Button type="submit" size="lg" busy={form.pending}>
          {t("pay.penalties.issue")}
        </Button>
      </ButtonRow>
    </form>
  );
}
