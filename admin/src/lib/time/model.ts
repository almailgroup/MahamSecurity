/**
 * Rows of the time and attendance pages, read from the backend's answers (field names as in
 * backend/src/controllers/...). Pure, so the server maps once and the tests can check it.
 * Days are `YYYY-MM-DD` in the company's attendance time zone; instants stay ISO strings and are
 * shown in that zone. Nothing here recomputes the server's numbers.
 */
import { ymdInZone } from "@/lib/companies/dates";
import { fileUrl } from "@/lib/media/files";

import { arr, clock, idOf, instant, num, obj, ref, str, type Raw } from "./read";

export type Ref = { id: string; name: string };

/** Employees (5) and site supervisors (8): the two kinds of people a schedule or a day belongs to. */
export type Workforce = "employee" | "supervisor";
export const WORKFORCE_TYPE: Record<Workforce, 5 | 8> = { employee: 5, supervisor: 8 };
export const workforceOf = (userType: unknown): Workforce => (num(userType) === 8 ? "supervisor" : "employee");
export const readWorkforce = (value: string): Workforce => (value === "supervisor" ? "supervisor" : "employee");

/** A stored picture (key or full address) as a full address, or null. */
export const pictureUrl = (imageBase: string, value: unknown): string | null => {
  const key = str(value).trim();
  return key ? fileUrl(imageBase, key) : null;
};

/* ------------------------------------------------------------------------------------------ */
/* Shifts: GET /shifting/shift-list                                                            */
/* ------------------------------------------------------------------------------------------ */

export type Shift = {
  id: string;
  name: string;
  start: string;
  end: string;
  /** Ends the next day (start later than end). */
  overnight: boolean;
  description: string;
  active: boolean;
  site: Ref | null;
  siteId: string;
};

export function toShift(value: unknown): Shift {
  const row = obj(value);
  const start = clock(row.startTime);
  const end = clock(row.endTime);
  const site = ref(row.site);
  return {
    id: idOf(row),
    name: str(row.shiftName),
    start,
    end,
    overnight: Boolean(start && end && start > end),
    description: str(row.description),
    active: num(row.isActive) !== 2,
    site,
    siteId: str(row.siteManagementId) || site?.id || "",
  };
}

/* ------------------------------------------------------------------------------------------ */
/* Instructions: GET /instruction/get-instruction                                              */
/* ------------------------------------------------------------------------------------------ */

export type Instruction = {
  id: string;
  title: string;
  /** The server's HTML, not cleaned: pages run it through cleanHtml before showing or sending it on. */
  description: string;
  site: Ref | null;
};

export function toInstruction(value: unknown): Instruction {
  const row = obj(value);
  const site = ref(row.site);
  return { id: idOf(row), title: str(row.title), description: str(row.description), site: site?.id ? site : site };
}

/* ------------------------------------------------------------------------------------------ */
/* Scheduling: GET /scheduling/scheduling-list and /scheduling/assigned-schedules              */
/* ------------------------------------------------------------------------------------------ */

export type ScheduleState = "cancelled" | "upcoming" | "running" | "ended";

export type Schedule = {
  id: string;
  person: Ref & { email: string; mobile: string };
  workforce: Workforce;
  site: Ref | null;
  shift: { id: string; name: string; start: string; end: string } | null;
  from: string;
  to: string;
  cancelled: boolean;
  state: ScheduleState;
  instructions: { id: string; title: string; description: string }[];
  createdAt: string;
};

/** Where a schedule stands on `today` (company day): the server keeps only `isCancel` and the dates. */
export function scheduleState(cancelled: boolean, from: string, to: string, today: string): ScheduleState {
  if (cancelled) return "cancelled";
  if (from && from > today) return "upcoming";
  if (to && to < today) return "ended";
  return "running";
}

