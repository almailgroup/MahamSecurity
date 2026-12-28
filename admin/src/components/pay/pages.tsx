import { FileQuestion } from "lucide-react";
import type { ReactNode } from "react";

import { AreaLink } from "@/components/companies/area-link";
import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { listOf, LoadFailed } from "@/components/time/page-parts";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { firstParam, isObjectId, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import {
  leaveQuery,
  optionQuery,
  payrollQuery,
  penaltyQuery,
  policyQuery,
  readLeaveFilters,
  readOptionFilters,
  readPayrollFilters,
  readPayslipMonth,
  readPenaltyFilters,
  readPolicyFilters,
  readRunFilters,
  readTaskPenaltyFilters,
  runQuery,
  taskPenaltyQuery,
} from "@/lib/pay/filters";
import {
  canEditLeave,
  LEAVE,
  PENALTY,
  toLeave,
  toLeavePolicy,
  toLeavePolicyRow,
  toMonthStatuses,
  toPayrollSetting,
  toPayrollSummary,
  toPayslip,
  toPenalty,
  toPenaltyOptionRow,
  toRunRow,
  toSalaryHistory,
  toTaskPenalty,
} from "@/lib/pay/model";
import { monthText } from "@/lib/pay/labels";
import { formatDay, formatDays } from "@/lib/time/format";
import { readWorkforce, WORKFORCE_TYPE } from "@/lib/time/model";
import { str } from "@/lib/time/read";
import { pageApi } from "@/server/api/client";
import { countOf, loadBothWorkforces, loadPenaltyChoices } from "@/server/pay/load";
import { payPage, type PayPage } from "@/server/pay/page";
import { loadSiteOptions } from "@/server/time/load";

import { LeaveDetails, LeaveListView, type LeaveCan } from "./leave";
import { LeaveForm } from "./leave-form";
import { PayrollView, SalaryHistoryView, WageForm } from "./payroll";
import { PayrollRunView } from "./payroll-run";
import { MonthChooser, PayslipView } from "./payslip";
import { PenaltiesView, PenaltyDetails, PenaltyForm } from "./penalties";
import { PenaltyOptionsView, TaskPenaltiesView } from "./penalty-lists";
import { PoliciesView, PolicyDetails, PolicyForm } from "./policies";

type Props = { searchParams: Promise<SearchParams> };
type DetailProps = Props & { params: Promise<{ id: string }> };

const noAccess = (page: PayPage) => <PanelNoAccess panel={page.panel} missing={page.missing} />;

/** "Back" to where the person came from (only inside `base`), and the not-found state of a details page. */
function frame(page: PayPage, query: SearchParams, title: string, backLabel: string, base = page.base) {
  const back = safeReturnPath(firstParam(query.from), base);
  const link = (
    <AreaLink href={back} icon="back" variant="secondary" size="md">
      {backLabel}
    </AreaLink>
  );
  return { back, link, notFound: (text: string) => <Missing title={title} link={link} text={text} /> };
}

function Missing({ title, link, text }: { title: string; link: ReactNode; text: string }) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={title} action={link} />
      <EmptyState icon={FileQuestion}>{text}</EmptyState>
    </div>
  );
}

const leaveCan = (page: PayPage): LeaveCan => ({
  view: page.can("leaveView"),
  decide: page.can("leaveDecide"),
  apply: page.can("leaveApply"),
  edit: page.can("leaveEdit"),
  cancel: page.can("leaveCancel"),
});

/* Leave ---------------------------------------------------------------------------------------- */

