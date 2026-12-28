/**
 * Leave, leave policies, payroll and penalties as the pages use them, read from the backend's answers
 * (backend/src/controllers/attendance/leaveController.ts, companyLeavePolicy, payroll, penalty). Pure.
 */
import { ymdInZone } from "@/lib/companies/dates";
import { arr, idOf, instant, num, obj, str, type Raw } from "@/lib/time/read";
import { pictureUrl, type PreviousFinal, type Workforce } from "@/lib/time/model";

const YMD = /^\d{4}-\d{2}-\d{2}$/;
const bool = (value: unknown) => value === true || value === 1 || value === "true";
const amount = (value: unknown) => num(value) ?? 0;
/** A stored day (midnight in the company zone, or YYYY-MM-DD) as YYYY-MM-DD in the company zone. */
const dayOf = (value: unknown, zone: string) => {
  const text = str(value);
  if (YMD.test(text)) return text;
  return text ? ymdInZone(text, zone) : "";
};
const titleIn = (value: unknown, lang: string) => (typeof value === "string" ? value : str(obj(value)[lang]) || str(obj(value).en));
const nameOf = (value: unknown) => str(obj(value).name);

/* Leave ---------------------------------------------------------------------------------------- */

/** LeaveStatus on the site and company steps; 99 is the list filter for cancelled requests. */
export const LEAVE = { pending: 1, approved: 2, refused: 3, escalated: 4, cancelled: 99 } as const;
/** LeaveDurationType. */
export const DURATION = { firstHalf: 1, secondHalf: 2, fullDay: 3 } as const;

export type LeaveDay = { date: string; duration: number };
export type LeaveDocument = { id: string; name: string; url: string };
export type LeaveChange = { by: string; action: string; at: string; before: LeaveSnapshot; after: LeaveSnapshot };
export type LeaveSnapshot = { from: string; to: string; days: number | null; reason: string; type: string };

export type Leave = {
  id: string;
  person: { id: string; name: string; email: string; active: boolean };
  typeId: string;
  typeName: string;
  typeCode: string;
  days: LeaveDay[];
  from: string;
  to: string;
  totalDays: number;
  reason: string;
  siteStatus: number;
  companyStatus: number;
  cancelled: boolean;
  policyChanged: boolean;
  salaryReleased: boolean;
  site: { id: string; name: string } | null;
  appliedBy: string;
  createdAt: string;
  siteActionAt: string;
  companyActionAt: string;
  siteReason: string;
  companyReason: string;
  siteBy: string;
  companyBy: string;
  cancelledAt: string;
  cancelledBy: string;
  documents: LeaveDocument[];
  history: LeaveChange[];
};

function snapshot(value: unknown, zone: string): LeaveSnapshot {
  const row = obj(value);
  const dates = arr(row.leaveDate).map((entry) => dayOf(obj(entry).date, zone)).filter(Boolean).sort();
  return { from: dates[0] ?? "", to: dates.at(-1) ?? "", days: num(row.totalDays), reason: str(row.reason), type: str(row.leaveName) };
}

