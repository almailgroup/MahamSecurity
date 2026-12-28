/*
 * An employee's leave (backend controllers/guard/guardLeavePolicyController.ts):
 * - GET /gaurd/:id/leave-balances → `{ assignment: { policyName, effectiveFrom } | null,
 *   leaveBalances: [{ leaveCode, leaveName, allocatedDays, takenDays, remainingDays }] }`;
 * - GET /gaurd/:id/leave-policy/can-change → `{ canChange, reason }` (`reason` is an untranslated key);
 * - PUT /gaurd/:id/leave-policy/change { newPolicyId } → a preview with `oldLeaveSummary` and
 *   `newLeaveSummary` (`[{ leaveCode, leaveName, allocated, taken, remaining }]`);
 * - POST /gaurd/:id/leave-policy/confirm { newPolicyId, leaveBalanceOverrides?: [{ leaveCode, allocatedDays }] }.
 */

type Row = Record<string, unknown>;
const isRecord = (value: unknown): value is Row => typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown) => (typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "");
const num = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export type LeaveBalance = { code: string; name: string; allocated: number; taken: number; remaining: number };
export type LeaveBalances = { policyName: string; since: string; balances: LeaveBalance[] };

export function toLeaveBalances(data: unknown): LeaveBalances {
  const record = isRecord(data) ? data : {};
  const assignment = isRecord(record.assignment) ? record.assignment : null;
  const balances = (Array.isArray(record.leaveBalances) ? record.leaveBalances : []).filter(isRecord).map((row) => ({
    code: str(row.leaveCode),
    name: str(row.leaveName) || str(row.leaveCode),
    allocated: num(row.allocatedDays),
    taken: num(row.takenDays),
    remaining: num(row.remainingDays ?? num(row.allocatedDays) - num(row.takenDays)),
  }));
  return { policyName: assignment ? str(assignment.policyName) : "", since: assignment ? str(assignment.effectiveFrom) : "", balances };
}

export type PolicySummaryRow = { code: string; name: string; allocated: number; taken: number; remaining: number };
export type PolicyPreview = { newPolicyId: string; newPolicyName: string; current: PolicySummaryRow[]; next: PolicySummaryRow[] };

const summaryRows = (value: unknown): PolicySummaryRow[] =>
  (Array.isArray(value) ? value : []).filter(isRecord).map((row) => ({
    code: str(row.leaveCode),
    name: str(row.leaveName) || str(row.leaveCode),
    allocated: num(row.allocated ?? row.allocatedDays),
    taken: num(row.taken ?? row.takenDays),
    remaining: num(row.remaining ?? row.remainingDays),
  }));

export function toPolicyPreview(data: unknown): PolicyPreview | null {
  if (!isRecord(data)) return null;
  return {
    newPolicyId: str(data.newPolicyId),
    newPolicyName: str(data.newPolicyName),
    current: summaryRows(data.oldLeaveSummary),
    next: summaryRows(data.newLeaveSummary).filter((row) => row.code),
  };
}

export const LEAVE_CODE_PATTERN = /^[A-Z]{1,10}$/;
export const ALLOCATED_MAX = 365;

/**
 * The days the person typed for each new leave type, checked like the confirm validator (0–365)
 * and the old dialog (never more than the new policy gives). Only changed values are sent.
 */
export function leaveOverrides(
  next: PolicySummaryRow[],
  typed: Record<string, string>,
): { ok: true; overrides: { leaveCode: string; allocatedDays: number }[] } | { ok: false; code: string } {
  const overrides: { leaveCode: string; allocatedDays: number }[] = [];
  for (const row of next) {
    const raw = (typed[row.code] ?? "").trim();
    if (raw === "") continue;
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(raw)) return { ok: false, code: row.code };
    const days = Number(raw);
    if (days < 0 || days > ALLOCATED_MAX || days > row.allocated) return { ok: false, code: row.code };
    if (days !== row.allocated && LEAVE_CODE_PATTERN.test(row.code)) overrides.push({ leaveCode: row.code, allocatedDays: days });
  }
  return { ok: true, overrides };
}
