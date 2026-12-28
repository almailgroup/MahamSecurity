"use server";

import { refresh } from "next/cache";

import type { PanelName } from "@/config/company-panel";
import { ok, type ActionResult } from "@/lib/action-result";
import { attendanceQuery, readAttendanceFilters } from "@/lib/time/filters";
import {
  approvalRejectSchema,
  HHMM,
  manualApproveSchema,
  manualEntrySchema,
  OBJECT_ID,
  reasonSchema,
  revokeSchema,
  sessionTimesSchema,
  YMD,
} from "@/lib/time/schemas";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { downloadFromBackend, type DownloadedFile } from "../api/download";
import { readSessionUncached } from "../session/store";
import { timeCall, timeSession } from "../time-access";
import { companyClock } from "../time/load";
import { fieldMessages } from "../team-access";

/*
 * Daily attendance, attendance approvals and manual entries (inventory-company-time §2.1–2.4).
 * Approving and refusing manual entries use `manual_entry_add`, the same key that files them (the
 * server's rule). Revoking a day's final outcome needs `penalty_review`.
 */

const amount = (value: string) => Number(value.trim());

/**
 * Change a session's check-in and/or check-out time: POST /attendance/manual/update once per changed
 * time (type 1 check-in, 2 check-out) with the shift's day, as the old AttendanceUpdateModal does.
 */
