"use server";

import { refresh } from "next/cache";

import { ok, type ActionResult } from "@/lib/action-result";
import { readSelfieFilters, selfieQuery } from "@/lib/time/filters";
import { toOptions, type Option } from "@/lib/time/model";
import { arr, instant, num, obj, str } from "@/lib/time/read";
import { idList, OBJECT_ID, peerAssignSchema, peerCloseSchema, revokeSchema, selfieReviewSchema, selfieSendSchema } from "@/lib/time/schemas";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { downloadFromBackend, type DownloadedFile } from "../api/download";
import { timeCall, timeSession } from "../time-access";
import { fieldMessages } from "../team-access";

/*
 * Selfie requests (people inventory §4.11) and peer checks (§4.10). Reviewing a missed selfie needs
 * only `missed_selfie_list` on the server; sending one needs `missed_selfie_send`; taking back a
 * day's final outcome needs `penalty_review`.
 */

/* Selfie requests -------------------------------------------------------------------------- */

/** GET /selfie-reminders/checked-in-guards: the people at work now, who can get a request. */
export async function loadSelfieGuards(): Promise<ActionResult<Option[]>> {
  const result = await timeCall<unknown>("selfieSend", "/selfie-reminders/checked-in-guards", {});
  if (!result.ok) return result;
  return ok(toOptions(result.data.data));
}

/**
 * POST /selfie-reminders/send. Several people go as `targetType` 1 with `guardIds` (the old form did
 * the same); a site is 3 with its id; several sites 4 with `siteIds`.
 */