export function toLeave(value: unknown, zone: string, imageBase = ""): Leave {
  const row = obj(value);
  const user = obj(row.userId ?? row.user);
  const days = arr(row.leaveDate)
    .map((entry) => ({ date: dayOf(obj(entry).date, zone), duration: num(obj(entry).durationType) ?? DURATION.fullDay }))
    .filter((entry) => entry.date)
    .sort((a, b) => a.date.localeCompare(b.date));
  const documents = [...arr(row.documents), ...arr(row.document)].map((entry) => {
    const doc = obj(entry);
    const key = str(doc.fileUrl);
    return { id: idOf(doc) || key, name: str(doc.name) || key.split("/").at(-1) || "", url: key.startsWith("http") ? key : imageBase && key ? `${imageBase}/${key}` : "" };
  });
  const status = num(row.status);
  const siteId = idOf(row.siteId);
  return {
    id: idOf(row),
    person: { id: idOf(user), name: str(user.name), email: str(user.email), active: (num(user.isActive) ?? 1) === 1 && (num(user.isDeleted) ?? 0) === 0 },
    typeId: idOf(row.companyLeaveTypeId),
    typeName: str(row.leaveName),
    typeCode: str(row.leaveCode),
    days,
    from: days[0]?.date ?? "",
    to: days.at(-1)?.date ?? "",
    totalDays: amount(row.totalDays),
    reason: str(row.reason),
    siteStatus: num(row.siteStatus) ?? LEAVE.pending,
    companyStatus: num(row.companyStatus) ?? LEAVE.pending,
    cancelled: bool(row.isCancelled) || status === LEAVE.cancelled,
    policyChanged: bool(row.isPolicyChanged),
    salaryReleased: bool(row.isSalaryReleased),
    site: siteId || str(row.siteName) ? { id: siteId, name: str(row.siteName) || nameOf(row.siteId) } : null,
    appliedBy: nameOf(row.appliedBy),
    createdAt: instant(row.createdAt),
    siteActionAt: instant(row.siteActionAt),
    companyActionAt: instant(row.companyActionAt),
    siteReason: str(row.siteRejectionReason),
    companyReason: str(row.companyRejectionReason) || str(row.rejectionReason),
    siteBy: nameOf(row.siteActionBy),
    companyBy: nameOf(row.companyActionBy) || nameOf(row.approvedBy),
    cancelledAt: instant(row.cancelledAt),
    cancelledBy: nameOf(row.cancelledBy),
    documents: documents.filter((doc) => doc.name),
    history: arr(row.editHistory).map((entry) => {
      const change = obj(entry);
      return { by: nameOf(change.actionBy), action: str(change.action), at: instant(change.createdAt), before: snapshot(change.before, zone), after: snapshot(change.after, zone) };
    }),
  };
}

/** The 1st of last month (YYYY-MM-DD), the oldest day a cancelled leave may start. */
export function firstOfLastMonth(today: string): string {
  const [year, month] = today.split("-").map(Number) as [number, number];
  const previous = month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
  return `${previous.year}-${String(previous.month).padStart(2, "0")}-01`;
}

/** The old client's rules (portal helpers/leaveApprovalStatusHelper.ts); the role check is `canPay`. */
export const canDecideLeave = (row: Leave): boolean =>
  !row.cancelled && row.companyStatus === LEAVE.pending && [LEAVE.approved, LEAVE.refused, LEAVE.escalated].includes(row.siteStatus as 2 | 3 | 4);

export const canEditLeave = (row: Leave): boolean =>
  !row.cancelled && !row.salaryReleased && !row.policyChanged && row.companyStatus !== LEAVE.refused;

export const canCancelLeave = (row: Leave, today: string): boolean => {
  if (row.cancelled || row.policyChanged || row.companyStatus !== LEAVE.approved) return false;
  const oldest = firstOfLastMonth(today);
  return row.days.length > 0 && row.days.every((day) => day.date >= oldest);
};

/* Leave types of a person (GET /gaurd/:id/leave-balances) -------------------------------------- */

export type LeaveTypeChoice = { id: string; name: string; code: string; remaining: number; medical: boolean; notice: boolean };

export function toLeaveTypeChoices(data: unknown): LeaveTypeChoice[] {
  return arr(obj(data).leaveBalances)
    .map((entry) => {
      const row = obj(entry);
      return {
        id: idOf(row.companyLeaveTypeId) || str(row.companyLeaveTypeId),
        name: str(row.leaveName),
        code: str(row.leaveCode),
        remaining: amount(row.remainingDays),
        medical: bool(row.medicalDocumentRequired),
        notice: bool(row.advanceNoticeRequired),
      };
    })
    .filter((entry) => entry.id && entry.name);
}