export function toSchedule(value: unknown, zone: string, today: string): Schedule {
  const row = obj(value);
  const guard = obj(row.guard);
  const shift = obj(row.shift);
  const from = ymdInZone(str(row.fromDate) || null, zone);
  const to = ymdInZone(str(row.toDate) || null, zone);
  const cancelled = num(row.isCancel) === 2;
  const instructionIds = arr(row.instructionIds ?? row.instructions).map(idOf);
  return {
    id: idOf(row),
    person: { id: str(row.assigneeId) || idOf(guard), name: str(guard.name), email: str(guard.email), mobile: str(guard.mobile) },
    workforce: workforceOf(row.assigneeUserType ?? guard.userType),
    site: ref(row.site),
    shift:
      Object.keys(shift).length > 0 || row.shiftId
        ? { id: str(row.shiftId) || idOf(shift), name: str(shift.shiftName), start: clock(shift.startTime), end: clock(shift.endTime) }
        : null,
    from,
    to,
    cancelled,
    state: scheduleState(cancelled, from, to, today),
    instructions: arr(row.instructions).map((entry, index) => {
      const item = obj(entry);
      return { id: idOf(item) || instructionIds[index] || String(index), title: str(item.title), description: str(item.description) };
    }),
    createdAt: instant(row.createdAt),
  };
}

/* ------------------------------------------------------------------------------------------ */
/* Workforce availability: GET /scheduling/employee-availability                              */
/* ------------------------------------------------------------------------------------------ */

export type AvailabilityStatus = "expiring" | "upcoming" | "free" | "gap";

export type Availability = {
  id: string;
  name: string;
  site: string;
  from: string;
  to: string;
  daysLeft: number | null;
  status: AvailabilityStatus;
  gapFreeDays: number | null;
};

export function toAvailability(value: unknown, zone: string): Availability {
  const row = obj(value);
  const status = str(row.status);
  return {
    id: str(row.guardId) || idOf(row),
    name: str(row.guardName),
    site: str(row.siteName),
    from: ymdInZone(str(row.scheduleFrom) || null, zone),
    to: ymdInZone(str(row.scheduleTo) || null, zone),
    daysLeft: num(row.daysLeft),
    status: status === "free" || status === "upcoming" || status === "gap" ? status : "expiring",
    gapFreeDays: num(row.gapFreeDays),
  };
}

/** GET /dashboard/unassigned-site-managements and /dashboard/sites-without-assigned-guard. */
export type SiteGap = { id: string; name: string; email: string };

export function toSiteGap(value: unknown): SiteGap {
  const row = obj(value);
  return { id: str(row.siteManagementId) || idOf(row), name: str(row.siteName ?? row.name), email: str(row.email) };
}

/* ------------------------------------------------------------------------------------------ */
/* Daily attendance: GET /attendance/daily-attendance/list and /get-one                        */
/* ------------------------------------------------------------------------------------------ */

/** DailyAttendanceStatus in the backend. */
export const DAY_STATUS = { present: 1, absent: 2, leave: 3, holiday: 4, weekOff: 5, scheduled: 6 } as const;

/** ManualEntryActionType in the backend. */
export const MANUAL_ACTION = { penalty: 1, halfDay: 2, absent: 3, deleteAttendance: 4, editAttendance: 5 } as const;

export type Place = { lat: number; lng: number; address: string };

export type Session = {
  id: string;
  checkIn: string;
  checkOut: string;
  autoCheckedOut: boolean;
  manualIn: boolean;
  manualOut: boolean;
  inPlace: Place | null;
  outPlace: Place | null;
  inSelfie: string | null;
  outSelfie: string | null;
  /** AttendanceApprovalStatus of the late check-in or early check-out request, when there is one. */
  inApproval: number | null;
  outApproval: number | null;
  /** A request still waiting for the site or the company. */
  pendingApproval: boolean;
};

export type Reminder = { id: string; sentAt: string; uploadedAt: string; status: number | null; scheduled: boolean; selfie: string | null };

export type PendingManual = { id: string; action: number | null; checkIn: string; checkOut: string; penalty: number | null; reason: string; requestedBy: string };

