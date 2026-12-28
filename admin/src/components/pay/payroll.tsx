"use client";

import { History, Pencil, Play, Receipt, Wallet } from "lucide-react";
import { useRouter } from "next/navigation";

import { FormProblem } from "@/components/account/form-problem";
import { DetailList } from "@/components/companies/detail-list";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { Button, ButtonLink } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { TextField } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { Status } from "@/components/time/parts";
import { WorkforceSelect } from "@/components/time/scheduling";
import { useI18n } from "@/i18n/client";
import { listHref } from "@/lib/companies/list";
import type { PayrollFilters } from "@/lib/pay/filters";
import { monthText } from "@/lib/pay/labels";
import { bankMissing, type PayrollSetting, type SalaryHistory } from "@/lib/pay/model";
import { wageSchema } from "@/lib/pay/schemas";
import { useServerForm } from "@/lib/use-server-form";
import { saveWages } from "@/server/actions/pay-payroll";

import { Money } from "./parts";

export type PayrollCan = { edit: boolean; history: boolean; payslip: boolean; run: boolean };

/** GET /payroll/payroll-setting/list: everyone's wages and bank details. */
export function PayrollView({
  rows,
  total,
  totalPages,
  filters,
  base,
  can,
}: {
  rows: PayrollSetting[];
  total: number;
  totalPages: number;
  filters: PayrollFilters;
  base: string;
  can: PayrollCan;
}) {
  const { t, intlLocale } = useI18n();
  const current = { workforce: filters.workforce === "employee" ? "" : filters.workforce, search: filters.search, limit: filters.limit, page: filters.page };
  const list = useListUrl(current);
  const filtered = Boolean(filters.search);
  const clear = () => list.go({ search: "" });
  // From this render's filters (the list hook's copy is a render behind).
  const back = encodeURIComponent(listHref(base, current));
  const workforce = filters.workforce === "supervisor" ? "&workforce=supervisor" : "";
  const choices: RowAction<PayrollSetting>[] = [];
  if (can.edit) choices.push({ label: t("pay.payroll.edit"), icon: Pencil, accessibleLabel: (row) => t("pay.payroll.editLabel", { name: row.person.name }), href: (row) => `${base}/${row.id}/edit?from=${back}` });
  if (can.payslip) choices.push({ label: t("pay.payroll.payslip"), icon: Receipt, accessibleLabel: (row) => t("pay.payroll.payslipLabel", { name: row.person.name }), href: (row) => `${base}/payslip/${row.person.id}?from=${back}${workforce}` });
  if (can.history) choices.push({ label: t("pay.payroll.history"), icon: History, accessibleLabel: (row) => t("pay.payroll.historyLabel", { name: row.person.name }), href: (row) => `${base}/history/${row.person.id}?from=${back}` });
  const actions = choices.slice(0, 2) as [RowAction<PayrollSetting>] | [RowAction<PayrollSetting>, RowAction<PayrollSetting>] | [];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("pay.pages.payroll")}
        description={t("pay.payroll.intro")}
        action={
          can.run ? (
            <ButtonLink href={`${base}/run${filters.workforce === "supervisor" ? "?workforce=supervisor" : ""}`} icon={Play}>
              {t("pay.payroll.run")}
            </ButtonLink>
          ) : undefined
        }
      />
      <FilterBar label={t("time.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("time.common.results", { count: total })}>
        <WorkforceSelect value={list.shown.workforce || "employee"} onChange={(next) => list.go({ workforce: next === "employee" ? "" : next })} />
        <DebouncedSearch label={t("pay.payroll.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <PageSizeSelect label={t("time.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {can.history && can.edit && can.payslip ? <p className="text-label text-fg-muted">{t("pay.payroll.historyOnEdit")}</p> : null}
      {rows.length === 0 ? (
        <EmptyState
          icon={Wallet}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : null
          }
        >
          {filtered ? t("pay.payroll.filtered") : t("pay.payroll.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("pay.pages.payroll")}
          actions={actions}
          columns={[
            {
              key: "name",
              header: t("time.common.person"),
              primary: true,
              cell: (row) => (
                <span className="flex min-w-48 flex-col">
                  <bdi>{row.person.name}</bdi>
                  <bdi dir="ltr" className="self-start break-all text-label font-normal text-fg-muted">
                    {row.person.email}
                  </bdi>
                </span>
              ),
            },
            { key: "basic", header: t("pay.payroll.basic"), align: "end", nowrap: true, cell: (row) => <Money value={row.basic} /> },
            { key: "gross", header: t("pay.payroll.gross"), align: "end", nowrap: true, cell: (row) => <Money value={row.gross} /> },
            { key: "net", header: t("pay.payroll.net"), align: "end", nowrap: true, cell: (row) => <Money value={row.net} /> },
            { key: "from", header: t("pay.payroll.effective"), nowrap: true, cell: (row) => monthText(row.effective, intlLocale) || t("time.common.notSet") },
            {
              key: "bank",
              header: t("pay.payroll.bank"),
              cell: (row) => <Status label={bankMissing(row.bank) ? { tone: "pending", key: "pay.payroll.bankMissing" } : { tone: "success", key: "pay.payroll.bankSaved" }} />,
            },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}

/** Wages and bank details of one person (PUT /payroll/payroll-setting/update). */
export function WageForm({ setting, minMonth, back }: { setting: PayrollSetting; minMonth: string; back: string }) {
  const { t, intlLocale } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const form = useServerForm(wageSchema(minMonth));
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => saveWages({ ...values, id: setting.id, personId: setting.person.id, minMonth }),
        (result) => {
          toast.success(result.message ?? t("pay.payroll.saved"));
          router.push(back);
        },
      )}
      className="flex max-w-3xl flex-col gap-8"
    >
      <Section title={t("pay.payroll.wages")} description={t("pay.payroll.wagesHelp")}>
        <div className="flex flex-col gap-5">
          <div className="grid gap-5 sm:grid-cols-3">
            <TextField name="basicWage" label={t("pay.payroll.basicKwd")} inputMode="decimal" dir="ltr" defaultValue={String(setting.basic)} error={form.fieldError("basicWage")} />
            <TextField name="grossWage" label={t("pay.payroll.grossKwd")} inputMode="decimal" dir="ltr" defaultValue={String(setting.gross)} error={form.fieldError("grossWage")} />
            <TextField name="netWage" label={t("pay.payroll.netKwd")} inputMode="decimal" dir="ltr" defaultValue={String(setting.net)} error={form.fieldError("netWage")} />
          </div>
          <TextField
            name="effectedDate"
            type="month"
            label={t("pay.payroll.effective")}
            help={minMonth ? t("pay.payroll.effectiveHelp", { month: monthText(minMonth, intlLocale) }) : undefined}
            min={minMonth || undefined}
            dir="ltr"
            defaultValue={minMonth && (!setting.effective || setting.effective < minMonth) ? minMonth : setting.effective}
            error={form.fieldError("effectedDate")}
          />
          <Notice kind="info">{t("time.common.storedAmount")}</Notice>
        </div>
      </Section>
      <Section title={t("pay.payroll.bankSection")} description={t("pay.payroll.bankHelp")}>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField name="accountNumber" label={t("pay.payroll.accountNumber")} help={t("pay.payroll.accountNumberHelp")} inputMode="numeric" dir="ltr" maxLength={18} defaultValue={setting.bank.accountNumber} error={form.fieldError("accountNumber")} />
          <TextField name="accountHolderName" label={t("pay.payroll.holder")} maxLength={55} defaultValue={setting.bank.holder} error={form.fieldError("accountHolderName")} />
          <TextField name="bankName" label={t("pay.payroll.bankName")} maxLength={55} defaultValue={setting.bank.bankName} error={form.fieldError("bankName")} />
          <TextField name="swiftCode" label={t("pay.payroll.swift")} help={t("pay.payroll.swiftHelp")} dir="ltr" maxLength={16} defaultValue={setting.bank.swift} error={form.fieldError("swiftCode")} />
        </div>
      </Section>
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <ButtonRow>
        <Button type="button" variant="secondary" size="lg" onClick={() => router.push(back)}>
          {t("time.common.cancel")}
        </Button>
        <Button type="submit" size="lg" busy={form.pending}>
          {t("time.common.saveChanges")}
        </Button>
      </ButtonRow>
    </form>
  );
}

/** GET /payroll/payroll-setting/history: the current wages, then each earlier revision. */
export function SalaryHistoryView({ history }: { history: SalaryHistory }) {
  const { t, intlLocale } = useI18n();
  return (
    <div className="flex flex-col gap-8">
      <Section title={t("pay.payroll.person")}>
        <DetailList
          empty={t("time.common.notSet")}
          items={[
            { label: t("time.common.person"), value: history.name },
            { label: t("time.common.email"), value: history.email, ltr: true },
            { label: t("pay.payroll.mobile"), value: history.mobile, ltr: true },
          ]}
        />
      </Section>
      {history.records.length === 0 ? (
        <EmptyState icon={History}>{t("pay.payroll.historyEmpty")}</EmptyState>
      ) : (
        <ol className="flex flex-col gap-4">
          {history.records.map((record, index) => (
            <li key={`${record.effective}-${index}`} className="flex flex-col gap-3 rounded-card border border-outline bg-surface p-4">
              <p className="text-body font-semibold text-fg">
                {record.current ? t("pay.payroll.current") : t("pay.payroll.revision")} · {monthText(record.effective, intlLocale) || t("time.common.notSet")}
              </p>
              <DetailList
                empty={t("time.common.notSet")}
                items={[
                  { label: t("pay.payroll.basic"), value: <Money value={record.basic} /> },
                  { label: t("pay.payroll.gross"), value: <Money value={record.gross} /> },
                  { label: t("pay.payroll.net"), value: <Money value={record.net} /> },
                ]}
              />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