/* Leave policies ------------------------------------------------------------------------------- */

/** CompanyLeaveYearType and LeavePolicyApplicableFor. */
export const YEAR_TYPES = [1, 2, 3] as const;
export const APPLICABLE_FOR = [1, 2, 3] as const;

export type LeavePolicyRow = { id: string; name: string; yearType: number; applicableFor: number; totalDays: number; createdAt: string };

export function toLeavePolicyRow(value: unknown): LeavePolicyRow {
  const row = obj(value);
  return {
    id: idOf(row),
    name: str(row.policyName),
    yearType: num(row.leaveYearType) ?? 1,
    applicableFor: num(row.applicableFor) ?? 1,
    totalDays: amount(row.totalLeaves ?? row.totalDaysPerYear),
    createdAt: instant(row.createdAt),
  };
}

export type NoticeRule = { leaveDays: number; applyBeforeDays: number };
export type PolicyLeaveType = {
  id: string;
  name: string;
  code: string;
  paid: boolean;
  eligibleAfterDays: number;
  daysPerYear: number;
  carryForwardDays: number;
  medical: boolean;
  notice: boolean;
  noticeRules: NoticeRule[];
  active: boolean;
};
export type LeavePolicy = LeavePolicyRow & { financialYearStart: string; types: PolicyLeaveType[] };

export function toLeavePolicy(data: unknown, zone: string): LeavePolicy {
  const root = obj(data);
  const policy = obj(root.policy);
  const types = arr(root.leaveTypes).map((entry): PolicyLeaveType => {
    const row = obj(entry);
    return {
      id: idOf(row),
      name: str(row.leaveName),
      code: str(row.leaveCode),
      paid: num(row.leaveType) === 1,
      eligibleAfterDays: amount(row.eligibleAfterDays),
      daysPerYear: amount(row.numberOfDaysPerYear ?? row.daysPerYear),
      carryForwardDays: amount(row.carryForwardDays),
      medical: bool(row.medicalDocumentRequired),
      notice: bool(row.advanceNoticeRequired),
      noticeRules: arr(row.advanceNoticeDays).map((rule) => ({ leaveDays: amount(obj(rule).leaveDays), applyBeforeDays: amount(obj(rule).applyBeforeDays) })),
      active: (num(row.status) ?? 1) === 1,
    };
  });
  return {
    ...toLeavePolicyRow({ ...policy, policyName: root.policyName ?? policy.policyName, leaveYearType: root.leaveYearType ?? policy.leaveYearType, applicableFor: root.applicableFor ?? policy.applicableFor }),
    totalDays: types.reduce((sum, type) => sum + type.daysPerYear, 0),
    financialYearStart: dayOf(root.financialYearStart ?? policy.financialYearStart, zone),
    types,
  };
}

/* Payroll -------------------------------------------------------------------------------------- */

export type Bank = { accountNumber: string; holder: string; bankName: string; swift: string };

function toBank(value: unknown): Bank {
  const row = obj(value);
  return { accountNumber: str(row.accountNumber), holder: str(row.accountHolderName), bankName: str(row.bankName), swift: str(row.swiftCode) };
}

export const bankMissing = (bank: Bank): boolean => !bank.accountNumber || !bank.holder || !bank.bankName || !bank.swift;

export type PayrollSetting = {
  id: string;
  person: { id: string; name: string; email: string; deleted: boolean; workforce: Workforce };
  basic: number;
  gross: number;
  net: number;
  /** YYYY-MM */
  effective: string;
  bank: Bank;
};

export function toPayrollSetting(value: unknown): PayrollSetting {
  const row = obj(value);
  const person = obj(row.guardDetails ?? row.assigneeId);
  const effective = str(row.effectedDate);
  return {
    id: idOf(row),
    person: {
      id: idOf(person) || idOf(row.assigneeId),
      name: str(person.name),
      email: str(person.email),
      deleted: num(person.isDeleted) === 1,
      workforce: num(person.userType) === 8 ? "supervisor" : "employee",
    },
    basic: amount(row.basicWage),
    gross: amount(row.grossWage),
    net: amount(row.netWage),
    effective: /^\d{4}-\d{2}/.test(effective) ? effective.slice(0, 7) : "",
    bank: toBank(row.bankDetails),
  };
}