export async function sendSelfieRequest(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const checked = selfieSendSchema.safeParse({
    targetType: text(values.targetType, 1),
    guardId: text(values.guardId, 64),
    guardIds: text(values.guardIds, 5000),
    siteId: text(values.siteId, 64),
    siteIds: text(values.siteIds, 5000),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const send = checked.data;
  const guards = idList(send.guardIds);
  const body =
    send.targetType === "1"
      ? { targetType: 1, targetId: send.guardId }
      : send.targetType === "2"
        ? { targetType: 1, guardIds: guards, ...(guards.length === 1 ? { targetId: guards[0] } : {}) }
        : send.targetType === "3"
          ? { targetType: 3, targetId: send.siteId }
          : { targetType: 4, siteIds: idList(send.siteIds) };
  const result = await timeCall("selfieSend", "/selfie-reminders/send", { method: "POST", body });
  if (!result.ok) return result;
  refresh();
  return ok(null, result.data.message || t("time.selfies.sent"));
}

/** POST /selfie-reminders/:id/review: accept with a note, or refuse with the day's outcome. */
export async function reviewSelfie(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("time.errors.notFound"));
  const checked = selfieReviewSchema.safeParse({
    decision: text(values.decision, 1),
    reviewAction: text(values.reviewAction, 1),
    penaltyOptionId: text(values.penaltyOptionId, 64),
    penaltyAmount: text(values.penaltyAmount, 20),
    reviewNotes: text(values.reviewNotes, 2100),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const review = checked.data;
  const refused = review.decision === "2";
  const penalty = refused && review.reviewAction === "3";
  const result = await timeCall("selfieReview", `/selfie-reminders/${id}/review`, {
    method: "POST",
    body: {
      decision: Number(review.decision),
      reviewNotes: review.reviewNotes.trim(),
      reviewAction: refused ? Number(review.reviewAction) : undefined,
      penaltyOptionId: penalty ? review.penaltyOptionId : undefined,
      penaltyAmount: penalty ? Number(review.penaltyAmount) : undefined,
    },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, t(refused ? "time.selfies.refused" : "time.selfies.accepted"));
}

/** POST /selfie-reminders/:id/revoke. */
export async function revokeSelfie(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  const choose = values.choose === true;
  if (!OBJECT_ID.test(id)) return failWith(t("time.errors.notFound"));
  const checked = revokeSchema(choose).safeParse({ revokeReason: text(values.revokeReason, 600), attendanceAction: text(values.attendanceAction, 20) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const result = await timeCall("penaltyReview", `/selfie-reminders/${id}/revoke`, {
    method: "POST",
    body: { revokeReason: checked.data.revokeReason.trim(), attendanceAction: choose ? checked.data.attendanceAction : "approve" },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("time.revoke.done"));
}

export type SelfieHistoryEntry = { id: string; event: number; action: number | null; amount: number | null; remark: string; by: string; at: string };

/** GET /selfie-reminders/:id/action-history. */
export async function loadSelfieHistory(input: unknown): Promise<ActionResult<SelfieHistoryEntry[]>> {
  const { t } = await actionContext();
  const id = text(record(input).id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("time.errors.notFound"));
  const result = await timeCall<unknown>("selfies", `/selfie-reminders/${id}/action-history`, {});
  if (!result.ok) return result;
  return ok(
    arr(obj(result.data.data).history).map((entry, index) => {
      const row = obj(entry);
      return {
        id: str(row._id) || String(index),
        event: num(row.eventType) ?? 0,
        action: num(row.newReviewAction),
        amount: num(row.newPenaltyAmount),
        remark: str(row.remark),
        by: str(row.performedByName),
        at: instant(row.performedAt),
      };
    }),
  );
}

/** GET /selfie-reminders/missed/export for the tab and filters shown now. */
export async function exportSelfies(input: unknown): Promise<ActionResult<DownloadedFile>> {
  const { lang } = await actionContext();
  const session = await timeSession("selfies");
  if ("ok" in session) return session;
  const values = record(input);
  const format = values.format === "pdf" ? 2 : 1;
  const filters = readSelfieFilters(record(values.filters) as Record<string, string>);
  return downloadFromBackend(
    "/selfie-reminders/missed/export",
    { lang, query: { ...selfieQuery(filters), page: undefined, limit: undefined, exportType: format }, fallbackName: format === 2 ? "selfie-requests.pdf" : "selfie-requests.xlsx" },
    session,
  );
}

/* Peer checks ------------------------------------------------------------------------------ */

/** GET /peer-verifications/sites: the active sites the viewer can assign at. */
export async function loadPeerSites(): Promise<ActionResult<Option[]>> {
  const result = await timeCall<unknown>("peerAssign", "/peer-verifications/sites", {});
  if (!result.ok) return result;
  return ok(toOptions(result.data.data));
}

/** GET /peer-verifications/checked-in-guards?siteId=: employees at work at that site now. */
export async function loadPeerGuards(input: unknown): Promise<ActionResult<Option[]>> {
  const { t } = await actionContext();
  const siteId = text(record(input).siteId, 64);
  if (!OBJECT_ID.test(siteId)) return failWith(t("time.errors.siteRequired"));
  const result = await timeCall<unknown>("peerAssign", "/peer-verifications/checked-in-guards", { query: { siteId } });
  if (!result.ok) return result;
  return ok(toOptions(result.data.data));
}

/** GET /peer-verifications/colleagues: who else is at work at the site (for a new check or "Assign again"). */
export async function loadPeerColleagues(input: unknown): Promise<ActionResult<Option[]>> {
  const { t } = await actionContext();
  const values = record(input);
  const guardId = text(values.guardId, 64);
  const siteId = text(values.siteId, 64);
  const peerVerificationId = text(values.peerVerificationId, 64);
  if (!OBJECT_ID.test(guardId)) return failWith(t("time.errors.personRequired"));
  const result = await timeCall<unknown>(OBJECT_ID.test(peerVerificationId) ? "peerReassign" : "peerAssign", "/peer-verifications/colleagues", {
    query: {
      guardId,
      siteId: OBJECT_ID.test(siteId) ? siteId : undefined,
      peerVerificationId: OBJECT_ID.test(peerVerificationId) ? peerVerificationId : undefined,
    },
  });
  if (!result.ok) return result;
  return ok(toOptions(obj(result.data.data).colleagues));
}

/** POST /peer-verifications or /peer-verifications/:id/reassign. */
export async function assignPeerCheck(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  const reassign = OBJECT_ID.test(id);
  const checked = peerAssignSchema(reassign).safeParse({
    siteId: text(values.siteId, 64),
    guardId: text(values.guardId, 64),
    colleagueIds: text(values.colleagueIds, 2000),
    deadlineMinutes: text(values.deadlineMinutes, 4),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const body = { colleagueIds: idList(checked.data.colleagueIds), deadlineMinutes: Number(checked.data.deadlineMinutes) };
  const result = reassign
    ? await timeCall("peerReassign", `/peer-verifications/${id}/reassign`, { method: "POST", body })
    : await timeCall("peerAssign", "/peer-verifications", { method: "POST", body: { ...body, siteId: checked.data.siteId, guardId: checked.data.guardId } });
  if (!result.ok) return result;
  refresh();
  return ok(null, t(reassign ? "time.peer.reassigned" : "time.peer.assigned"));
}

/** POST /peer-verifications/:id/close with an optional note. */
export async function closePeerCheck(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("time.errors.notFound"));
  const checked = peerCloseSchema.safeParse({ reviewNote: text(values.reviewNote, 600) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const note = checked.data.reviewNote.trim();
  const result = await timeCall("peerClose", `/peer-verifications/${id}/close`, { method: "POST", body: note ? { reviewNote: note } : {} });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("time.peer.closed"));
}