export type AttendanceDay = {
  id: string;
  date: string;
  status: number | null;
  weekOff: boolean;
  person: Ref & { email: string; mobile: string; workforce: Workforce };
  site: (Ref & { address: string }) | null;
  shift: { name: string; start: string; end: string } | null;
  scheduleId: string;
  sessions: Session[];
  reminders: Reminder[];
  /** The day's final outcome set by an approval, a manual entry or a selfie review. */
  finalAction: { type: number; amount: number | null } | null;
  manualAction: { type: number; amount: number | null; by: string } | null;
  pendingManual: PendingManual[];
  workedMinutes: number | null;
  grossMinutes: number | null;
  leave: string;
  holiday: string;
};

function place(value: unknown): Place | null {
  const record = obj(value);
  const coordinates = arr(obj(record.location).coordinates);
  const lng = num(coordinates[0]);
  const lat = num(coordinates[1]);
  if (lat === null || lng === null) return null;
  const address = obj(record.address);
  return { lat, lng, address: str(address.fullAddress ?? record.address) };
}

const approvalPending = (request: Raw): boolean => {
  const site = num(request.siteStatus);
  const company = num(request.companyStatus);
  return Object.keys(request).length > 0 && company === 1 && site !== 3;
};

export function toSession(value: unknown, imageBase: string): Session {
  const row = obj(value);
  const inRequest = obj(row.checkInApprovalRequest);
  const outRequest = obj(row.checkOutApprovalRequest);
  return {
    id: idOf(row),
    checkIn: instant(row.checkIn),
    checkOut: instant(row.checkOut),
    autoCheckedOut: row.autoCheckedOut === true,
    manualIn: row.manualCheckIn === true,
    manualOut: row.manualCheckOut === true,
    inPlace: place(row.checkInLocation),
    outPlace: place(row.checkOutLocation),
    inSelfie: pictureUrl(imageBase, obj(row.selfieVerifications).imageUrl),
    outSelfie: pictureUrl(imageBase, obj(row.checkOutSelfieVerifications).imageUrl),
    inApproval: num(row.checkInApprovalStatus ?? inRequest.companyStatus),
    outApproval: num(row.checkOutApprovalStatus ?? outRequest.companyStatus),
    pendingApproval: approvalPending(inRequest) || approvalPending(outRequest),
  };
}

export function toAttendanceDay(value: unknown, zone: string, imageBase: string): AttendanceDay {
  const row = obj(value);
  const guard = obj(row.guard);
  const site = obj(row.site);
  const shift = obj(row.shifting);
  const schedule = obj(row.schedule);
  const pending = [...arr(row.pendingManualEntryRequests), ...(row.pendingManualEntryRequest ? [row.pendingManualEntryRequest] : [])];
  const seen = new Set<string>();
  const finalType = num(row.dayFinalActionType);
  const manualType = num(row.manualEntryActionType);
  const leave = obj(row.leave);
  const holiday = obj(row.holiday);
  return {
    id: idOf(row),
    date: ymdInZone(str(row.date) || null, zone),
    status: num(row.status),
    weekOff: num(row.autoAttendanceStatus) === DAY_STATUS.weekOff,
    person: {
      id: idOf(guard),
      name: str(guard.name),
      email: str(guard.email),
      mobile: str(guard.mobile),
      workforce: workforceOf(guard.userType),
    },
    site: Object.keys(site).length > 0 ? { id: idOf(site), name: str(site.name), address: str(obj(site.address).fullAddress ?? site.address) } : null,
    shift: Object.keys(shift).length > 0 ? { name: str(shift.shiftName), start: clock(shift.startTime), end: clock(shift.endTime) } : null,
    scheduleId: str(row.scheduleId) || idOf(schedule),
    sessions: arr(row.attendances).map((entry) => toSession(entry, imageBase)),
    reminders: arr(row.selfieReminders).map((entry) => {
      const item = obj(entry);
      return {
        id: idOf(item),
        sentAt: instant(item.sentAt),
        uploadedAt: instant(item.selfieUploadedAt),
        status: num(item.status),
        scheduled: num(item.source) !== 2,
        selfie: pictureUrl(imageBase, item.selfieImageUrl),
      };
    }),
    finalAction: finalType ? { type: finalType, amount: num(row.dayFinalActionPenaltyAmount) } : null,
    manualAction:
      row.hasManualEntryAction === true && manualType
        ? { type: manualType, amount: num(row.manualEntryPenaltyAmount), by: str(row.manualEntryAppliedByName) }
        : null,
    pendingManual: pending
      .map((entry) => {
        const item = obj(entry);
        return {
          id: idOf(item),
          action: num(item.actionType),
          checkIn: clock(item.checkInTime),
          checkOut: clock(item.checkOutTime),
          penalty: num(item.penaltyAmount),
          reason: str(item.reason),
          requestedBy: str(item.requestedByName),
        };
      })
      .filter((entry) => {
        if (!entry.id || seen.has(entry.id)) return false;
        seen.add(entry.id);
        return true;
      }),
    workedMinutes: num(row.effectiveMinutes),
    grossMinutes: num(row.grossMinutes),
    leave: Object.keys(leave).length > 0 ? str(leave.reason) || str(leave.leaveType) || "leave" : "",
    holiday: Object.keys(holiday).length > 0 ? str(holiday.title) || "holiday" : "",
  };
}