export type SalaryRecord = { basic: number; gross: number; net: number; effective: string; current: boolean };
export type SalaryHistory = { name: string; email: string; mobile: string; records: SalaryRecord[] };

export function toSalaryHistory(data: unknown): SalaryHistory {
  const root = obj(data);
  const employee = obj(root.employee);
  return {
    name: str(employee.name),
    email: str(employee.email),
    mobile: str(employee.mobile),
    records: arr(root.records).map((entry) => {
      const row = obj(entry);
      const effective = str(row.effectedDate);
      return { basic: amount(row.basicWage), gross: amount(row.grossWage), net: amount(row.netWage), effective: effective.slice(0, 7), current: bool(row.isCurrent) };
    }),
  };
}

export type MonthStatus = { month: number; year: number; total: number; paid: number; status: "PENDING" | "PARTIAL" | "COMPLETED" | "NO_EMPLOYEES" };

export function toMonthStatuses(data: unknown): MonthStatus[] {
  return arr(data)
    .map((entry) => {
      const row = obj(entry);
      const status = str(row.status);
      return {
        month: num(row.month) ?? 0,
        year: num(row.year) ?? 0,
        total: amount(row.totalGuards),
        paid: amount(row.paid),
        status: (["PENDING", "PARTIAL", "COMPLETED", "NO_EMPLOYEES"].includes(status) ? status : "PENDING") as MonthStatus["status"],
      };
    })
    .filter((row) => row.month >= 1 && row.month <= 12);
}

export type PayrollSummary = { people: number; paid: number; bankTransfer: number };

export const toPayrollSummary = (data: unknown): PayrollSummary => {
  const row = obj(data);
  return { people: amount(row.totalGuards), paid: amount(row.guardToBePaid), bankTransfer: amount(row.totalBankTransfer) };
};

/** One row of the month run (GET /payroll/bulk-monthly-summary). */
export type RunRow = {
  id: string;
  name: string;
  email: string;
  number: string;
  type: string;
  hasSetting: boolean;
  bankMissing: boolean;
  wage: number;
  presentWage: number;
  overtime: number;
  bonus: number;
  bonusNote: string;
  leaveCut: number;
  absentCut: number;
  penalty: number;
  net: number;
  released: boolean;
  emailed: boolean;
};

export function toRunRow(value: unknown): RunRow {
  const row = obj(value);
  const guard = obj(row.guard);
  const details = obj(guard.guardDetails);
  const setting = row.payrollSetting ? obj(row.payrollSetting) : null;
  const pay = obj(row.payrollSummary);
  return {
    id: idOf(guard),
    name: str(guard.name),
    email: str(guard.email),
    number: str(details.guardNumber),
    type: str(obj(details.guardType).title),
    hasSetting: Boolean(setting && Object.keys(setting).length > 0),
    bankMissing: setting ? bankMissing(toBank(setting.bankDetails)) : true,
    wage: amount(pay.totalWage),
    presentWage: amount(pay.presentDaysWage),
    overtime: amount(pay.overTimeAmount),
    bonus: amount(row.bonus ?? pay.bonus),
    bonusNote: str(row.bonusNote),
    leaveCut: amount(pay.leaveDeductions),
    absentCut: amount(pay.absentDeductions),
    penalty: amount(pay.penaltyDeductions),
    net: amount(pay.netSalary ?? pay.finalPay),
    released: bool(row.isSalaryGiven),
    emailed: bool(row.isEmailSent),
  };
}

