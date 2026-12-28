/** Statuses of the leave, payroll and penalty pages as plain words (dictionary keys) and a colour tone. */
import type { Label } from "@/lib/time/labels";

import { LEAVE, PENALTY, TASK_DECISION, type Leave, type MonthStatus } from "./model";

/** The company's decision (the status the list leads with). */
export function leaveLabel(row: Pick<Leave, "cancelled" | "companyStatus">): Label {
  if (row.cancelled) return { tone: "neutral", key: "pay.leave.status.cancelled" };
  if (row.companyStatus === LEAVE.approved) return { tone: "success", key: "pay.leave.status.approved" };
  if (row.companyStatus === LEAVE.refused) return { tone: "danger", key: "pay.leave.status.refused" };
  return { tone: "pending", key: "pay.leave.status.pending" };
}

/** The site's review, before the company decides. */
export function siteLeaveLabel(status: number): Label {
  if (status === LEAVE.approved) return { tone: "success", key: "pay.leave.status.approved" };
  if (status === LEAVE.refused) return { tone: "danger", key: "pay.leave.status.refused" };
  if (status === LEAVE.escalated) return { tone: "progress", key: "pay.leave.status.escalated" };
  if (status === LEAVE.cancelled) return { tone: "neutral", key: "pay.leave.status.cancelled" };
  return { tone: "pending", key: "pay.leave.status.pending" };
}

export function penaltyLabel(status: number): Label {
  if (status === PENALTY.approved) return { tone: "success", key: "pay.penalties.status.approved" };
  if (status === PENALTY.refused) return { tone: "danger", key: "pay.penalties.status.refused" };
  if (status === PENALTY.revoked) return { tone: "neutral", key: "pay.penalties.status.revoked" };
  return { tone: "pending", key: "pay.penalties.status.pending" };
}

export function taskDecisionLabel(decision: number | null): Label {
  if (decision === TASK_DECISION.applied) return { tone: "danger", key: "pay.taskPenalties.decision.applied" };
  if (decision === TASK_DECISION.waived) return { tone: "info", key: "pay.taskPenalties.decision.waived" };
  if (decision === TASK_DECISION.revoked) return { tone: "neutral", key: "pay.taskPenalties.decision.revoked" };
  return { tone: "pending", key: "pay.taskPenalties.decision.none" };
}

/** A month card: the server's status, or "current" and "upcoming" for months that have not ended. */
export function monthLabel(row: Pick<MonthStatus, "status">, state: "past" | "current" | "upcoming"): Label {
  if (state === "current") return { tone: "info", key: "pay.run.month.current" };
  if (state === "upcoming") return { tone: "neutral", key: "pay.run.month.upcoming" };
  if (row.status === "COMPLETED") return { tone: "success", key: "pay.run.month.completed" };
  if (row.status === "PARTIAL") return { tone: "progress", key: "pay.run.month.partial" };
  if (row.status === "NO_EMPLOYEES") return { tone: "neutral", key: "pay.run.month.nobody" };
  return { tone: "pending", key: "pay.run.month.pending" };
}

export const releasedLabel = (released: boolean): Label =>
  released ? { tone: "success", key: "pay.run.released" } : { tone: "pending", key: "pay.run.notReleased" };

/** A payroll month (YYYY-MM) in words, for example "November 2026", with Latin digits. */
export function monthText(month: string, intlLocale: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return "";
  return new Intl.DateTimeFormat(intlLocale, { month: "long", year: "numeric", timeZone: "UTC", numberingSystem: "latn" }).format(new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1)));
}