export async function LeavePage({ id, searchParams }: Props & { id: "companyLeave" | "siteLeave" }) {
  const page = await payPage(id);
  if (!page.allowed) return noAccess(page);
  const { t } = await getI18n();
  const filters = readLeaveFilters(await searchParams);
  const company = page.panel === "company";
  const [result, sites] = await Promise.all([
    pageApi<unknown>(company ? "/leave/leave-list" : "/leave/get-site-leave-list", { query: leaveQuery(filters, page.panel) }),
    company ? loadSiteOptions() : Promise.resolve(null),
  ]);
  if (!result.ok) return <LoadFailed title={t("pay.pages.leave")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, (row) => toLeave(row, page.zone, page.imageBase));
  return (
    <LeaveListView
      rows={rows}
      total={total}
      totalPages={totalPages}
      filters={filters}
      sites={sites}
      base={page.base}
      site={company ? undefined : page.session.user.name}
      can={leaveCan(page)}
    />
  );
}

async function loadLeave(page: PayPage, leaveId: string) {
  if (!isObjectId(leaveId)) return null;
  const result = await pageApi<unknown>(`/leave/leave-details/${leaveId}`);
  if (!result.ok) return result.error.kind === "message" ? null : result;
  const row = toLeave(result.data, page.zone, page.imageBase);
  return row.id ? row : null;
}

/** GET /leave/leave-details/:id. */
export async function LeaveDetailPage({ id, params, searchParams }: DetailProps & { id: "companyLeave" | "siteLeave" }) {
  const page = await payPage(id, "leaveView");
  if (!page.allowed) return noAccess(page);
  const { t, intlLocale } = await getI18n();
  const { id: leaveId } = await params;
  const view = frame(page, await searchParams, t("pay.leave.detailTitle"), t("pay.leave.back"));
  const row = await loadLeave(page, leaveId);
  if (!row) return view.notFound(t("pay.leave.notFound"));
  if ("ok" in row) return <LoadFailed title={t("pay.leave.detailTitle")} message={errorText(row.error, t)} action={view.link} />;
  const can = page.panel === "site" ? { view: true, decide: false, apply: false, edit: false, cancel: false } : leaveCan(page);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={row.person.name || t("pay.leave.detailTitle")} description={formatDays(row.from, row.to, intlLocale)} action={view.link} />
      <LeaveDetails row={row} zone={page.zone} today={page.today} can={can} editHref={`${page.base}/${row.id}/edit?from=${encodeURIComponent(`${page.base}/${row.id}`)}`} />
    </div>
  );
}

/** File leave for someone (POST /leave/apply-leave). */
export async function LeaveNewPage({ searchParams }: Props) {
  const page = await payPage("companyLeaveNew");
  if (!page.allowed) return noAccess(page);
  const { t, locale } = await getI18n();
  const view = frame(page, await searchParams, t("pay.pages.leaveNew"), t("pay.leave.back"), localizePath(locale, "/company/leave"));
  const people = await loadBothWorkforces();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("pay.pages.leaveNew")} description={t("pay.leave.newIntro")} action={view.link} />
      <LeaveForm people={people} today={page.today} back={view.back} />
    </div>
  );
}

/** Change a request (the same POST with its id). */
export async function LeaveEditPage({ params, searchParams }: DetailProps) {
  const page = await payPage("companyLeave", "leaveEdit");
  if (!page.allowed) return noAccess(page);
  const { t } = await getI18n();
  const { id: leaveId } = await params;
  const view = frame(page, await searchParams, t("pay.leave.editTitle"), t("pay.leave.back"));
  const row = await loadLeave(page, leaveId);
  if (!row) return view.notFound(t("pay.leave.notFound"));
  if ("ok" in row) return <LoadFailed title={t("pay.leave.editTitle")} message={errorText(row.error, t)} action={view.link} />;
  if (!canEditLeave(row)) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t("pay.leave.editTitle")} action={view.link} />
        <Notice kind="info">{t("pay.leave.cannotEdit")}</Notice>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("pay.leave.editTitle")} description={row.person.name} action={view.link} />
      <LeaveForm people={{ employee: [], supervisor: [] }} row={row} today={page.today} back={view.back} />
    </div>
  );
}

/* Leave policies ------------------------------------------------------------------------------- */