/** Who a release would pay: rows with a payroll setting that are not released yet, and their total. */
export function releasePlan(rows: RunRow[], chosen: ReadonlySet<string>): { rows: RunRow[]; total: number; skipped: number } {
  const picked = rows.filter((row) => chosen.has(row.id));
  const payable = picked.filter((row) => row.hasSetting && !row.released);
  const total = Math.round(payable.reduce((sum, row) => sum + row.net, 0) * 1000) / 1000;
  return { rows: payable, total, skipped: picked.length - payable.length };
}

/** The server's answer to a release: who was not paid, and why. */
export type ReleaseFailure = { id: string; name: string; error: string; code: string };

export function toReleaseFailures(data: unknown): ReleaseFailure[] {
  const root = obj(data);
  const list = Array.isArray(data) ? data : arr(root.failed ?? root.failures ?? root.errors);
  return list.map((entry) => {
    const row = obj(entry);
    return { id: idOf(row.guardId) || str(row.guardId), name: str(row.name), error: str(row.error) || str(row.message), code: str(row.code) };
  });
}

export type OpenTask = { id: string; person: string; title: string; start: string; deadline: string };

export function toOpenTasks(data: unknown): OpenTask[] {
  return arr(data).map((entry) => {
    const row = obj(entry);
    return { id: idOf(row), person: str(row.guardName), title: str(row.taskTitle), start: instant(row.startDate), deadline: instant(row.deadlineAt) };
  });
}

export type Payslip = {
  name: string;
  email: string;
  mobile: string;
  number: string;
  type: string;
  joined: string;
  bank: Bank;
  workingDays: number;
  presentDays: number;
  leaves: number;
  holidays: number;
  basic: number;
  gross: number;
  net: number;
  totalWage: number;
  presentWage: number;
  overtime: number;
  bonus: number;
  bonusNote: string;
  penalty: number;
  leaveCut: number;
  absentCut: number;
  tax: number;
  payable: number;
  released: boolean;
  emailed: boolean;
};

export function toPayslip(data: unknown): Payslip {
  const root = obj(data);
  const guard = obj(root.guard);
  const details = obj(guard.guardDetails);
  const setting = obj(root.payrollSetting);
  const summary = obj(root.summary);
  const pay = obj(root.payrollSummary);
  return {
    name: str(guard.name),
    email: str(guard.email),
    mobile: str(guard.mobile),
    number: str(details.guardNumber),
    type: str(obj(details.guardType).title),
    joined: instant(details.joinDate),
    bank: toBank(setting.bankDetails),
    workingDays: amount(summary.totalWorkingDays),
    presentDays: amount(summary.totalPresentDays),
    leaves: amount(summary.totalLeaves),
    holidays: amount(summary.totalHolidays),
    basic: amount(setting.basicWage),
    gross: amount(setting.grossWage),
    net: amount(setting.netWage),
    totalWage: amount(pay.totalWage),
    presentWage: amount(pay.presentDaysWage),
    overtime: amount(pay.overTimeAmount),
    bonus: amount(root.bonus ?? pay.bonus),
    bonusNote: str(root.bonusNote),
    penalty: amount(pay.penaltyDeductions),
    leaveCut: amount(pay.leaveDeductions),
    absentCut: amount(pay.absentDeductions),
    tax: amount(pay.taxAmount),
    payable: amount(pay.netSalary ?? pay.finalPay),
    released: bool(root.isSalaryGiven),
    emailed: bool(root.isEmailSent),
  };
}

/** The payslip file name: the server's own name uses the current month, so it is made here. */
export const payslipFileName = (number: string, month: number, year: number) =>
  `payslip-${(number || "employee").replace(/[^A-Za-z0-9_-]+/g, "")}-${month}-${year}.pdf`;

/* Penalties ------------------------------------------------------------------------------------ */

/** PenaltyStatus. */
export const PENALTY = { pending: 1, approved: 2, refused: 3, revoked: 4 } as const;