/** The old portal's rules for editing a day (AttendanceListItem.tsx): not today, nothing waiting. */
export function dayLocked(day: AttendanceDay, today: string): "today" | "pending" | null {
  if (day.date === today) return "today";
  if (day.pendingManual.length > 0 || day.sessions.some((session) => session.pendingApproval)) return "pending";
  return null;
}

/* ------------------------------------------------------------------------------------------ */
/* Attendance approvals: GET /attendance/approval/list and /detail                             */
/* ------------------------------------------------------------------------------------------ */

/** AttendanceApprovalStatus in the backend. */
export const APPROVAL = { pending: 1, approved: 2, rejected: 3, escalated: 4 } as const;
/** AttendanceRejectionActionType in the backend. */
export const REJECT_ACTION = { absent: 1, halfDay: 2, penalty: 3 } as const;

export type PreviousFinal = { exists: boolean; label: string; action: number | null; amount: number | null };

function previousOf(row: Raw): PreviousFinal {
  return {
    exists: row.hasPreviousDayFinalAction === true,
    label: str(row.previousDayFinalActionLabel),
    action: num(row.previousDayFinalRejectionActionType),
    amount: num(row.previousDayFinalPenaltyAmount),
  };
}

export type Approval = {
  id: string;
  attendanceId: string;
  person: Ref & { email: string; workforce: Workforce };
  /** 1 late check-in, 2 early check-out. */
  type: number;
  siteStatus: number;
  companyStatus: number;
  scheduled: string;
  actual: string;
  minutes: number | null;
  graceMinutes: number | null;
  rejectionReason: string;
  rejectionAction: number | null;
  penaltyAmount: number | null;
  penaltyRevoked: boolean;
  dayFinal: boolean;
  previous: PreviousFinal;
  siteBy: string;
  companyBy: string;
  rejectedBy: string;
  createdAt: string;
  checkIn: string;
  checkOut: string;
  inSelfie: string | null;
  outSelfie: string | null;
};

