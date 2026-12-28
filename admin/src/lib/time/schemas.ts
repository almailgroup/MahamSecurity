/**
 * The forms of the time and attendance pages, with the server's own limits (validators in
 * backend/src/utils/validations/{shifting,instruction,scheduling,attendance,selfieReminder,
 * peerVerification}). Messages are dictionary keys. Every field is read as text first and checked
 * in one place, so all problems show at once (FormCheck).
 */
import { z } from "zod";

import type { MessageKey } from "@/i18n/types";

export const OBJECT_ID = /^[a-f0-9]{24}$/i;
export const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
export const YMD = /^\d{4}-\d{2}-\d{2}$/;

export const SHIFT_NAME_MIN = 2;
export const SHIFT_NAME_MAX = 55;
/** shiftValidator: letters of any language, digits, spaces and `: _ ( ) . -`. */
export const SHIFT_NAME_PATTERN = /^[\p{L}\p{M}0-9\s:_().-]+$/u;
export const TITLE_MIN = 2;
export const TITLE_MAX = 255;
/** The server counts the HTML of an instruction, tags included. */
export const DESCRIPTION_MIN = 10;
export const REASON_MIN = 2;
export const REASON_MAX = 500;
export const SELFIE_NOTE_MIN = 5;
export const SELFIE_NOTE_MAX = 2000;
export const PEER_NOTE_MAX = 500;
export const PEER_COLLEAGUES_MAX = 20;
export const PEER_DEADLINE_MIN = 5;
export const PEER_DEADLINE_MAX = 240;
export const CHANGE_PERIOD_NAME_MAX = 55;
/** The old change-period form offered these names for new times (ChangeSchedulePeriodModal.tsx). */
export const STANDARD_SHIFT_NAMES = ["Morning", "Afternoon", "Evening"] as const;

/** Money as typed: digits with up to 3 decimals (the dinar has 3). */
export const AMOUNT = /^\d{1,7}(\.\d{1,3})?$/;
/** The server refuses a revoke reason without a Latin letter (attendanceApprovalValidator, manualEntryValidator). */
export const LATIN_LETTER = /[A-Za-z]/;

type Ctx = z.RefinementCtx;
const add = (ctx: Ctx, path: string, message: MessageKey) => ctx.addIssue({ code: "custom", message, path: [path] });

/** Ids from a hidden field: "a,b,c". */
export const idList = (value: string): string[] =>
  value
    .split(",")
    .map((id) => id.trim())
    .filter((id) => OBJECT_ID.test(id));

const plainText = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .trim();

const text = z.string().default("");

/* ------------------------------------------------------------------------------------------ */

export const shiftSchema = z
  .object({ siteId: text, shiftName: text, startTime: text, endTime: text, description: text })
  .superRefine((value, ctx) => {
    if (!OBJECT_ID.test(value.siteId)) add(ctx, "siteId", "time.errors.siteRequired");
    const name = value.shiftName.trim();
    if (!name) add(ctx, "shiftName", "time.errors.shiftNameRequired");
    else if (name.length < SHIFT_NAME_MIN || name.length > SHIFT_NAME_MAX) add(ctx, "shiftName", "time.errors.shiftNameLength");
    else if (!SHIFT_NAME_PATTERN.test(name)) add(ctx, "shiftName", "time.errors.shiftNameLetters");
    if (!HHMM.test(value.startTime)) add(ctx, "startTime", "time.errors.timeRequired");
    if (!HHMM.test(value.endTime)) add(ctx, "endTime", "time.errors.timeRequired");
    else if (value.endTime === value.startTime) add(ctx, "endTime", "time.errors.sameTimes");
  });
export type ShiftValues = z.infer<typeof shiftSchema>;

export const instructionSchema = z
  .object({ site: text, title: text, description: text })
  .superRefine((value, ctx) => {
    if (!OBJECT_ID.test(value.site)) add(ctx, "site", "time.errors.siteRequired");
    const title = value.title.trim();
    if (!title) add(ctx, "title", "time.errors.titleRequired");
    else if (title.length < TITLE_MIN || title.length > TITLE_MAX) add(ctx, "title", "time.errors.titleLength");
    if (!plainText(value.description)) add(ctx, "description", "time.errors.descriptionRequired");
    else if (value.description.length < DESCRIPTION_MIN) add(ctx, "description", "time.errors.descriptionLength");
  });