export async function LeavePoliciesPage({ searchParams }: Props) {
  const page = await payPage("companyLeavePolicies");
  if (!page.allowed) return noAccess(page);
  const { t } = await getI18n();
  const filters = readPolicyFilters(await searchParams);
  const result = await pageApi<unknown>("/company-leave-policy/company-get-leave-policies", { query: policyQuery(filters) });
  if (!result.ok) return <LoadFailed title={t("pay.pages.leavePolicies")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, toLeavePolicyRow);
  return <PoliciesView rows={rows} total={total} totalPages={totalPages} filters={filters} base={page.base} canAdd={page.can("leavePolicyAdd")} zone={page.zone} />;
}

export async function LeavePolicyDetailPage({ params, searchParams }: DetailProps) {
  const page = await payPage("companyLeavePolicies");
  if (!page.allowed) return noAccess(page);
  const { t } = await getI18n();
  const { id: policyId } = await params;
  const view = frame(page, await searchParams, t("pay.policies.detailTitle"), t("pay.policies.back"));
  if (!isObjectId(policyId)) return view.notFound(t("pay.policies.notFound"));
  const result = await pageApi<unknown>("/company-leave-policy/company-get-leave-policies", { query: { policyId } });
  if (!result.ok) {
    if (result.error.kind === "message") return view.notFound(t("pay.policies.notFound"));
    return <LoadFailed title={t("pay.policies.detailTitle")} message={errorText(result.error, t)} action={view.link} />;
  }
  const policy = toLeavePolicy(result.data, page.zone);
  if (!policy.id && !policy.name) return view.notFound(t("pay.policies.notFound"));
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={policy.name || t("pay.policies.detailTitle")} action={view.link} />
      <PolicyDetails policy={policy} zone={page.zone} />
    </div>
  );
}

export async function LeavePolicyNewPage({ searchParams }: Props) {
  const page = await payPage("companyLeavePolicyNew");
  if (!page.allowed) return noAccess(page);
  const { t, locale } = await getI18n();
  const view = frame(page, await searchParams, t("pay.pages.leavePolicyNew"), t("pay.policies.back"), localizePath(locale, "/company/leave-policies"));
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("pay.pages.leavePolicyNew")} description={t("pay.policies.newIntro")} action={view.link} />
      <PolicyForm back={view.back} />
    </div>
  );
}

/* Payroll -------------------------------------------------------------------------------------- */

export async function PayrollPage({ searchParams }: Props) {
  const page = await payPage("companyPayroll");
  if (!page.allowed) return noAccess(page);
  const { t } = await getI18n();
  const filters = readPayrollFilters(await searchParams);
  const result = await pageApi<unknown>("/payroll/payroll-setting/list", { query: payrollQuery(filters) });
  if (!result.ok) return <LoadFailed title={t("pay.pages.payroll")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, toPayrollSetting);
  const can = { edit: page.can("payrollEdit"), history: page.can("payrollHistory"), payslip: page.can("payslip"), run: page.can("payrollRun") };
  return <PayrollView rows={rows} total={total} totalPages={totalPages} filters={filters} base={page.base} can={can} />;
}

