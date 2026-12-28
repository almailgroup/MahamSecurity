"use server";

import { refresh } from "next/cache";

import { ok, type ActionResult } from "@/lib/action-result";
import { leaveQuery, readLeaveFilters } from "@/lib/pay/filters";
import { toLeaveTypeChoices, type LeaveTypeChoice } from "@/lib/pay/model";
import { daysFrom, leaveFormSchema, leavePolicySchema, leaveRefuseSchema, OBJECT_ID, policyBody, type PolicyShape } from "@/lib/pay/schemas";
import { arr, obj, str } from "@/lib/time/read";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { downloadFromBackend, type DownloadedFile } from "../api/download";
import { payCall, paySession } from "../pay-access";
import { fieldMessages } from "../team-access";
import { companyClock } from "../time/load";

/*
 * Leave requests and leave policies (inventory-company-time §3.1–3.2). Approving and refusing need
 * `leave_status_update`; editing and cancelling `leave_update`; filing `leave_add` (checked by the
 * server in the controller). Site management only lists, opens and exports.
 */

const ids = (value: unknown): string[] => (Array.isArray(value) ? value.map((entry) => text(entry, 64)).filter((entry) => OBJECT_ID.test(entry)) : []).slice(0, 100);

export async function decideLeave(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("pay.errors.notFound"));
  const approve = values.decision === "approve";
  let rejectionReason = "";
  if (!approve) {
    const checked = leaveRefuseSchema.safeParse({ rejectionReason: text(values.rejectionReason, 600) });
    if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
    rejectionReason = checked.data.rejectionReason;
  }
  const result = await payCall("leaveDecide", "/leave/update-leave-status", {
    method: "POST",
    body: { leaveId: id, status: approve ? 2 : 3, ...(approve ? {} : { rejectionReason }) },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, approve ? t("pay.leave.approved") : t("pay.leave.refused"));
}

/**
 * POST /leave/bulk-update-leave-status. The server answers one message per request (done, already
 * decided, person inactive …) without a success flag, so the page lists those messages with counts.
 */
export async function decideLeaves(input: unknown): Promise<ActionResult<{ notes: { text: string; count: number }[] }>> {
  const { t } = await actionContext();
  const values = record(input);
  const chosen = ids(values.ids);
  if (chosen.length === 0) return failWith(t("pay.leave.noneChosen"));
  const approve = values.decision === "approve";
  let rejectionReason = "";
  if (!approve) {
    const checked = leaveRefuseSchema.safeParse({ rejectionReason: text(values.rejectionReason, 600) });
    if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
    rejectionReason = checked.data.rejectionReason;
  }
  const result = await payCall<unknown>("leaveDecide", "/leave/bulk-update-leave-status", {
    method: "POST",
    body: { leaves: chosen.map((leaveId) => ({ leaveId, status: approve ? 2 : 3, ...(approve ? {} : { rejectionReason }) })) },
  });
  if (!result.ok) return result;
  const counts = new Map<string, number>();
  for (const row of arr(result.data.data)) {
    const message = str(obj(row).message);
    if (message) counts.set(message, (counts.get(message) ?? 0) + 1);
  }
  refresh();
  return ok({ notes: [...counts].map(([text, count]) => ({ text, count })) }, t("pay.leave.bulkDone", { count: chosen.length }));
}

export async function cancelLeave(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const id = text(record(input).id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("pay.errors.notFound"));
  const result = await payCall("leaveCancel", `/leave/${id}/cancel`, { method: "PUT" });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("pay.leave.cancelledDone"));
}

export async function exportLeave(input: unknown): Promise<ActionResult<DownloadedFile>> {
  const { lang } = await actionContext();
  const session = await paySession("leave");
  if ("ok" in session) return session;
  const values = record(input);
  const format = values.format === "pdf" ? 2 : 1;
  const panel = session.user.userType === 6 ? "site" : "company";
  const filters = readLeaveFilters(record(values.filters) as Record<string, string>);
  return downloadFromBackend(
    "/leave/export",
    { lang, query: { ...leaveQuery(filters, panel), page: undefined, limit: undefined, exportType: format, isAll: true }, fallbackName: format === 2 ? "leave.pdf" : "leave.xlsx" },
    session,
  );
}

/** The leave types a person can take (their policy's balances), for the leave form. */
export async function loadLeaveTypes(input: unknown): Promise<ActionResult<LeaveTypeChoice[]>> {
  const { t } = await actionContext();
  const id = text(record(input).personId, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("pay.errors.choosePersonFirst"));
  const editing = record(input).editing === true;
  const result = await payCall<unknown>(editing ? "leaveEdit" : "leaveApply", `/gaurd/${id}/leave-balances`, { query: { isPermission: true } });
  if (!result.ok) return result;
  return ok(toLeaveTypeChoices(result.data.data));
}

/** POST /leave/apply-leave: file leave for someone (approved at once for the company) or change it. */
export async function saveLeave(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  const editing = OBJECT_ID.test(id);
  const session = await paySession(editing ? "leaveEdit" : "leaveApply");
  if ("ok" in session) return session;
  const { today } = companyClock(session);
  const checked = leaveFormSchema(today, editing).safeParse({
    assigneeId: text(values.assigneeId, 64),
    companyLeaveTypeId: text(values.companyLeaveTypeId, 64),
    from: text(values.from, 10),
    to: text(values.to, 10),
    duration: text(values.duration, 1),
    reason: text(values.reason, 400),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const assigneeId = editing ? text(values.personId, 64) : checked.data.assigneeId ?? "";
  if (!OBJECT_ID.test(assigneeId)) return failWith(t("pay.errors.notFound"));
  const duration = Number(checked.data.duration);
  const result = await payCall(editing ? "leaveEdit" : "leaveApply", "/leave/apply-leave", {
    method: "POST",
    body: {
      ...(editing ? { _id: id } : {}),
      assigneeId,
      companyLeaveTypeId: checked.data.companyLeaveTypeId,
      leaveDate: daysFrom(checked.data.from, checked.data.to).map((date) => ({ date, durationType: duration })),
      reason: checked.data.reason,
    },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, editing ? t("pay.leave.saved") : t("pay.leave.added"));
}

/* Leave policies ------------------------------------------------------------------------------- */

const shapeOf = (value: unknown): PolicyShape => ({
  notice: (Array.isArray(value) ? value : []).slice(0, 20).map((count) => Math.max(0, Math.min(10, Math.trunc(Number(count) || 0)))),
});

export async function addLeavePolicy(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const shape = shapeOf(values.shape);
  if (shape.notice.length === 0) return failWith(t("pay.errors.typeNeeded"));
  const raw: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record(values.values))) raw[key] = typeof value === "boolean" ? value : text(value, 120);
  const checked = leavePolicySchema(shape).safeParse(raw);
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const result = await payCall("leavePolicyAdd", "/company-leave-policy/company-add-leave-policy", { method: "POST", body: policyBody(checked.data as Record<string, unknown>, shape) });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("pay.policies.added", { name: String((checked.data as Record<string, unknown>).policyName) }));
}
