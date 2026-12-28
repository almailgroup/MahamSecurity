"use server";

import { refresh } from "next/cache";

import { ok, type ActionResult } from "@/lib/action-result";
import { penaltyQuery, readPenaltyFilters } from "@/lib/pay/filters";
import { toSalaryLimit, type SalaryLimit } from "@/lib/pay/model";
import { isOtherOption, OBJECT_ID, penaltyReviewSchema, penaltyRevokeSchema, penaltySchema, YMD } from "@/lib/pay/schemas";
import { arr, idOf, obj, str } from "@/lib/time/read";
import { WORKFORCE_TYPE, readWorkforce } from "@/lib/time/model";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { downloadFromBackend, type DownloadedFile } from "../api/download";
import { payCall, paySession } from "../pay-access";
import { fieldMessages } from "../team-access";
import { companyClock } from "../time/load";

/*
 * Penalties (inventory-company-time §5): issue (company and site management), review and revoke
 * (company, `penalty_review`), export, the salary limit, and task penalty revoke. Penalties the company
 * issues are approved at once by the server.
 */

/** Ids of the active "Others" options, which need comments (the server's isOtherPenaltyOptionTitle). */
async function otherOptionIds(): Promise<string[]> {
  const result = await payCall<unknown>("penaltyAdd", "/penalty-options/active", {});
  if (!result.ok) return [];
  return arr(result.data.data)
    .map(obj)
    .filter((row) => isOtherOption(typeof row.title === "string" ? row.title : str(obj(row.title).en)))
    .map((row) => idOf(row));
}

export async function issuePenalty(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const session = await paySession("penaltyAdd");
  if ("ok" in session) return session;
  const { today } = companyClock(session);
  const checked = penaltySchema(today, await otherOptionIds()).safeParse({
    guardId: text(values.guardId, 64),
    penaltyOptionId: text(values.penaltyOptionId, 64),
    penaltyAmount: text(values.penaltyAmount, 20),
    date: text(values.date, 10),
    comments: text(values.comments, 600),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const workforce = readWorkforce(text(values.workforce, 20));
  const site = text(values.siteId, 64);
  const result = await payCall("penaltyAdd", "/penalties", {
    method: "POST",
    body: {
      guardId: checked.data.guardId,
      assigneeUserType: WORKFORCE_TYPE[workforce],
      ...(OBJECT_ID.test(site) && session.user.userType !== 6 ? { siteManagementId: site } : {}),
      penaltyOptionId: checked.data.penaltyOptionId,
      penaltyAmount: Number(checked.data.penaltyAmount),
      date: checked.data.date,
      comments: checked.data.comments,
    },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, session.user.userType === 6 ? t("pay.penalties.issuedForReview") : t("pay.penalties.issued"));
}

/** GET /penalties/salary-limit/:guardId: the most a penalty can be (the monthly net wage). */
export async function loadPenaltyLimit(input: unknown): Promise<ActionResult<SalaryLimit>> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.personId, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("pay.errors.choosePersonFirst"));
  const date = text(values.date, 10);
  const result = await payCall<unknown>("penaltyAdd", `/penalties/salary-limit/${id}`, { query: { date: YMD.test(date) ? date : undefined } });
  if (!result.ok) return result;
  return ok(toSalaryLimit(result.data.data));
}

export async function reviewPenalty(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("pay.errors.notFound"));
  const checked = penaltyReviewSchema.safeParse({
    decision: text(values.decision, 10),
    companyPenaltyAmount: text(values.companyPenaltyAmount, 20),
    rejectReason: text(values.rejectReason, 600),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const approve = checked.data.decision === "approve";
  const result = await payCall("penaltyReview", `/penalties/${id}/review`, {
    method: "PATCH",
    body: approve
      ? { status: 2, companyPenaltyAmount: Number(checked.data.companyPenaltyAmount) }
      : { status: 3, rejectReason: (checked.data.rejectReason ?? "").trim() },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, approve ? t("pay.penalties.approved") : t("pay.penalties.refused"));
}

export async function revokePenalty(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("pay.errors.notFound"));
  const choose = values.choose === true;
  const checked = penaltyRevokeSchema(choose).safeParse({ revokeReason: text(values.revokeReason, 600), attendanceAction: text(values.attendanceAction, 20) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const result = await payCall("penaltyReview", `/penalties/${id}/revoke`, {
    method: "PATCH",
    body: { revokeReason: checked.data.revokeReason, ...(choose ? { attendanceAction: checked.data.attendanceAction } : {}) },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("pay.penalties.revoked"));
}

export async function exportPenalties(input: unknown): Promise<ActionResult<DownloadedFile>> {
  const { lang } = await actionContext();
  const session = await paySession("penalties");
  if ("ok" in session) return session;
  const values = record(input);
  const format = values.format === "pdf" ? 2 : 1;
  const panel = session.user.userType === 6 ? "site" : "company";
  const filters = readPenaltyFilters(record(values.filters) as Record<string, string>);
  return downloadFromBackend(
    "/penalties/export",
    { lang, query: { ...penaltyQuery(filters, panel), page: undefined, limit: undefined, exportType: format }, fallbackName: format === 2 ? "penalties.pdf" : "penalties.xlsx" },
    session,
  );
}

/** POST /task/incomplete-task-penalties/revoke (the reason may be in any language). */
export async function revokeTaskPenalty(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("pay.errors.notFound"));
  const checked = penaltyRevokeSchema(false).safeParse({ revokeReason: text(values.revokeReason, 600) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const result = await payCall("taskPenaltyRevoke", "/task/incomplete-task-penalties/revoke", {
    method: "POST",
    body: { scheduledTaskId: id, revokeReason: checked.data.revokeReason },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("pay.penalties.revoked"));
}