export function toApproval(value: unknown, imageBase: string): Approval {
  const row = obj(value);
  const guard = obj(row.guard);
  const attendance = obj(row.attendance);
  return {
    id: idOf(row),
    attendanceId: idOf(row.attendanceId),
    person: { id: idOf(row.guardId) || idOf(guard), name: str(guard.name), email: str(guard.email), workforce: workforceOf(guard.userType) },
    type: num(row.type) === 2 ? 2 : 1,
    siteStatus: num(row.siteStatus) ?? APPROVAL.pending,
    companyStatus: num(row.companyStatus) ?? APPROVAL.pending,
    scheduled: instant(row.scheduledTime),
    actual: instant(row.actualTime),
    minutes: num(row.minutesDeviation),
    graceMinutes: num(row.graceMinutes),
    rejectionReason: str(row.rejectionReason),
    rejectionAction: num(row.rejectionActionType),
    penaltyAmount: num(row.penaltyAmount),
    penaltyRevoked: row.penaltyRevoked === true,
    dayFinal: row.isDayFinalAttendanceAction === true,
    previous: previousOf(row),
    siteBy: str(obj(row.siteApprovedByUser).name),
    companyBy: str(obj(row.companyApprovedByUser).name),
    rejectedBy: str(obj(row.rejectedByUser).name),
    createdAt: instant(row.createdAt),
    checkIn: instant(attendance.checkIn),
    checkOut: instant(attendance.checkOut),
    inSelfie: pictureUrl(imageBase, obj(attendance.selfieVerifications).imageUrl),
    outSelfie: pictureUrl(imageBase, obj(attendance.checkOutSelfieVerifications).imageUrl),
  };
}

/** The company decides after the site (approved, refused or escalated), as in the old portal. */
export const canDecideApproval = (row: Approval): boolean =>
  row.companyStatus === APPROVAL.pending && [APPROVAL.approved, APPROVAL.rejected, APPROVAL.escalated].includes(row.siteStatus as 2 | 3 | 4);

/** Revoke: only the day's current final action from a company refusal. */
export const canRevokeApproval = (row: Approval): boolean =>
  !row.penaltyRevoked && row.dayFinal && row.companyStatus === APPROVAL.rejected && [1, 2, 3].includes(row.rejectionAction ?? 0);

/* ------------------------------------------------------------------------------------------ */
/* Manual entries: GET /attendance/manual/list and /detail                                     */
/* ------------------------------------------------------------------------------------------ */

/** ManualEntryRequestStatus in the backend. */
export const MANUAL_STATUS = { pending: 1, applied: 2, rejected: 3, cancelled: 4, superseded: 5, revoked: 6 } as const;

export type ManualEntry = {
  id: string;
  person: Ref & { email: string };
  site: Ref | null;
  date: string;
  action: number | null;
  checkIn: string;
  checkOut: string;
  penalty: number | null;
  applied: { action: number | null; checkIn: string; checkOut: string; penalty: number | null };
  reason: string;
  status: number;
  requestedBy: string;
  appliedBy: string;
  rejectedBy: string;
  rejectionReason: string;
  createdAt: string;
  shift: { name: string; start: string; end: string } | null;
  dayFinal: boolean;
  previous: PreviousFinal;
  sessionIn: string;
  sessionOut: string;
};

export function toManualEntry(value: unknown, zone: string): ManualEntry {
  const row = obj(value);
  const guard = obj(row.guard);
  const shift = obj(row.shift);
  const target = obj(row.targetAttendance);
  return {
    id: idOf(row),
    person: { id: idOf(row.guardId) || idOf(guard), name: str(guard.name), email: str(guard.email) },
    site: ref(row.site),
    date: ymdInZone(str(row.date) || null, zone),
    action: num(row.actionType),
    checkIn: clock(row.checkInTime),
    checkOut: clock(row.checkOutTime),
    penalty: num(row.penaltyAmount),
    applied: {
      action: num(row.appliedActionType),
      checkIn: clock(row.appliedCheckInTime),
      checkOut: clock(row.appliedCheckOutTime),
      penalty: num(row.appliedPenaltyAmount),
    },
    reason: str(row.reason),
    status: num(row.status) ?? MANUAL_STATUS.pending,
    requestedBy: str(obj(row.requestedByUser).name),
    appliedBy: str(obj(row.appliedByUser).name),
    rejectedBy: str(obj(row.rejectedByUser).name),
    rejectionReason: str(row.rejectionReason),
    createdAt: instant(row.createdAt),
    shift: Object.keys(shift).length > 0 ? { name: str(shift.shiftName), start: clock(shift.startTime), end: clock(shift.endTime) } : null,
    dayFinal: row.isDayFinalAttendanceAction === true,
    previous: previousOf(row),
    sessionIn: instant(target.checkIn),
    sessionOut: instant(target.checkOut),
  };
}