/** GET /payroll/payroll-setting/get and /date-limit/:guardId, then PUT /update. */
export async function WageEditPage({ params, searchParams }: DetailProps) {
  const page = await payPage("companyPayroll", "payrollEdit");
  if (!page.allowed) return noAccess(page);
  const { t } = await getI18n();
  const { id: settingId } = await params;
  const view = frame(page, await searchParams, t("pay.payroll.editTitle"), t("pay.payroll.back"));
  if (!isObjectId(settingId)) return view.notFound(t("pay.payroll.notFound"));
  const result = await pageApi<unknown>("/payroll/payroll-setting/get", { query: { payrollSettingId: settingId } });
  if (!result.ok) {
    if (result.error.kind === "message") return view.notFound(t("pay.payroll.notFound"));
    return <LoadFailed title={t("pay.payroll.editTitle")} message={errorText(result.error, t)} action={view.link} />;
  }
  const setting = toPayrollSetting(result.data);
  if (!setting.id) return view.notFound(t("pay.payroll.notFound"));
  const limit = isObjectId(setting.person.id) ? await pageApi<unknown>(`/payroll/payroll-setting/date-limit/${setting.person.id}`) : null;
  const minDate = limit?.ok ? str((limit.data as Record<string, unknown> | null)?.minDate) : "";
  const minMonth = /^\d{4}-\d{2}$/.test(minDate) ? minDate : "";
  const history = page.can("payrollHistory") ? `${localizePath(page.lang, "/company/payroll/history")}/${setting.person.id}?from=${encodeURIComponent(view.back)}` : "";
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("pay.payroll.editTitle")}
        description={setting.person.name}
        action={
          <div className="flex flex-wrap gap-3">
            {history ? (
              <AreaLink href={history} icon="forward" variant="secondary" size="md">
                {t("pay.payroll.history")}
              </AreaLink>
            ) : null}
            {view.link}
          </div>
        }
      />
      <WageForm setting={setting} minMonth={minMonth} back={view.back} />
    </div>
  );
}

/** GET /payroll/payroll-setting/history?guardId. */
export async function SalaryHistoryPage({ params, searchParams }: DetailProps) {
  const page = await payPage("companySalaryHistory");
  if (!page.allowed) return noAccess(page);
  const { t } = await getI18n();
  const { id: personId } = await params;
  const view = frame(page, await searchParams, t("pay.pages.salaryHistory"), t("pay.payroll.back"), localizePath(page.lang, "/company/payroll"));
  if (!isObjectId(personId)) return view.notFound(t("pay.payroll.notFound"));
  const result = await pageApi<unknown>("/payroll/payroll-setting/history", { query: { guardId: personId } });
  if (!result.ok) {
    if (result.error.kind === "message") return view.notFound(t("pay.payroll.notFound"));
    return <LoadFailed title={t("pay.pages.salaryHistory")} message={errorText(result.error, t)} action={view.link} />;
  }
  const history = toSalaryHistory(result.data);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("pay.pages.salaryHistory")} description={history.name} action={view.link} />
      <SalaryHistoryView history={history} />
    </div>
  );
}

/** The month run: GET monthly-status, dashboard-summary and bulk-monthly-summary. */
export async function PayrollRunPage({ searchParams }: Props) {
  const page = await payPage("companyPayrollRun");
  if (!page.allowed) return noAccess(page);
  const { t, locale } = await getI18n();
  const filters = readRunFilters(await searchParams, page.today);
  const type = WORKFORCE_TYPE[filters.workforce];
  const last = new Date(Date.UTC(filters.year, filters.month, 0)).getUTCDate();
  const monthFrom = `${filters.year}-${String(filters.month).padStart(2, "0")}-01`;
  const monthTo = `${filters.year}-${String(filters.month).padStart(2, "0")}-${String(last).padStart(2, "0")}`;
  const [months, summary, result, pendingLeave, pendingPenalties] = await Promise.all([
    pageApi<unknown>("/payroll/monthly-status", { query: { year: filters.year, assigneeUserType: type } }),
    pageApi<unknown>("/payroll/dashboard-summary", { query: { month: filters.month, year: filters.year, assigneeUserType: type } }),
    pageApi<unknown>("/payroll/bulk-monthly-summary", { query: runQuery(filters) }),
    countOf("/leave/leave-list", { companyStatus: LEAVE.pending, startDate: monthFrom, endDate: monthTo, assigneeUserType: type }),
    page.can("penalties") ? countOf("/penalties", { status: PENALTY.pending, fromDate: monthFrom, toDate: monthTo, assigneeUserType: type, source: "standard" }) : Promise.resolve(null),
  ]);
  if (!result.ok) return <LoadFailed title={t("pay.pages.payrollRun")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, toRunRow);
  const workforce = filters.workforce === "supervisor" ? "&workforce=supervisor" : "";
  const [thisYear] = page.today.split("-").map(Number) as [number];
  return (
    <PayrollRunView
      filters={filters}
      today={page.today}
      firstYear={thisYear - 4}
      months={months.ok ? toMonthStatuses(months.data) : null}
      summary={summary.ok ? toPayrollSummary(summary.data) : null}
      rows={rows}
      total={total}
      totalPages={totalPages}
      pendingLeave={pendingLeave}
      leaveHref={`${localizePath(locale, "/company/leave")}?companyStatus=pending&from=${monthFrom}&to=${monthTo}${workforce}`}
      pendingPenalties={pendingPenalties}
      penaltiesHref={`${localizePath(locale, "/company/penalties")}?status=pending&from=${monthFrom}&to=${monthTo}${workforce}`}
      payrollHref={`${localizePath(locale, "/company/payroll")}${filters.workforce === "supervisor" ? "?workforce=supervisor" : ""}`}
    />
  );
}

