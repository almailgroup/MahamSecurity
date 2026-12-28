"use client";

import { Check, ClipboardCheck, Undo2, X } from "lucide-react";
import { useState } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { DetailList } from "@/components/companies/detail-list";
import { FormDialog } from "@/components/companies/form-dialog";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { useAreaAction } from "@/components/companies/use-area-action";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { RadioGroup, Select, TextArea } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { formatDay, formatDayTime, formatPenalty, formatTime } from "@/lib/time/format";
import { APPROVAL_STATUSES, type ApprovalFilters } from "@/lib/time/filters";
import { approvalLabel, rejectActionKey } from "@/lib/time/labels";
import { canDecideApproval, canRevokeApproval, type Approval, type PenaltyOption } from "@/lib/time/model";
import { approvalRejectSchema, REASON_MAX } from "@/lib/time/schemas";
import { useServerForm } from "@/lib/use-server-form";
import { approveApproval, rejectApproval, revokeApproval } from "@/server/actions/time-attendance";

import { DateRange, DialogButtons, PenaltyFields, Picture, RevokeDialog, Status } from "./parts";
import { WorkforceSelect } from "./scheduling";

const typeKey = (type: number) => (type === 2 ? "time.approvals.early" : "time.approvals.late");

/** Late check-ins and early check-outs waiting for a decision (GET /attendance/approval/list). */
export function ApprovalsView({
  rows,
  total,
  totalPages,
  filters,
  base,
  zone,
  site,
}: {
  rows: Approval[];
  total: number;
  totalPages: number;
  filters: ApprovalFilters;
  base: string;
  zone: string;
  site?: string;
}) {
  const { t, intlLocale } = useI18n();
  const list = useListUrl({
    workforce: filters.workforce === "employee" ? "" : filters.workforce,
    status: filters.status,
    type: filters.type,
    search: filters.search,
    from: filters.from,
    to: filters.to,
    limit: filters.limit,
    page: filters.page,
  });
  const filtered = Boolean(filters.status || filters.type || filters.search || filters.from || filters.to);
  const clear = () => list.go({ status: "", type: "", search: "", from: "", to: "" });
  const back = encodeURIComponent(list.hrefForPage(filters.page));
  const actions: [RowAction<Approval>] = [
    { label: t("time.common.open"), accessibleLabel: (row) => t("time.approvals.openLabel", { name: row.person.name }), href: (row) => `${base}/${row.id}?from=${back}` },
  ];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("time.pages.approvals")} description={site ? t("time.approvals.siteIntro", { site }) : t("time.approvals.intro")} />
      <FilterBar label={t("time.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("time.common.results", { count: total })}>
        <WorkforceSelect value={list.shown.workforce || "employee"} onChange={(workforce) => list.go({ workforce: workforce === "employee" ? "" : workforce })} />
        <DebouncedSearch label={t("time.approvals.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <Select
          label={site ? t("time.approvals.siteStep") : t("time.approvals.companyStep")}
          value={list.shown.status}
          onChange={(event) => list.go({ status: event.target.value as ApprovalFilters["status"] })}
          options={[{ value: "", label: t("time.filters.all") }, ...APPROVAL_STATUSES.map((status) => ({ value: status, label: t(`time.status.${status}`) }))]}
        />
        <Select
          label={t("time.approvals.type")}
          value={list.shown.type}
          onChange={(event) => list.go({ type: event.target.value as ApprovalFilters["type"] })}
          options={[
            { value: "", label: t("time.filters.all") },
            { value: "late", label: t("time.approvals.late") },
            { value: "early", label: t("time.approvals.early") },
          ]}
        />
        <DateRange from={list.shown.from} to={list.shown.to} onChange={(changes) => list.go(changes)} />
        <PageSizeSelect label={t("time.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : null
          }
        >
          {filtered ? t("time.approvals.filtered") : t("time.approvals.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("time.pages.approvals")}
          actions={actions}
          columns={[
            { key: "person", header: t("time.common.person"), primary: true, cell: (row) => <bdi>{row.person.name}</bdi> },
            { key: "type", header: t("time.approvals.type"), cell: (row) => t(typeKey(row.type)) },
            {
              key: "time",
              header: t("time.approvals.when"),
              cell: (row) => (
                <span className="flex flex-col">
                  <span>{formatDay(row.actual || row.createdAt, intlLocale, zone)}</span>
                  <span className="text-caption text-fg-muted">
                    {t("time.approvals.actualVsShift", { actual: formatTime(row.actual, intlLocale, zone), scheduled: formatTime(row.scheduled, intlLocale, zone) })}
                  </span>
                </span>
              ),
            },
            { key: "site", header: t("time.approvals.siteStep"), cell: (row) => <Status label={approvalLabel(row.siteStatus)} /> },
            { key: "company", header: t("time.approvals.companyStep"), cell: (row) => <Status label={approvalLabel(row.companyStatus)} /> },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}

export type ApprovalCan = { decide: boolean; revoke: boolean };

export function ApprovalDetails({ row, zone, can, penalties }: { row: Approval; zone: string; can: ApprovalCan; penalties: PenaltyOption[] | null }) {
  const { t, intlLocale } = useI18n();
  const action = useAreaAction();
  const [dialog, setDialog] = useState<"refuse" | "revoke" | null>(null);
  const close = () => setDialog(null);
  const decide = can.decide && canDecideApproval(row);
  const revoke = can.revoke && canRevokeApproval(row);
  const outcome = rejectActionKey(row.rejectionAction);
  return (
    <div className="flex flex-col gap-8">
      <Section title={t(typeKey(row.type))}>
        <DetailList
          empty={t("time.common.notSet")}
          items={[
            { label: row.person.workforce === "supervisor" ? t("time.common.supervisor") : t("time.common.employee"), value: row.person.name },
            { label: t("time.common.email"), value: row.person.email, ltr: true },
            { label: t("time.approvals.shiftTime"), value: formatDayTime(row.scheduled, intlLocale, zone) },
            { label: t("time.approvals.actualTime"), value: formatDayTime(row.actual, intlLocale, zone) },
            { label: t("time.approvals.minutes"), value: row.minutes === null ? "" : t("time.approvals.minutesValue", { minutes: row.minutes }) },
            { label: t("time.approvals.grace"), value: row.graceMinutes === null ? "" : t("time.approvals.minutesValue", { minutes: row.graceMinutes }) },
            { label: t("time.approvals.siteStep"), value: <Status label={approvalLabel(row.siteStatus)} /> },
            { label: t("time.approvals.companyStep"), value: <Status label={approvalLabel(row.companyStatus)} /> },
            { label: t("time.approvals.siteBy"), value: row.siteBy },
            { label: t("time.approvals.companyBy"), value: row.companyBy || row.rejectedBy },
            { label: t("time.attendance.outcome"), value: outcome ? `${t(outcome)}${row.penaltyAmount ? ` · ${formatPenalty(row.penaltyAmount, intlLocale)}` : ""}` : "" },
            { label: t("time.common.reason"), value: row.rejectionReason },
            ...(row.penaltyRevoked ? [{ label: t("time.revoke.title"), value: t("time.revoke.revoked") }] : []),
          ]}
        />
      </Section>
      <Section title={t("time.approvals.selfies")}>
        <div className="flex flex-wrap gap-4">
          <Picture src={row.inSelfie} label={t("time.approvals.inSelfie")} />
          {row.checkOut ? <Picture src={row.outSelfie} label={t("time.approvals.outSelfie")} /> : null}
        </div>
      </Section>
      {!decide && can.decide && row.companyStatus === 1 ? <p className="text-body text-fg-muted">{t("time.approvals.waitingForSite")}</p> : null}
      {decide || revoke ? (
        <ButtonRow>
          {revoke ? (
            <Button variant="secondary" icon={Undo2} onClick={() => setDialog("revoke")}>
              {t("time.revoke.open")}
            </Button>
          ) : null}
          {decide ? (
            <Button variant="danger" icon={X} onClick={() => setDialog("refuse")}>
              {t("time.approvals.refuse")}
            </Button>
          ) : null}
          {decide ? (
            <Button icon={Check} busy={action.pending} onClick={() => action.run(() => approveApproval({ id: row.id }))}>
              {t("time.approvals.approve")}
            </Button>
          ) : null}
        </ButtonRow>
      ) : null}
      {dialog === "refuse" ? (
        <FormDialog open title={t("time.approvals.refuseTitle", { name: row.person.name })} onClose={close}>
          <RefuseForm id={row.id} penalties={penalties} onDone={close} />
        </FormDialog>
      ) : null}
      {revoke ? (
        <RevokeDialog
          open={dialog === "revoke"}
          onClose={close}
          title={t("time.revoke.titleFor", { name: row.person.name })}
          previous={row.previous}
          action={(values) => revokeApproval({ ...values, id: row.id })}
        />
      ) : null}
    </div>
  );
}

function RefuseForm({ id, penalties, onDone }: { id: string; penalties: PenaltyOption[] | null; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(approvalRejectSchema);
  const [outcome, setOutcome] = useState("1");
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => rejectApproval({ ...values, id }),
        (result) => {
          toast.success(result.message ?? t("time.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <RadioGroup
        name="rejectionActionType"
        legend={t("time.approvals.refuseOutcome")}
        value={outcome}
        onValueChange={setOutcome}
        error={form.fieldError("rejectionActionType")}
        options={[
          { value: "1", label: t("time.outcome.absent") },
          { value: "2", label: t("time.outcome.halfDay") },
          { value: "3", label: t("time.outcome.penalty") },
        ]}
      />
      {outcome === "3" ? (
        <PenaltyFields options={penalties} optionName="penaltyOptionId" amountName="penaltyAmount" optionError={form.fieldError("penaltyOptionId")} amountError={form.fieldError("penaltyAmount")} />
      ) : null}
      <TextArea name="rejectionReason" label={t("time.common.reason")} help={t("time.common.reasonHelp", { max: REASON_MAX })} maxLength={REASON_MAX} error={form.fieldError("rejectionReason")} />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("time.common.cancel")} save={t("time.approvals.refuse")} busy={form.pending} danger />
    </form>
  );
}