/** Delete and edit requests are approved as they are; the others choose the outcome (ManualEntryApproveModal). */
export const isSimpleManualRequest = (row: ManualEntry): boolean =>
  row.action === MANUAL_ACTION.deleteAttendance || row.action === MANUAL_ACTION.editAttendance;

export const canRevokeManual = (row: ManualEntry): boolean => {
  if (row.status !== MANUAL_STATUS.applied || !row.dayFinal) return false;
  const action = row.applied.action ?? row.action;
  return action === 1 || action === 2 || action === 3;
};

/* ------------------------------------------------------------------------------------------ */
/* Selfie requests: GET /selfie-reminders/missed?listType=                                    */
/* ------------------------------------------------------------------------------------------ */

/** SelfieReminderStatus in the backend. */
export const SELFIE = { pending: 1, sent: 2, responded: 3, missed: 4, warning: 5, reason: 6, resolved: 7 } as const;
export const SELFIE_TABS = ["sent", "responded", "missed", "resolved"] as const;
export type SelfieTab = (typeof SELFIE_TABS)[number];
export const readSelfieTab = (value: string): SelfieTab => (SELFIE_TABS.includes(value as SelfieTab) ? (value as SelfieTab) : "missed");

export type SelfieRequest = {
  id: string;
  person: Ref;
  site: Ref | null;
  shift: { name: string; start: string; end: string } | null;
  bySystem: boolean;
  sentBy: string;
  sentAt: string;
  deadlineAt: string;
  status: number;
  siteStatus: number;
  companyStatus: number;
  selfie: string | null;
  reason: string;
  decision: number | null;
  action: number | null;
  notes: string;
  siteNotes: string;
  dayFinal: boolean;
  revoked: boolean;
  previous: PreviousFinal;
};

export function toSelfieRequest(value: unknown, imageBase: string): SelfieRequest {
  const row = obj(value);
  const status = num(row.status) ?? SELFIE.pending;
  const decision = num(row.reviewDecision);
  // The old helper's fallbacks (selfieReminderApprovalStatusHelper.ts) when the row has no statuses.
  const siteStatus = num(row.siteStatus) ?? (row.siteReviewedBy ? APPROVAL.approved : APPROVAL.pending);
  let companyStatus = num(row.companyStatus) ?? (row.companyReviewedBy ? APPROVAL.approved : APPROVAL.pending);
  if (num(row.companyStatus) === null && num(row.actionStatus) === 2 && decision !== null) {
    companyStatus = decision === 2 ? APPROVAL.rejected : APPROVAL.approved;
  }
  const sender = obj(row.requestedByUser);
  return {
    id: idOf(row),
    person: ref(row.guard) ?? { id: idOf(row.guardId), name: "" },
    site: ref(row.site),
    shift: Object.keys(obj(row.shift)).length > 0 ? { name: str(obj(row.shift).shiftName), start: clock(obj(row.shift).startTime), end: clock(obj(row.shift).endTime) } : null,
    bySystem: num(row.source) === 1,
    sentBy: str(sender.name),
    sentAt: instant(row.sentAt ?? row.scheduledAt),
    deadlineAt: instant(row.deadlineAt),
    status,
    siteStatus,
    companyStatus,
    selfie: pictureUrl(imageBase, row.selfieImageUrl),
    reason: str(row.guardReason),
    decision,
    action: num(row.reviewAction),
    notes: str(row.reviewNotes),
    siteNotes: str(row.siteReviewNotes),
    dayFinal: row.isDayFinalAttendanceAction === true,
    revoked: row.dayFinalRevoked === true,
    previous: previousOf(row),
  };
}

/** The company reviews when its own step is open: after the site, or at once when the employee gave a reason. */
export function canReviewSelfie(row: SelfieRequest): boolean {
  if (row.companyStatus !== APPROVAL.pending) return false;
  if (row.status === SELFIE.reason) return true;
  return [APPROVAL.approved, APPROVAL.rejected, APPROVAL.escalated].includes(row.siteStatus as 2 | 3 | 4);
}

