/** Statuses and outcomes of the time pages as plain words (dictionary keys) and a colour tone. */
import type { StatusTone } from "@/components/ui/status-badge";
import type { MessageKey } from "@/i18n/types";

import { APPROVAL, MANUAL_STATUS, PEER, SELFIE, type ScheduleState } from "./model";

export type Label = { tone: StatusTone; key: MessageKey };

export const scheduleLabel = (state: ScheduleState): Label =>
  ({
    cancelled: { tone: "neutral", key: "time.scheduling.state.cancelled" },
    upcoming: { tone: "info", key: "time.scheduling.state.upcoming" },
    running: { tone: "success", key: "time.scheduling.state.running" },
    ended: { tone: "neutral", key: "time.scheduling.state.ended" },
  })[state] as Label;

/** AttendanceApprovalStatus (approvals, selfie requests). */
export function approvalLabel(status: number): Label {
  if (status === APPROVAL.approved) return { tone: "success", key: "time.status.approved" };
  if (status === APPROVAL.rejected) return { tone: "danger", key: "time.status.refused" };
  if (status === APPROVAL.escalated) return { tone: "progress", key: "time.status.escalated" };
  return { tone: "pending", key: "time.status.pending" };
}

export function manualLabel(status: number): Label {
  switch (status) {
    case MANUAL_STATUS.applied:
      return { tone: "success", key: "time.manual.status.applied" };
    case MANUAL_STATUS.rejected:
      return { tone: "danger", key: "time.manual.status.refused" };
    case MANUAL_STATUS.cancelled:
      return { tone: "neutral", key: "time.manual.status.cancelled" };
    case MANUAL_STATUS.superseded:
      return { tone: "neutral", key: "time.manual.status.replaced" };
    case MANUAL_STATUS.revoked:
      return { tone: "info", key: "time.manual.status.revoked" };
    default:
      return { tone: "pending", key: "time.manual.status.pending" };
  }
}

/** SelfieReminderStatus. */
export function selfieLabel(status: number): Label {
  switch (status) {
    case SELFIE.sent:
      return { tone: "info", key: "time.selfies.status.sent" };
    case SELFIE.responded:
      return { tone: "success", key: "time.selfies.status.responded" };
    case SELFIE.warning:
      return { tone: "pending", key: "time.selfies.status.warning" };
    case SELFIE.reason:
      return { tone: "pending", key: "time.selfies.status.reason" };
    case SELFIE.missed:
      return { tone: "danger", key: "time.selfies.status.missed" };
    case SELFIE.resolved:
      return { tone: "neutral", key: "time.selfies.status.resolved" };
    default:
      return { tone: "neutral", key: "time.selfies.status.waiting" };
  }
}

export function peerLabel(status: number): Label {
  if (status === PEER.verified) return { tone: "success", key: "time.peer.status.verified" };
  if (status === PEER.failed) return { tone: "danger", key: "time.peer.status.failed" };
  if (status === PEER.closed) return { tone: "neutral", key: "time.peer.status.closed" };
  return { tone: "pending", key: "time.peer.status.pending" };
}

export const peerReasonKey = (reason: number | null): MessageKey | null =>
  reason === 1 ? "time.peer.reason.deadline" : reason === 2 ? "time.peer.reason.outside" : reason === 3 ? "time.peer.reason.checkedOut" : null;

/** DailyAttendanceStatus; a week off shows as such. */
export function dayLabel(status: number | null, weekOff: boolean): Label {
  if (weekOff || status === 5) return { tone: "neutral", key: "time.attendance.status.weekOff" };
  switch (status) {
    case 1:
      return { tone: "success", key: "time.attendance.status.present" };
    case 2:
      return { tone: "danger", key: "time.attendance.status.absent" };
    case 3:
      return { tone: "info", key: "time.attendance.status.leave" };
    case 4:
      return { tone: "info", key: "time.attendance.status.holiday" };
    case 6:
      return { tone: "progress", key: "time.attendance.status.scheduled" };
    default:
      return { tone: "neutral", key: "time.attendance.status.notAvailable" };
  }
}

/** Day outcomes: refusal actions of approvals (1 absent, 2 half day, 3 penalty). */
export const rejectActionKey = (action: number | null): MessageKey | null =>
  action === 1 ? "time.outcome.absent" : action === 2 ? "time.outcome.halfDay" : action === 3 ? "time.outcome.penalty" : null;

/** Manual entry actions (1 penalty, 2 half day, 3 absent, 4 delete session, 5 edit session). */
export const manualActionKey = (action: number | null): MessageKey | null =>
  action === 1
    ? "time.outcome.penalty"
    : action === 2
      ? "time.outcome.halfDay"
      : action === 3
        ? "time.outcome.absent"
        : action === 4
          ? "time.outcome.deleteSession"
          : action === 5
            ? "time.outcome.editSession"
            : null;

/** Selfie review actions (1 absent, 2 half day, 3 penalty). */
export const selfieActionKey = rejectActionKey;

/** dayFinalActionType on the daily row uses the approval refusal numbers. */
export const finalActionKey = rejectActionKey;
