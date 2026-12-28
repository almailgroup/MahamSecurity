"use server";

import { refresh } from "next/cache";

import { ok, type ActionResult } from "@/lib/action-result";
import { monthEnded, type Month } from "@/lib/pay/filters";
import { payslipFileName, toOpenTasks, toReleaseFailures, type OpenTask, type ReleaseFailure } from "@/lib/pay/model";
import { bonusSchema, MONEY, OBJECT_ID, taskDecisionSchema, wageBody, wageSchema, YM } from "@/lib/pay/schemas";
import { WORKFORCE_TYPE, readWorkforce } from "@/lib/time/model";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { downloadFromBackend, type DownloadedFile } from "../api/download";
import { payCall, paySession } from "../pay-access";
import { fieldMessages } from "../team-access";
import { companyClock } from "../time/load";

/*
 * Payroll (inventory-company-time §4): wages and bank details, the month run (recalculate, bonuses,
 * unfinished tasks, release, payslip emails) and the payslip PDF. The dead and unsafe calls of §4.6
 * (POST /payroll/release, /send-email-funcation, /update-salary) are not used.
 */

const ids = (value: unknown): string[] => [...new Set(Array.isArray(value) ? value.map((entry) => text(entry, 64)).filter((entry) => OBJECT_ID.test(entry)) : [])].slice(0, 500);

function monthOf(values: Record<string, unknown>): Month | null {
  const month = Number(values.month);
  const year = Number(values.year);
  return Number.isInteger(month) && month >= 1 && month <= 12 && Number.isInteger(year) && year >= 2000 ? { month, year } : null;
}