export type InstructionValues = z.infer<typeof instructionSchema>;

/** Add and edit a schedule. `today` is the company's day: the server refuses earlier days. */
export function scheduleSchema(today: string, editing = false) {
  return z
    .object({
      assigneeUserType: text,
      assigneeId: text,
      siteId: text,
      shiftId: text,
      fromDate: text,
      toDate: text,
      instructions: text,
    })
    .superRefine((value, ctx) => {
      if (!editing && value.assigneeUserType !== "5" && value.assigneeUserType !== "8") add(ctx, "assigneeUserType", "time.errors.workforceRequired");
      if (!OBJECT_ID.test(value.assigneeId)) add(ctx, "assigneeId", "time.errors.personRequired");
      if (!OBJECT_ID.test(value.siteId)) add(ctx, "siteId", "time.errors.siteRequired");
      if (!OBJECT_ID.test(value.shiftId)) add(ctx, "shiftId", "time.errors.shiftRequired");
      if (!YMD.test(value.fromDate)) add(ctx, "fromDate", "time.errors.fromRequired");
      else if (!editing && value.fromDate < today) add(ctx, "fromDate", "time.errors.pastDay");
      if (!YMD.test(value.toDate)) add(ctx, "toDate", "time.errors.toRequired");
      else if (value.toDate < today) add(ctx, "toDate", "time.errors.pastDay");
      else if (YMD.test(value.fromDate) && value.toDate < value.fromDate) add(ctx, "toDate", "time.errors.toBeforeFrom");
    });
}
export type ScheduleValues = z.infer<ReturnType<typeof scheduleSchema>>;

export function changePeriodSchema(today: string) {
  return z
    .object({
      assigneeUserType: text,
      siteId: text,
      assigneeIds: text,
      schedulingId: text,
      fromDate: text,
      toDate: text,
      shiftId: text,
      shiftName: text,
      startTime: text,
      endTime: text,
    })
    .superRefine((value, ctx) => {
      if (value.assigneeUserType !== "5" && value.assigneeUserType !== "8") add(ctx, "assigneeUserType", "time.errors.workforceRequired");
      if (!OBJECT_ID.test(value.siteId)) add(ctx, "siteId", "time.errors.siteRequired");
      if (idList(value.assigneeIds).length === 0) add(ctx, "assigneeIds", "time.errors.peopleRequired");
      if (!YMD.test(value.fromDate)) add(ctx, "fromDate", "time.errors.fromRequired");
      else if (value.fromDate < today) add(ctx, "fromDate", "time.errors.pastDay");
      if (!YMD.test(value.toDate)) add(ctx, "toDate", "time.errors.toRequired");
      else if (YMD.test(value.fromDate) && value.toDate < value.fromDate) add(ctx, "toDate", "time.errors.toBeforeFrom");
      if (value.shiftId === "new") {
        if (!STANDARD_SHIFT_NAMES.includes(value.shiftName as (typeof STANDARD_SHIFT_NAMES)[number])) add(ctx, "shiftName", "time.errors.shiftNameRequired");
      } else if (!OBJECT_ID.test(value.shiftId)) {
        // The times come from the chosen shift: "Choose a shift." says it all.
        add(ctx, "shiftId", "time.errors.shiftRequired");
        return;
      }
      if (!HHMM.test(value.startTime)) add(ctx, "startTime", "time.errors.timeRequired");
      if (!HHMM.test(value.endTime)) add(ctx, "endTime", "time.errors.timeRequired");
      else if (value.endTime === value.startTime) add(ctx, "endTime", "time.errors.sameTimes");
    });
}
export type ChangePeriodValues = z.infer<ReturnType<typeof changePeriodSchema>>;

/** Edit a session's times (POST /attendance/manual/update, once per changed time). */
export const sessionTimesSchema = z
  .object({ checkIn: text, checkOut: text, editOut: text })
  .superRefine((value, ctx) => {
    if (!HHMM.test(value.checkIn)) add(ctx, "checkIn", "time.errors.timeRequired");
    if (value.editOut === "1" && value.checkOut && !HHMM.test(value.checkOut)) add(ctx, "checkOut", "time.errors.timeRequired");
  });