export type Penalty = {
  id: string;
  person: { id: string; name: string };
  workforce: Workforce;
  site: { id: string; name: string } | null;
  option: string;
  siteAmount: number;
  companyAmount: number | null;
  amount: number;
  status: number;
  date: string;
  comments: string;
  rejectReason: string;
  revokeReason: string;
  createdBy: string;
  actionBy: string;
  actionAt: string;
  createdAt: string;
  source: number;
  pictures: string[];
  dayFinal: boolean;
  previous: PreviousFinal;
};

export function toPenalty(value: unknown, lang: string, imageBase = ""): Penalty {
  const row = obj(value);
  const guard = obj(row.guardId);
  const site = obj(row.siteManagementId);
  const companyAmount = num(row.companyPenaltyAmount);
  const siteAmount = amount(row.sitePenaltyAmount);
  const siteId = idOf(row.siteManagementId);
  return {
    id: idOf(row),
    person: { id: idOf(row.guardId), name: str(row.guardName) || str(guard.name) },
    workforce: num(row.assigneeUserType) === 8 ? "supervisor" : "employee",
    site: siteId ? { id: siteId, name: str(row.siteName) || str(site.name) } : null,
    option: titleIn(obj(row.penaltyOptionId).title, lang),
    siteAmount,
    companyAmount,
    amount: companyAmount ?? siteAmount,
    status: num(row.status) ?? PENALTY.pending,
    date: instant(row.date) || instant(row.createdAt),
    comments: str(row.comments),
    rejectReason: str(row.rejectReason),
    revokeReason: str(row.revokeReason),
    createdBy: str(row.createdByName) || nameOf(row.createdBy),
    actionBy: str(row.actionByName) || nameOf(row.actionBy),
    actionAt: instant(row.actionAt),
    createdAt: instant(row.createdAt),
    source: num(row.source) ?? 1,
    pictures: arr(row.attachments)
      .map((entry) => pictureUrl(imageBase, obj(entry).path))
      .filter((url): url is string => Boolean(url)),
    dayFinal: bool(row.isDayFinalAttendanceAction),
    previous: {
      exists: row.hasPreviousDayFinalAction === true,
      label: str(row.previousDayFinalActionLabel),
      action: num(row.previousDayFinalRejectionActionType),
      amount: num(row.previousDayFinalPenaltyAmount),
    },
  };
}

export type PenaltyOptionRow = { id: string; title: string; amount: number | null; active: boolean };

export function toPenaltyOptionRow(value: unknown, lang: string): PenaltyOptionRow {
  const row = obj(value);
  return { id: idOf(row), title: titleIn(row.title, lang), amount: num(row.amount), active: (num(row.isActive) ?? 1) === 1 };
}

export type SalaryLimit = { hasSalary: boolean; max: number };

export const toSalaryLimit = (data: unknown): SalaryLimit => {
  const row = obj(data);
  return { hasSalary: bool(row.hasSalary), max: amount(row.maxPenaltyAmount) };
};

/** IncompleteTaskPenaltyDecision. */
export const TASK_DECISION = { applied: 1, waived: 2, revoked: 3 } as const;

export type TaskPenalty = {
  id: string;
  person: string;
  task: string;
  taskStart: string;
  decision: number | null;
  amount: number | null;
  comments: string;
  decidedBy: string;
  decidedAt: string;
};

export function toTaskPenalty(value: unknown): TaskPenalty {
  const row: Raw = obj(value);
  return {
    id: idOf(row),
    person: nameOf(row.guard),
    task: str(obj(row.task).title),
    taskStart: instant(row.startDate) || instant(row.endDate),
    decision: num(row.incompletePenaltyDecision),
    amount: num(row.incompletePenaltyAmount),
    comments: str(row.incompletePenaltyComments),
    decidedBy: nameOf(row.decidedBy),
    decidedAt: instant(row.incompletePenaltyDecidedAt),
  };
}