/** PUT /payroll/payroll-setting/update. */
export async function saveWages(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  const personId = text(values.personId, 64);
  if (!OBJECT_ID.test(id) || !OBJECT_ID.test(personId)) return failWith(t("pay.errors.notFound"));
  const minMonth = YM.test(text(values.minMonth, 7)) ? text(values.minMonth, 7) : "";
  const checked = wageSchema(minMonth).safeParse({
    basicWage: text(values.basicWage, 20),
    grossWage: text(values.grossWage, 20),
    netWage: text(values.netWage, 20),
    effectedDate: text(values.effectedDate, 7),
    accountNumber: text(values.accountNumber, 40),
    accountHolderName: text(values.accountHolderName, 80),
    bankName: text(values.bankName, 80),
    swiftCode: text(values.swiftCode, 40),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const result = await payCall("payrollEdit", "/payroll/payroll-setting/update", {
    method: "PUT",
    body: { payrollSettingId: id, guardId: personId, ...wageBody(checked.data) },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("pay.payroll.saved"));
}

/** POST /payroll/calculate-salary: works the month's salaries out again from attendance, leave and penalties. */
export async function recalculateSalaries(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const month = monthOf(values);
  if (!month) return failWith(t("pay.errors.chooseMonth"));
  const result = await payCall("payrollRun", "/payroll/calculate-salary", {
    method: "POST",
    body: { ...month, assigneeUserType: WORKFORCE_TYPE[readWorkforce(text(values.workforce, 20))] },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("pay.run.recalculated"));
}

/** GET /payroll/incomplete-task-penalties: unfinished tasks of the chosen people that need a decision first. */
export async function loadOpenTasks(input: unknown): Promise<ActionResult<OpenTask[]>> {
  const { t } = await actionContext();
  const values = record(input);
  const month = monthOf(values);
  const chosen = ids(values.ids);
  if (!month || chosen.length === 0) return failWith(t("pay.run.noneChosen"));
  const result = await payCall<unknown>("payrollRun", "/payroll/incomplete-task-penalties", { query: { ...month, guardIds: chosen.join(",") } });
  if (!result.ok) return result;
  return ok(toOpenTasks(result.data.data));
}

/** POST /payroll/incomplete-task-penalties/decide. */
export async function decideOpenTasks(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const month = monthOf(values);
  const tasks = ids(values.tasks);
  if (!month || tasks.length === 0) return failWith(t("pay.errors.notFound"));
  const raw: Record<string, string> = {};
  for (const [key, value] of Object.entries(record(values.values))) raw[key] = text(value, 600);
  const checked = taskDecisionSchema(tasks).safeParse(raw);
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const decisions = tasks.map((id) => {
    const apply = raw[`d_${id}`] === "apply";
    return apply
      ? { scheduledTaskId: id, applyPenalty: true, penaltyAmount: Number(raw[`a_${id}`]), comments: (raw[`c_${id}`] ?? "").trim() }
      : { scheduledTaskId: id, applyPenalty: false, ...((raw[`c_${id}`] ?? "").trim().length >= 5 ? { comments: (raw[`c_${id}`] ?? "").trim() } : {}) };
  });
  const result = await payCall("payrollRun", "/payroll/incomplete-task-penalties/decide", { method: "POST", body: { ...month, decisions } });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("pay.run.tasksDecided"));
}

export type ReleaseOutcome = { status: "done"; failures: ReleaseFailure[] } | { status: "recalculate" };

/**
 * POST /payroll/release-bulk. Only months that have ended in the company zone (the server checks this
 * in UTC). The server refuses rows that are already released, so a repeated press pays no one twice;
 * the page also sends one request at a time.
 */
export async function releaseSalaries(input: unknown): Promise<ActionResult<ReleaseOutcome>> {
  const { t } = await actionContext();
  const values = record(input);
  const month = monthOf(values);
  const chosen = ids(values.ids);
  if (!month) return failWith(t("pay.errors.chooseMonth"));
  if (chosen.length === 0) return failWith(t("pay.run.noneChosen"));
  const session = await paySession("payrollRun");
  if ("ok" in session) return session;
  if (!monthEnded(month, companyClock(session).today)) return failWith(t("pay.run.monthNotEnded"));
  const result = await payCall<unknown>("payrollRun", "/payroll/release-bulk", {
    method: "POST",
    body: { ...month, guardIds: chosen, assigneeUserType: WORKFORCE_TYPE[readWorkforce(text(values.workforce, 20))] },
  });
  if (!result.ok) {
    if (result.error.kind === "message" && result.error.message === "recalculation_required") return ok({ status: "recalculate" });
    return result;
  }
  refresh();
  const failures = toReleaseFailures(result.data.data);
  return ok({ status: "done", failures }, t("pay.run.releasedCount", { count: Math.max(0, chosen.length - failures.length) }));
}

/** POST /payroll/send-payslip-email: released rows only (the page sends only those). */
export async function emailPayslips(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const month = monthOf(values);
  const chosen = ids(values.ids);
  if (!month) return failWith(t("pay.errors.chooseMonth"));
  if (chosen.length === 0) return failWith(t("pay.run.nothingToEmail"));
  const result = await payCall("payrollRun", "/payroll/send-payslip-email", { method: "POST", body: { ...month, guardIds: chosen } });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("pay.run.emailed", { count: chosen.length }));
}

/**
 * POST /payroll/update-overtime-bonus for one person. Penalty deductions are not editable here (the
 * old screen let them be overwritten); the stored amount is sent back unchanged, because the server
 * sets 0 when it is left out (Backend changes needed).
 */
export async function saveBonus(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const month = monthOf(values);
  const id = text(values.id, 64);
  if (!month || !OBJECT_ID.test(id)) return failWith(t("pay.errors.notFound"));
  const checked = bonusSchema.safeParse({ bonus: text(values.bonus, 20), bonusNote: text(values.bonusNote, 300) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const penalty = text(values.penalty, 20);
  const result = await payCall("payrollRun", "/payroll/update-overtime-bonus", {
    method: "POST",
    body: {
      ...month,
      guards: [{ id, bonus: Number(checked.data.bonus), bonusNote: checked.data.bonusNote, penaltyDeductions: MONEY.test(penalty) ? Number(penalty) : 0 }],
    },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("pay.run.bonusSaved"));
}

/** GET /payroll/download-salary-slip: the PDF, named here (the server's name uses the current month). */
export async function downloadPayslip(input: unknown): Promise<ActionResult<DownloadedFile>> {
  const { lang, t } = await actionContext();
  const values = record(input);
  const month = monthOf(values);
  const id = text(values.id, 64);
  if (!month || !OBJECT_ID.test(id)) return failWith(t("pay.errors.notFound"));
  const session = await paySession("payslip");
  if ("ok" in session) return session;
  const name = payslipFileName(text(values.number, 40), month.month, month.year);
  const file = await downloadFromBackend("/payroll/download-salary-slip", { lang, query: { guardId: id, ...month }, fallbackName: name }, session);
  if (!file.ok) return file;
  if (!file.data.type.includes("pdf")) return failWith(t("pay.payslip.notPdf"));
  return ok({ ...file.data, name });
}