export const canRevokeSelfie = (row: SelfieRequest): boolean =>
  !row.revoked && row.dayFinal && (row.decision === null || row.decision === 2) && [1, 2, 3].includes(row.action ?? 0);

/* ------------------------------------------------------------------------------------------ */
/* Peer checks: GET /peer-verifications                                                       */
/* ------------------------------------------------------------------------------------------ */

/** PeerVerificationStatus and PeerVerificationFailureReason in the backend. */
export const PEER = { pending: 0, verified: 1, failed: 2, closed: 3 } as const;

export type PeerCheck = {
  id: string;
  status: number;
  failureReason: number | null;
  photo: string | null;
  note: string;
  place: { lat: number; lng: number } | null;
  capturedAt: string;
  deadlineAt: string;
  reviewNote: string;
  createdAt: string;
  guard: Ref;
  colleague: Ref | null;
  assigned: Ref[];
  site: Ref | null;
  shift: { name: string; start: string; end: string } | null;
  assignedBy: (Ref & { userType: number | null }) | null;
};

export function toPeerCheck(value: unknown, imageBase: string): PeerCheck {
  const row = obj(value);
  const location = arr(obj(row.location).coordinates);
  const lng = num(location[0]);
  const lat = num(location[1]);
  const by = obj(row.assignedBy);
  const shift = obj(row.shift);
  return {
    id: idOf(row),
    status: num(row.status) ?? PEER.pending,
    failureReason: num(row.failureReason),
    photo: pictureUrl(imageBase, row.photoUrl),
    note: str(row.submitNote),
    place: lat !== null && lng !== null ? { lat, lng } : null,
    capturedAt: instant(row.capturedAt),
    deadlineAt: instant(row.deadlineAt),
    reviewNote: str(row.reviewNote),
    createdAt: instant(row.createdAt),
    guard: ref(row.guard) ?? { id: "", name: "" },
    colleague: ref(row.colleague),
    assigned: arr(row.assignedColleagues).map((entry) => ref(entry)).filter((entry): entry is Ref => entry !== null),
    site: ref(row.site),
    shift: Object.keys(shift).length > 0 ? { name: str(shift.shiftName), start: clock(shift.startTime), end: clock(shift.endTime) } : null,
    assignedBy: Object.keys(by).length > 0 ? { id: idOf(by), name: str(by.name), userType: num(by.userType) } : null,
  };
}

/** canActorClosePeerVerification: the company side closes what the company side assigned. */
export const peerClosable = (row: PeerCheck): boolean =>
  (row.status === PEER.pending || row.status === PEER.failed) && (row.assignedBy === null || [3, 4].includes(row.assignedBy.userType ?? 0));

/** "Assign again" only after a failed check (the server also takes pending ones; the old portal did not offer it). */
export const peerReassignable = (row: PeerCheck): boolean => row.status === PEER.failed;

/* ------------------------------------------------------------------------------------------ */
/* Pickers                                                                                     */
/* ------------------------------------------------------------------------------------------ */

export type Option = { value: string; label: string };

export function toOptions(data: unknown, label: (row: Raw) => string = (row) => str(row.name)): Option[] {
  return arr(data)
    .map((entry) => {
      const row = obj(entry);
      return { value: idOf(row), label: label(row) };
    })
    .filter((entry) => entry.value && entry.label);
}

/** GET /penalty-option/active: `{ _id, title: { en, ar, … }, amount }`. */
export type PenaltyOption = { id: string; title: string; amount: number | null };

export function toPenaltyOptions(data: unknown, lang: string): PenaltyOption[] {
  return arr(data)
    .map((entry) => {
      const row = obj(entry);
      const title = row.title;
      const text = typeof title === "string" ? title : str(obj(title)[lang]) || str(obj(title).en);
      return { id: idOf(row), title: text, amount: num(row.amount) };
    })
    .filter((entry) => entry.id && entry.title);
}