/** GET /payroll/monthly-summary for one person and month. */
export async function PayslipPage({ params, searchParams }: DetailProps) {
  const page = await payPage("companyPayslip");
  if (!page.allowed) return noAccess(page);
  const { t, intlLocale } = await getI18n();
  const { id: personId } = await params;
  const query = await searchParams;
  const view = frame(page, query, t("pay.pages.payslip"), t("pay.payroll.back"), localizePath(page.lang, "/company/payroll"));
  if (!isObjectId(personId)) return view.notFound(t("pay.payroll.notFound"));
  const chosen = readPayslipMonth(query, page.today);
  const workforce = readWorkforce(firstParam(query.workforce));
  const keep: Record<string, string> = { from: view.back, ...(workforce === "supervisor" ? { workforce } : {}) };
  const [thisYear] = page.today.split("-").map(Number) as [number];
  const result = await pageApi<unknown>("/payroll/monthly-summary", { query: { ...chosen, guardId: personId, assigneeUserType: WORKFORCE_TYPE[workforce] } });
  const header = (name: string) => (
    <PageHeader title={t("pay.pages.payslip")} description={name ? `${name} · ${monthText(`${chosen.year}-${String(chosen.month).padStart(2, "0")}`, intlLocale)}` : undefined} action={view.link} />
  );
  if (!result.ok) {
    return (
      <div className="flex flex-col gap-6">
        {header("")}
        <MonthChooser chosen={chosen} today={page.today} firstYear={thisYear - 4} keep={keep} />
        {result.error.kind === "message" ? <EmptyState icon={FileQuestion}>{t("pay.payslip.noSlip")}</EmptyState> : <LoadFailed title="" message={errorText(result.error, t)} />}
      </div>
    );
  }
  const slip = toPayslip(result.data);
  return (
    <div className="flex flex-col gap-6">
      {header(slip.name)}
      <MonthChooser chosen={chosen} today={page.today} firstYear={thisYear - 4} keep={keep} />
      <PayslipView slip={slip} personId={personId} chosen={chosen} zone={page.zone} />
    </div>
  );
}

/* Penalties ------------------------------------------------------------------------------------ */

export async function PenaltiesPage({ id, searchParams }: Props & { id: "companyPenalties" | "sitePenalties" }) {
  const page = await payPage(id);
  if (!page.allowed) return noAccess(page);
  const { t, locale } = await getI18n();
  const filters = readPenaltyFilters(await searchParams);
  const company = page.panel === "company";
  const [result, sites] = await Promise.all([pageApi<unknown>("/penalties", { query: penaltyQuery(filters, page.panel) }), company ? loadSiteOptions() : Promise.resolve(null)]);
  if (!result.ok) return <LoadFailed title={t("pay.pages.penalties")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, (row) => toPenalty(row, locale, page.imageBase));
  return (
    <PenaltiesView
      rows={rows}
      total={total}
      totalPages={totalPages}
      filters={filters}
      sites={sites}
      base={page.base}
      site={company ? undefined : page.session.user.name}
      can={{ view: page.can("penaltyView"), add: page.can("penaltyAdd"), review: page.can("penaltyReview") }}
      zone={page.zone}
      tasksHref={company && page.can("taskPenalties") ? localizePath(locale, "/company/task-penalties") : undefined}
    />
  );
}