export async function editSessionTimes(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const sessionId = text(values.sessionId, 64);
  const date = text(values.date, 10);
  if (!OBJECT_ID.test(sessionId) || !YMD.test(date)) return failWith(t("time.errors.notFound"));
  const checked = sessionTimesSchema.safeParse({
    checkIn: text(values.checkIn, 5),
    checkOut: text(values.checkOut, 5),
    editOut: text(values.editOut, 1),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const changes: { type: 1 | 2; time: string }[] = [];
  if (checked.data.checkIn !== text(values.originalIn, 5)) changes.push({ type: 1, time: checked.data.checkIn });
  if (checked.data.editOut === "1" && HHMM.test(checked.data.checkOut) && checked.data.checkOut !== text(values.originalOut, 5)) {
    changes.push({ type: 2, time: checked.data.checkOut });
  }
  if (changes.length === 0) return failWith(t("time.attendance.nothingChanged"));
  for (const change of changes) {
    const result = await timeCall("attendanceEdit", "/attendance/manual/update", {
      method: "POST",
      body: { type: change.type, attendanceId: sessionId, date, time: change.time },
    });
    if (!result.ok) {
      refresh();
      return result;
    }
  }
  refresh();
  return ok(null, t("time.attendance.timesSaved"));
}

/** DELETE /attendance/delete_attendance: removes one check-in/check-out session. */
export async function deleteSession(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const id = text(record(input).id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("time.errors.notFound"));
  const result = await timeCall("attendanceDelete", "/attendance/delete_attendance", { method: "DELETE", query: { _id: id } });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("time.attendance.sessionDeleted"));
}

/** POST /attendance/manual/create: the company sets a past day's outcome straight away. */
export async function addManualEntry(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const guardId = text(values.guardId, 64);
  const schedulingId = text(values.schedulingId, 64);
  const date = text(values.date, 10);
  if (!OBJECT_ID.test(guardId) || !OBJECT_ID.test(schedulingId) || !YMD.test(date)) return failWith(t("time.errors.notFound"));
  const checked = manualEntrySchema.safeParse({
    actionType: text(values.actionType, 1),
    checkInTime: text(values.checkInTime, 5),
    checkOutTime: text(values.checkOutTime, 5),
    penaltyAmount: text(values.penaltyAmount, 20),
    reason: text(values.reason, 600),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const entry = checked.data;
  const action = Number(entry.actionType);
  const attendanceId = text(values.attendanceId, 64);
  const result = await timeCall("attendanceEdit", "/attendance/manual/create", {
    method: "POST",
    body: {
      guardId,
      schedulingId,
      date,
      actionType: action,
      checkInTime: action === 3 ? undefined : entry.checkInTime,
      checkOutTime: action === 3 ? undefined : entry.checkOutTime,
      penaltyAmount: action === 1 ? amount(entry.penaltyAmount) : undefined,
      reason: entry.reason.trim(),
      attendanceId: OBJECT_ID.test(attendanceId) ? attendanceId : undefined,
    },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("time.attendance.manualSaved"));
}

/** Excel or PDF of the attendance list as filtered now (GET /attendance/daily-attendance/export-list). */
export async function exportAttendance(input: unknown): Promise<ActionResult<DownloadedFile>> {
  const { lang } = await actionContext();
  const current = await readSessionUncached();
  const panel: PanelName = current?.user.userType === 6 ? "site" : "company";
  const session = await timeSession("attendance", panel);
  if ("ok" in session) return session;
  const values = record(input);
  const format = values.format === "pdf" ? 2 : 1;
  const { today } = companyClock(session);
  const filters = readAttendanceFilters(record(values.filters) as Record<string, string>, today);
  return downloadFromBackend(
    "/attendance/daily-attendance/export-list",
    { lang, query: { ...attendanceQuery(filters, panel), page: undefined, limit: undefined, exportType: format }, fallbackName: format === 2 ? "attendance.pdf" : "attendance.xlsx" },
    session,
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Attendance approvals                                                                        */
/* ------------------------------------------------------------------------------------------ */

export async function approveApproval(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const id = text(record(input).id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("time.errors.notFound"));
  const result = await timeCall("approvalDecide", "/attendance/approval/approve", { method: "POST", body: { approvalRequestId: id } });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("time.approvals.approved"));
}

export async function rejectApproval(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("time.errors.notFound"));
  const checked = approvalRejectSchema.safeParse({
    rejectionActionType: text(values.rejectionActionType, 1),
    penaltyOptionId: text(values.penaltyOptionId, 64),
    penaltyAmount: text(values.penaltyAmount, 20),
    rejectionReason: text(values.rejectionReason, 600),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const action = Number(checked.data.rejectionActionType);
  const result = await timeCall("approvalDecide", "/attendance/approval/reject", {
    method: "POST",
    body: {
      approvalRequestId: id,
      rejectionReason: checked.data.rejectionReason.trim(),
      rejectionActionType: action,
      penaltyOptionId: action === 3 ? checked.data.penaltyOptionId : undefined,
      penaltyAmount: action === 3 ? amount(checked.data.penaltyAmount) : undefined,
    },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("time.approvals.refused"));
}

function revokeValues(values: Record<string, unknown>) {
  return {
    id: text(values.id, 64),
    choose: values.choose === true,
    raw: { revokeReason: text(values.revokeReason, 600), attendanceAction: text(values.attendanceAction, 20) },
  };
}

/** POST /attendance/approval/revoke-penalty. With no earlier outcome the day is approved (as the old modal did). */
export async function revokeApproval(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const read = revokeValues(record(input));
  if (!OBJECT_ID.test(read.id)) return failWith(t("time.errors.notFound"));
  const checked = revokeSchema(read.choose).safeParse(read.raw);
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const result = await timeCall("penaltyReview", "/attendance/approval/revoke-penalty", {
    method: "POST",
    body: {
      approvalRequestId: read.id,
      revokeReason: checked.data.revokeReason.trim(),
      attendanceAction: read.choose ? checked.data.attendanceAction : "approve",
    },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("time.revoke.done"));
}

/* ------------------------------------------------------------------------------------------ */
/* Manual entries                                                                              */
/* ------------------------------------------------------------------------------------------ */

/** POST /attendance/manual/approve. Delete and edit requests are approved as they are. */
export async function approveManual(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  const simple = values.simple === true;
  if (!OBJECT_ID.test(id)) return failWith(t("time.errors.notFound"));
  const checked = manualApproveSchema(simple).safeParse({
    appliedActionType: text(values.appliedActionType, 1),
    appliedCheckInTime: text(values.appliedCheckInTime, 5),
    appliedCheckOutTime: text(values.appliedCheckOutTime, 5),
    appliedPenaltyAmount: text(values.appliedPenaltyAmount, 20),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const action = Number(checked.data.appliedActionType);
  const body = simple
    ? { requestId: id }
    : {
        requestId: id,
        appliedActionType: action,
        appliedCheckInTime: action === 3 ? undefined : checked.data.appliedCheckInTime,
        appliedCheckOutTime: action === 3 ? undefined : checked.data.appliedCheckOutTime,
        appliedPenaltyAmount: action === 1 ? amount(checked.data.appliedPenaltyAmount) : undefined,
      };
  const result = await timeCall("manualDecide", "/attendance/manual/approve", { method: "POST", body });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("time.manual.approved"));
}

export async function rejectManual(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("time.errors.notFound"));
  const checked = reasonSchema.safeParse({ rejectionReason: text(values.rejectionReason, 600) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const result = await timeCall("manualDecide", "/attendance/manual/reject", {
    method: "POST",
    body: { requestId: id, rejectionReason: checked.data.rejectionReason.trim() },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("time.manual.refused"));
}

export async function revokeManual(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const read = revokeValues(record(input));
  if (!OBJECT_ID.test(read.id)) return failWith(t("time.errors.notFound"));
  const checked = revokeSchema(read.choose).safeParse(read.raw);
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const result = await timeCall("penaltyReview", "/attendance/manual/revoke-penalty", {
    method: "POST",
    body: { requestId: read.id, revokeReason: checked.data.revokeReason.trim(), attendanceAction: read.choose ? checked.data.attendanceAction : "approve" },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("time.revoke.done"));
}