export type SessionTimesValues = z.infer<typeof sessionTimesSchema>;

/** A manual entry for a past day (POST /attendance/manual/create). */
export const manualEntrySchema = z
  .object({ actionType: text, checkInTime: text, checkOutTime: text, penaltyAmount: text, reason: text })
  .superRefine((value, ctx) => {
    if (!["1", "2", "3"].includes(value.actionType)) add(ctx, "actionType", "time.errors.actionRequired");
    if (value.actionType !== "3") {
      if (!HHMM.test(value.checkInTime)) add(ctx, "checkInTime", "time.errors.timeRequired");
      if (!HHMM.test(value.checkOutTime)) add(ctx, "checkOutTime", "time.errors.timeRequired");
    }
    if (value.actionType === "1") checkAmount(ctx, "penaltyAmount", value.penaltyAmount);
    checkReason(ctx, "reason", value.reason);
  });
export type ManualEntryValues = z.infer<typeof manualEntrySchema>;

function checkAmount(ctx: Ctx, path: string, value: string) {
  const amount = value.trim();
  if (!amount) add(ctx, path, "time.errors.amountRequired");
  else if (!AMOUNT.test(amount)) add(ctx, path, "time.errors.amountFormat");
  else if (Number(amount) <= 0) add(ctx, path, "time.errors.amountPositive");
}

function checkReason(ctx: Ctx, path: string, value: string) {
  const reason = value.trim();
  if (!reason) add(ctx, path, "time.errors.reasonRequired");
  else if (reason.length < REASON_MIN || reason.length > REASON_MAX) add(ctx, path, "time.errors.reasonLength");
}

/** Refuse a late check-in or early check-out (POST /attendance/approval/reject). */
export const approvalRejectSchema = z
  .object({ rejectionActionType: text, penaltyOptionId: text, penaltyAmount: text, rejectionReason: text })
  .superRefine((value, ctx) => {
    if (!["1", "2", "3"].includes(value.rejectionActionType)) add(ctx, "rejectionActionType", "time.errors.actionRequired");
    if (value.rejectionActionType === "3") {
      if (!OBJECT_ID.test(value.penaltyOptionId)) add(ctx, "penaltyOptionId", "time.errors.penaltyOptionRequired");
      checkAmount(ctx, "penaltyAmount", value.penaltyAmount);
    }
    checkReason(ctx, "rejectionReason", value.rejectionReason);
  });
export type ApprovalRejectValues = z.infer<typeof approvalRejectSchema>;

/** Approve a manual entry with the chosen outcome (POST /attendance/manual/approve). */
export function manualApproveSchema(simple: boolean) {
  return z
    .object({ appliedActionType: text, appliedCheckInTime: text, appliedCheckOutTime: text, appliedPenaltyAmount: text })
    .superRefine((value, ctx) => {
      if (simple) return;
      if (!["1", "2", "3"].includes(value.appliedActionType)) add(ctx, "appliedActionType", "time.errors.actionRequired");
      if (value.appliedActionType !== "3") {
        if (!HHMM.test(value.appliedCheckInTime)) add(ctx, "appliedCheckInTime", "time.errors.timeRequired");
        if (!HHMM.test(value.appliedCheckOutTime)) add(ctx, "appliedCheckOutTime", "time.errors.timeRequired");
      }
      if (value.appliedActionType === "1") checkAmount(ctx, "appliedPenaltyAmount", value.appliedPenaltyAmount);
    });
}
export type ManualApproveValues = z.infer<ReturnType<typeof manualApproveSchema>>;

export const reasonSchema = z
  .object({ rejectionReason: text })
  .superRefine((value, ctx) => checkReason(ctx, "rejectionReason", value.rejectionReason));
export type ReasonValues = z.infer<typeof reasonSchema>;

/**
 * Take back a day's final outcome. `choose`: the day had an earlier outcome, so the person picks
 * what the day becomes (approve it, or keep the earlier one).
 */
export function revokeSchema(choose: boolean) {
  return z
    .object({ revokeReason: text, attendanceAction: text })
    .superRefine((value, ctx) => {
      const reason = value.revokeReason.trim();
      if (!reason) add(ctx, "revokeReason", "time.errors.revokeReasonRequired");
      else if (!LATIN_LETTER.test(reason)) add(ctx, "revokeReason", "time.errors.revokeReasonLatin");
      if (choose && value.attendanceAction !== "approve" && value.attendanceAction !== "keep_previous") {
        add(ctx, "attendanceAction", "time.errors.revokeChoiceRequired");
      }
    });
}
export type RevokeValues = z.infer<ReturnType<typeof revokeSchema>>;