/** GET /penalties/:id. */
export async function PenaltyDetailPage({ id, params, searchParams }: DetailProps & { id: "companyPenalties" | "sitePenalties" }) {
  const page = await payPage(id, "penaltyView");
  if (!page.allowed) return noAccess(page);
  const { t, locale, intlLocale } = await getI18n();
  const { id: penaltyId } = await params;
  const view = frame(page, await searchParams, t("pay.penalties.detailTitle"), t("pay.penalties.back"));
  if (!isObjectId(penaltyId)) return view.notFound(t("pay.penalties.notFound"));
  const result = await pageApi<unknown>(`/penalties/${penaltyId}`);
  if (!result.ok) {
    if (result.error.kind === "message") return view.notFound(t("pay.penalties.notFound"));
    return <LoadFailed title={t("pay.penalties.detailTitle")} message={errorText(result.error, t)} action={view.link} />;
  }
  const row = toPenalty(result.data, locale, page.imageBase);
  if (!row.id) return view.notFound(t("pay.penalties.notFound"));
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={row.person.name || t("pay.penalties.detailTitle")} description={formatDay(row.date, intlLocale, page.zone)} action={view.link} />
      <PenaltyDetails row={row} zone={page.zone} canReview={page.panel === "company" && page.can("penaltyReview")} />
    </div>
  );
}

export async function PenaltyNewPage({ id, searchParams }: Props & { id: "companyPenaltyNew" | "sitePenaltyNew" }) {
  const page = await payPage(id);
  if (!page.allowed) return noAccess(page);
  const { t, locale } = await getI18n();
  const list = localizePath(locale, page.panel === "site" ? "/site/penalties" : "/company/penalties");
  const view = frame(page, await searchParams, t("pay.pages.penaltyNew"), t("pay.penalties.back"), list);
  const [people, choices] = await Promise.all([loadBothWorkforces(), loadPenaltyChoices(locale)]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("pay.pages.penaltyNew")} description={page.panel === "site" ? t("pay.penalties.newSiteIntro") : t("pay.penalties.newIntro")} action={view.link} />
      <PenaltyForm people={people} options={choices.options} otherOptions={choices.others} today={page.today} back={view.back} />
    </div>
  );
}

export async function TaskPenaltiesPage({ searchParams }: Props) {
  const page = await payPage("companyTaskPenalties");
  if (!page.allowed) return noAccess(page);
  const { t, locale } = await getI18n();
  const filters = readTaskPenaltyFilters(await searchParams);
  const result = await pageApi<unknown>("/task/incomplete-task-penalties", { query: taskPenaltyQuery(filters) });
  if (!result.ok) return <LoadFailed title={t("pay.pages.penalties")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, toTaskPenalty);
  return (
    <TaskPenaltiesView
      rows={rows}
      total={total}
      totalPages={totalPages}
      filters={filters}
      zone={page.zone}
      canRevoke={page.can("taskPenaltyRevoke")}
      penaltiesHref={page.can("penalties") ? localizePath(locale, "/company/penalties") : null}
      base={page.base}
    />
  );
}

export async function PenaltyOptionsPage({ searchParams }: Props) {
  const page = await payPage("companyPenaltyOptions");
  if (!page.allowed) return noAccess(page);
  const { t, locale } = await getI18n();
  const filters = readOptionFilters(await searchParams);
  const result = await pageApi<unknown>("/penalty-options", { query: optionQuery(filters) });
  if (!result.ok) return <LoadFailed title={t("pay.pages.penaltyOptions")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, (row) => toPenaltyOptionRow(row, locale));
  return <PenaltyOptionsView rows={rows} total={total} totalPages={totalPages} filters={filters} />;
}

