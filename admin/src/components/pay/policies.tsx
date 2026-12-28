"use client";

import { FileSliders, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { DetailList } from "@/components/companies/detail-list";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { Button, ButtonLink } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Checkbox, DateField, RadioGroup, Select, TextField } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { listHref } from "@/lib/companies/list";
import type { PolicyFilters } from "@/lib/pay/filters";
import { APPLICABLE_FOR, YEAR_TYPES, type LeavePolicy, type LeavePolicyRow } from "@/lib/pay/model";
import { LEAVE_TYPES_MAX, leavePolicySchema, NOTICE_RULES_MAX, POLICY_NAME_MAX } from "@/lib/pay/schemas";
import { formatDay } from "@/lib/time/format";
import { useServerForm } from "@/lib/use-server-form";
import { addLeavePolicy } from "@/server/actions/pay-leave";

import { Status } from "@/components/time/parts";

/** GET /company-leave-policy/company-get-leave-policies. */
export function PoliciesView({
  rows,
  total,
  totalPages,
  filters,
  base,
  canAdd,
  zone,
}: {
  rows: LeavePolicyRow[];
  total: number;
  totalPages: number;
  filters: PolicyFilters;
  base: string;
  canAdd: boolean;
  zone: string;
}) {
  const { t, intlLocale } = useI18n();
  const current = { search: filters.search, yearType: filters.yearType, applicableFor: filters.applicableFor, limit: filters.limit, page: filters.page };
  const list = useListUrl(current);
  const filtered = Boolean(filters.search || filters.yearType || filters.applicableFor);
  const clear = () => list.go({ search: "", yearType: "", applicableFor: "" });
  // From this render's filters (the list hook's copy is a render behind).
  const back = encodeURIComponent(listHref(base, current));
  const actions: [RowAction<LeavePolicyRow>] = [
    { label: t("time.common.open"), accessibleLabel: (row) => t("pay.policies.openLabel", { name: row.name }), href: (row) => `${base}/${row.id}?from=${back}` },
  ];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("pay.pages.leavePolicies")}
        description={t("pay.policies.intro")}
        action={
          canAdd ? (
            <ButtonLink href={`${base}/new?from=${back}`} icon={Plus}>
              {t("pay.policies.add")}
            </ButtonLink>
          ) : undefined
        }
      />
      <FilterBar label={t("time.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("time.common.results", { count: total })}>
        <DebouncedSearch label={t("pay.policies.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <Select
          label={t("pay.policies.yearType")}
          value={list.shown.yearType}
          onChange={(event) => list.go({ yearType: event.target.value as PolicyFilters["yearType"] })}
          options={[{ value: "", label: t("time.filters.all") }, ...YEAR_TYPES.map((value) => ({ value: String(value), label: t(`pay.policies.year.${value}`) }))]}
        />
        <Select
          label={t("pay.policies.appliesTo")}
          value={list.shown.applicableFor}
          onChange={(event) => list.go({ applicableFor: event.target.value as PolicyFilters["applicableFor"] })}
          options={[{ value: "", label: t("time.filters.all") }, ...APPLICABLE_FOR.map((value) => ({ value: String(value), label: t(`pay.policies.for.${value}`) }))]}
        />
        <PageSizeSelect label={t("time.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState
          icon={FileSliders}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : null
          }
        >
          {filtered ? t("pay.policies.filtered") : t("pay.policies.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("pay.pages.leavePolicies")}
          actions={actions}
          columns={[
            { key: "name", header: t("pay.policies.name"), primary: true, cell: (row) => <bdi>{row.name}</bdi> },
            { key: "year", header: t("pay.policies.yearType"), cell: (row) => t(`pay.policies.year.${row.yearType === 2 ? 2 : row.yearType === 3 ? 3 : 1}`) },
            { key: "for", header: t("pay.policies.appliesTo"), cell: (row) => t(`pay.policies.for.${row.applicableFor === 2 ? 2 : row.applicableFor === 3 ? 3 : 1}`) },
            { key: "days", header: t("pay.policies.totalDays"), align: "end", nowrap: true, cell: (row) => t("pay.leave.dayCount", { count: row.totalDays }) },
            { key: "created", header: t("pay.policies.created"), nowrap: true, cell: (row) => formatDay(row.createdAt, intlLocale, zone) },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}

/** One policy and its leave types (read only here; changes to types stay in the old portal for now). */
export function PolicyDetails({ policy, zone }: { policy: LeavePolicy; zone: string }) {
  const { t, intlLocale } = useI18n();
  const year = policy.yearType === 2 ? 2 : policy.yearType === 3 ? 3 : 1;
  const applies = policy.applicableFor === 2 ? 2 : policy.applicableFor === 3 ? 3 : 1;
  return (
    <div className="flex flex-col gap-8">
      <Section title={t("pay.policies.policy")}>
        <DetailList
          empty={t("time.common.notSet")}
          items={[
            { label: t("pay.policies.name"), value: policy.name },
            { label: t("pay.policies.yearType"), value: t(`pay.policies.year.${year}`) },
            ...(year === 2 ? [{ label: t("pay.policies.financialYearStart"), value: formatDay(policy.financialYearStart, intlLocale) }] : []),
            { label: t("pay.policies.appliesTo"), value: t(`pay.policies.for.${applies}`) },
            { label: t("pay.policies.totalDays"), value: t("pay.leave.dayCount", { count: policy.totalDays }) },
            { label: t("pay.policies.created"), value: formatDay(policy.createdAt, intlLocale, zone) },
          ]}
        />
      </Section>
      <Section title={t("pay.policies.types")}>
        {policy.types.length === 0 ? (
          <EmptyState icon={FileSliders}>{t("pay.policies.noTypes")}</EmptyState>
        ) : (
          <DataList
            rows={policy.types}
            rowKey={(row) => row.id || row.code}
            caption={t("pay.policies.types")}
            columns={[
              { key: "name", header: t("pay.policies.typeName"), primary: true, cell: (row) => <bdi>{`${row.name} (${row.code})`}</bdi> },
              { key: "paid", header: t("pay.policies.paid"), cell: (row) => (row.paid ? t("pay.policies.paidYes") : t("pay.policies.paidNo")) },
              { key: "days", header: t("pay.policies.daysPerYear"), align: "end", nowrap: true, cell: (row) => t("pay.leave.dayCount", { count: row.daysPerYear }) },
              { key: "carry", header: t("pay.policies.carry"), align: "end", nowrap: true, cell: (row) => t("pay.leave.dayCount", { count: row.carryForwardDays }) },
              { key: "eligible", header: t("pay.policies.eligible"), align: "end", nowrap: true, cell: (row) => t("pay.leave.dayCount", { count: row.eligibleAfterDays }) },
              { key: "medical", header: t("pay.policies.medical"), cell: (row) => (row.medical ? t("time.common.yes") : t("time.common.no")) },
              {
                key: "notice",
                header: t("pay.policies.notice"),
                cell: (row) =>
                  row.notice && row.noticeRules.length > 0
                    ? row.noticeRules.map((rule) => t("pay.policies.noticeRule", { leave: rule.leaveDays, before: rule.applyBeforeDays })).join(" · ")
                    : t("time.common.no"),
              },
              { key: "status", header: t("time.filters.status"), cell: (row) => <Status label={row.active ? { tone: "success", key: "time.common.on" } : { tone: "neutral", key: "time.common.off" }} /> },
            ]}
          />
        )}
      </Section>
    </div>
  );
}

type TypeDraft = { key: number; notice: boolean; rules: number[] };

/** Add a leave policy with its leave types (POST /company-leave-policy/company-add-leave-policy). */
export function PolicyForm({ back }: { back: string }) {
  const { t } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const next = useRef(1);
  const [yearType, setYearType] = useState("1");
  const [types, setTypes] = useState<TypeDraft[]>([{ key: 0, notice: false, rules: [] }]);
  const shape = useMemo(() => ({ notice: types.map((type) => (type.notice ? type.rules.length : 0)) }), [types]);
  const schema = useMemo(() => leavePolicySchema(shape), [shape]);
  const form = useServerForm(schema);
  const change = (key: number, update: (type: TypeDraft) => TypeDraft) => setTypes((current) => current.map((type) => (type.key === key ? update(type) : type)));
  const newKey = () => {
    next.current += 1;
    return next.current;
  };
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => addLeavePolicy({ shape: shape.notice, values }),
        (result) => {
          toast.success(result.message ?? t("time.common.saved"));
          router.push(back);
        },
      )}
      className="flex max-w-4xl flex-col gap-8"
    >
      <Section title={t("pay.policies.policy")}>
        <div className="flex flex-col gap-5">
          <TextField name="policyName" label={t("pay.policies.name")} help={t("pay.policies.nameHelp", { max: POLICY_NAME_MAX })} maxLength={POLICY_NAME_MAX} error={form.fieldError("policyName")} />
          <RadioGroup
            name="leaveYearType"
            legend={t("pay.policies.yearType")}
            value={yearType}
            onValueChange={setYearType}
            error={form.fieldError("leaveYearType")}
            options={YEAR_TYPES.map((value) => ({ value: String(value), label: t(`pay.policies.year.${value}`), help: t(`pay.policies.yearHelp.${value}`) }))}
          />
          {yearType === "2" ? <DateField name="financialYearStart" label={t("pay.policies.financialYearStart")} error={form.fieldError("financialYearStart")} /> : null}
          <RadioGroup
            name="applicableFor"
            legend={t("pay.policies.appliesTo")}
            defaultValue="1"
            error={form.fieldError("applicableFor")}
            options={APPLICABLE_FOR.map((value) => ({ value: String(value), label: t(`pay.policies.for.${value}`) }))}
          />
        </div>
      </Section>
      {types.map((type, index) => {
        const at = `t${index}`;
        return (
          <Section key={type.key} title={t("pay.policies.typeTitle", { number: index + 1 })}>
            <div className="flex flex-col gap-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <TextField name={`${at}Name`} label={t("pay.policies.typeName")} maxLength={POLICY_NAME_MAX} error={form.fieldError(`${at}Name`)} />
                <TextField name={`${at}Code`} label={t("pay.policies.typeCode")} help={t("pay.policies.typeCodeHelp")} maxLength={10} dir="ltr" autoCapitalize="characters" error={form.fieldError(`${at}Code`)} />
              </div>
              <RadioGroup
                name={`${at}Paid`}
                legend={t("pay.policies.paid")}
                defaultValue="1"
                error={form.fieldError(`${at}Paid`)}
                options={[
                  { value: "1", label: t("pay.policies.paidYes") },
                  { value: "0", label: t("pay.policies.paidNo") },
                ]}
              />
              <div className="grid gap-5 sm:grid-cols-3">
                <TextField name={`${at}Days`} label={t("pay.policies.daysPerYear")} inputMode="numeric" dir="ltr" error={form.fieldError(`${at}Days`)} />
                <TextField name={`${at}Carry`} label={t("pay.policies.carry")} inputMode="numeric" dir="ltr" defaultValue="0" error={form.fieldError(`${at}Carry`)} />
                <TextField name={`${at}Eligible`} label={t("pay.policies.eligible")} inputMode="numeric" dir="ltr" defaultValue="0" error={form.fieldError(`${at}Eligible`)} />
              </div>
              <Checkbox name={`${at}Medical`} label={t("pay.policies.medical")} help={t("pay.policies.medicalHelp")} />
              <Checkbox
                name={`${at}Notice`}
                label={t("pay.policies.notice")}
                help={t("pay.policies.noticeHelp")}
                checked={type.notice}
                onChange={(event) => {
                  const on = event.target.checked;
                  change(type.key, (draft) => ({ ...draft, notice: on, rules: on && draft.rules.length === 0 ? [newKey()] : draft.rules }));
                }}
                error={form.fieldError(`${at}Notice`)}
              />
              {type.notice
                ? type.rules.map((rule, ruleIndex) => (
                    <div key={rule} className="grid items-start gap-5 sm:grid-cols-[1fr_1fr_auto]">
                      <TextField name={`${at}n${ruleIndex}Days`} label={t("pay.policies.noticeLeaveDays")} inputMode="decimal" dir="ltr" error={form.fieldError(`${at}n${ruleIndex}Days`)} />
                      <TextField name={`${at}n${ruleIndex}Before`} label={t("pay.policies.noticeBefore")} inputMode="numeric" dir="ltr" error={form.fieldError(`${at}n${ruleIndex}Before`)} />
                      <Button
                        type="button"
                        variant="ghost"
                        icon={Trash2}
                        className="sm:mt-8"
                        aria-label={t("pay.policies.removeRuleLabel", { number: ruleIndex + 1 })}
                        onClick={() => change(type.key, (draft) => ({ ...draft, rules: draft.rules.filter((entry) => entry !== rule) }))}
                      >
                        {t("pay.policies.removeRule")}
                      </Button>
                    </div>
                  ))
                : null}
              <ButtonRow>
                {type.notice && type.rules.length < NOTICE_RULES_MAX ? (
                  <Button type="button" variant="secondary" icon={Plus} onClick={() => change(type.key, (draft) => ({ ...draft, rules: [...draft.rules, newKey()] }))}>
                    {t("pay.policies.addRule")}
                  </Button>
                ) : null}
                {types.length > 1 ? (
                  <Button type="button" variant="ghost" icon={Trash2} onClick={() => setTypes((current) => current.filter((entry) => entry.key !== type.key))}>
                    {t("pay.policies.removeType", { number: index + 1 })}
                  </Button>
                ) : null}
              </ButtonRow>
            </div>
          </Section>
        );
      })}
      {types.length < LEAVE_TYPES_MAX ? (
        <div>
          <Button type="button" variant="secondary" icon={Plus} onClick={() => setTypes((current) => [...current, { key: newKey(), notice: false, rules: [] }])}>
            {t("pay.policies.addType")}
          </Button>
        </div>
      ) : null}
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <ButtonRow>
        <Button type="button" variant="secondary" size="lg" onClick={() => router.push(back)}>
          {t("time.common.cancel")}
        </Button>
        <Button type="submit" size="lg" busy={form.pending}>
          {t("pay.policies.add")}
        </Button>
      </ButtonRow>
    </form>
  );
}