/** Review a missed selfie (POST /selfie-reminders/:id/review). */
export const selfieReviewSchema = z
  .object({ decision: text, reviewAction: text, penaltyOptionId: text, penaltyAmount: text, reviewNotes: text })
  .superRefine((value, ctx) => {
    if (value.decision !== "1" && value.decision !== "2") add(ctx, "decision", "time.errors.decisionRequired");
    const notes = value.reviewNotes.trim();
    if (notes.length < SELFIE_NOTE_MIN) add(ctx, "reviewNotes", "time.errors.selfieNoteLength");
    else if (notes.length > SELFIE_NOTE_MAX) add(ctx, "reviewNotes", "time.errors.selfieNoteMax");
    if (value.decision === "2") {
      if (!["1", "2", "3"].includes(value.reviewAction)) add(ctx, "reviewAction", "time.errors.actionRequired");
      if (value.reviewAction === "3") {
        if (!OBJECT_ID.test(value.penaltyOptionId)) add(ctx, "penaltyOptionId", "time.errors.penaltyOptionRequired");
        checkAmount(ctx, "penaltyAmount", value.penaltyAmount);
      }
    }
  });
export type SelfieReviewValues = z.infer<typeof selfieReviewSchema>;

/** Send a selfie request now (POST /selfie-reminders/send). 1 one employee, 2 several, 3 a site, 4 several sites. */
export const selfieSendSchema = z
  .object({ targetType: text, guardId: text, guardIds: text, siteId: text, siteIds: text })
  .superRefine((value, ctx) => {
    if (value.targetType === "1" && !OBJECT_ID.test(value.guardId)) add(ctx, "guardId", "time.errors.personRequired");
    else if (value.targetType === "2" && idList(value.guardIds).length === 0) add(ctx, "guardIds", "time.errors.peopleRequired");
    else if (value.targetType === "3" && !OBJECT_ID.test(value.siteId)) add(ctx, "siteId", "time.errors.siteRequired");
    else if (value.targetType === "4" && idList(value.siteIds).length === 0) add(ctx, "siteIds", "time.errors.sitesRequired");
    else if (!["1", "2", "3", "4"].includes(value.targetType)) add(ctx, "targetType", "time.errors.targetRequired");
  });
export type SelfieSendValues = z.infer<typeof selfieSendSchema>;

/** Ask colleagues to confirm an employee is at the site (POST /peer-verifications and /:id/reassign). */
export function peerAssignSchema(reassign: boolean) {
  return z
    .object({ siteId: text, guardId: text, colleagueIds: text, deadlineMinutes: text })
    .superRefine((value, ctx) => {
      if (!reassign) {
        if (!OBJECT_ID.test(value.siteId)) add(ctx, "siteId", "time.errors.siteRequired");
        if (!OBJECT_ID.test(value.guardId)) add(ctx, "guardId", "time.errors.personRequired");
      }
      const colleagues = idList(value.colleagueIds);
      if (colleagues.length === 0) add(ctx, "colleagueIds", "time.errors.colleaguesRequired");
      else if (colleagues.length > PEER_COLLEAGUES_MAX) add(ctx, "colleagueIds", "time.errors.colleaguesMax");
      const minutes = Number(value.deadlineMinutes);
      if (!/^\d+$/.test(value.deadlineMinutes.trim()) || minutes < PEER_DEADLINE_MIN || minutes > PEER_DEADLINE_MAX) {
        add(ctx, "deadlineMinutes", "time.errors.deadlineRange");
      }
    });
}
export type PeerAssignValues = z.infer<ReturnType<typeof peerAssignSchema>>;

export const peerCloseSchema = z
  .object({ reviewNote: text })
  .superRefine((value, ctx) => {
    if (value.reviewNote.trim().length > PEER_NOTE_MAX) add(ctx, "reviewNote", "time.errors.noteMax");
  });
export type PeerCloseValues = z.infer<typeof peerCloseSchema>;
