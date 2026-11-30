import moment from "moment-timezone";
import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import { Attendance } from "../../models/attendanceModel";
import { ManualEntryRequest, ManualEntryRequestDoc } from "../../models/manualEntryRequestModel";
import { Scheduling } from "../../models/schedulingModel";
import { User } from "../../models/userModel";
import {
  DailyAttendanceStatus,
  DailyAttendanceType,
  AttendanceApprovalStatus,
  ManualEntryActionType,
  ManualEntryRequestStatus,
  ManualEntrySource,
  UserType,
} from "../enum";
import { AttendanceApproval } from "../../models/attendanceApprovalModel";
import { calendarDateKeyInZone, resolveAttendanceZone } from "./attendanceDateHelper";
import {
  applyHalfDayLeaveRejection,
  applyPenaltyDeductionToSalary,
  removePenaltyFromSalary,
} from "./attendanceApprovalRejectionHelper";
import { isAttendanceSessionCountable, hydrateApprovalActorStatuses } from "./attendanceApprovalStatusHelper";
import { formatAppCurrency } from "../constants/currencyConstants";
import { assertPenaltyAmountWithinSalaryLimit } from "./penaltySalaryLimitHelper";
import {
  markDailyAttendanceAbsentForDate,
  updateDailyAttendanceForCheckIn,
  updateDailyAttendanceForCheckOut,
  calculateDailyAttendanceHours,
  createDailyAttendanceIfNotExists,
  updateDailyAttendanceMinutesOnDelete,
} from "./dailyAttendanceHelper";
import { getCompanyAttendanceTimezone } from "./userHelper";
import {
  loadManualShiftContext,
  parseManualDateTimeInZone,
  recordManualAttendanceGrace,
  resolveManualCheckOutDateTime,
  validateManualCheckInAgainstShift,
  validateManualSessionTimes,
} from "./manualAttendanceHelper";
import newPayrollController from "../../controllers/payroll/newPayrollController";
import { DailyAttendance } from "../../models/dailyAttendanceModel";

export type ApplyManualEntryInput = {
  guardId: string;
  schedulingId: string;
  companyId: string;
  siteManagementId: string;
  date: string | Date;
  actionType?: ManualEntryActionType | null;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  penaltyAmount?: number | null;
  reason?: string | null;
  actorId: string;
  actorUserType: UserType;
  source: ManualEntrySource;
  manualEntryRequestId?: string | mongoose.Types.ObjectId | null;
  /** When set (e.g. edit existing punch + action), update this session instead of creating a new overlapping one. */
  attendanceId?: string | mongoose.Types.ObjectId | null;
  ipAddress?: string;
};

export type ApplyManualEntryResult = {
  attendanceId: mongoose.Types.ObjectId | null;
  dailyAttendance: mongoose.HydratedDocument<any> | null;
};

function requireObjectId(
  value: unknown,
  messageKey: string
): mongoose.Types.ObjectId {
  const stringValue = String(value ?? "").trim();
  if (!mongoose.Types.ObjectId.isValid(stringValue)) {
    const err = new Error(messageKey);
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }
  return new mongoose.Types.ObjectId(stringValue);
}

async function resolveManualEntryRecordEnteredByUserId(
  input: Pick<ApplyManualEntryInput, "source" | "manualEntryRequestId" | "actorId">
): Promise<string> {
  if (
    input.source === ManualEntrySource.SITE_REQUEST &&
    input.manualEntryRequestId
  ) {
    const request = await ManualEntryRequest.findOne({
      _id: input.manualEntryRequestId,
      isDeleted: 0,
    })
      .select("requestedBy")
      .lean();

    if (request?.requestedBy) {
      return String(request.requestedBy);
    }
  }

  return input.actorId;
}

type ManualEntryRequestRevertRef = Pick<
  ManualEntryRequestDoc,
  | "guardId"
  | "schedulingId"
  | "date"
  | "actionType"
  | "checkInTime"
  | "checkOutTime"
  | "penaltyAmount"
  | "attendanceId"
> & {
  _id: mongoose.Types.ObjectId;
};

function isTodayInCompanyZone(date: string | Date, zone: string): boolean {
  const rowYmd = calendarDateKeyInZone(date, zone);
  const todayYmd = moment.tz(zone).format("YYYY-MM-DD");
  return rowYmd === todayYmd;
}

export type ResolvedAppliedManualEntryFields = {
  appliedActionType: ManualEntryActionType | null;
  appliedCheckInTime: string | null;
  appliedCheckOutTime: string | null;
  appliedPenaltyAmount: number | null;
};

export async function resolveAppliedManualEntryFields(params: {
  request: Pick<
    ManualEntryRequestDoc,
    | "actionType"
    | "checkInTime"
    | "checkOutTime"
    | "penaltyAmount"
    | "guardId"
    | "companyId"
    | "date"
  >;
  appliedActionType?: ManualEntryActionType | null;
  appliedCheckInTime?: string | null;
  appliedCheckOutTime?: string | null;
  appliedPenaltyAmount?: number | null;
}): Promise<ResolvedAppliedManualEntryFields> {
  const appliedActionType = params.appliedActionType ?? params.request.actionType ?? null;

  if (appliedActionType === ManualEntryActionType.DELETE_ATTENDANCE) {
    const err = new Error("attendance.Manual_entry_invalid_applied_action");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  if (appliedActionType === ManualEntryActionType.ABSENT) {
    return {
      appliedActionType,
      appliedCheckInTime: null,
      appliedCheckOutTime: null,
      appliedPenaltyAmount: null,
    };
  }

  const appliedCheckInTime = (
    params.appliedCheckInTime ??
    params.request.checkInTime ??
    ""
  ).trim();
  const appliedCheckOutTime = (
    params.appliedCheckOutTime ??
    params.request.checkOutTime ??
    ""
  ).trim();

  if (!appliedCheckInTime || !appliedCheckOutTime) {
    const err = new Error("attendance.At_least_one_time_required");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  if (appliedActionType === ManualEntryActionType.PENALTY_DEDUCTION) {
    const penalty = Number(
      params.appliedPenaltyAmount ?? params.request.penaltyAmount ?? 0
    );
    if (!penalty || penalty <= 0) {
      const err = new Error("attendance.penaltyAmount_required");
      (err as any).statusCode = StatusCodes.BAD_REQUEST;
      throw err;
    }

    await assertPenaltyAmountWithinSalaryLimit(
      params.request.guardId,
      params.request.companyId,
      params.request.date,
      penalty
    );

    return {
      appliedActionType,
      appliedCheckInTime,
      appliedCheckOutTime,
      appliedPenaltyAmount: penalty,
    };
  }

  return {
    appliedActionType,
    appliedCheckInTime,
    appliedCheckOutTime,
    appliedPenaltyAmount: null,
  };
}

async function checkAttendanceTimeConflict(
  guardId: string,
  checkInTime: Date,
  checkOutTime?: Date,
  excludeAttendanceId?: string | mongoose.Types.ObjectId | null
): Promise<boolean> {
  const timeConflictQuery: Record<string, unknown> = {
    userId: guardId,
    isDeleted: 0,
    $or: [] as Record<string, unknown>[],
  };

  if (excludeAttendanceId) {
    timeConflictQuery._id = { $ne: excludeAttendanceId };
  }

  if (checkOutTime) {
    timeConflictQuery.$or = [
      {
        $and: [
          { checkIn: { $lte: checkInTime } },
          { $or: [{ checkOut: { $gte: checkInTime } }, { checkOut: null }] },
        ],
      },
      {
        $and: [
          { checkIn: { $lte: checkOutTime } },
          { $or: [{ checkOut: { $gte: checkOutTime } }, { checkOut: null }] },
        ],
      },
      {
        $and: [{ checkIn: { $gte: checkInTime } }, { checkIn: { $lte: checkOutTime } }],
      },
    ];
  } else {
    timeConflictQuery.$or = [
      {
        $and: [
          { checkIn: { $lte: checkInTime } },
          { $or: [{ checkOut: { $gte: checkInTime } }, { checkOut: null }] },
        ],
      },
    ];
  }

  const existingAttendance = await Attendance.findOne(timeConflictQuery).sort({ createdAt: -1 });
  return !!existingAttendance;
}

async function validateManualEntryShiftTimes(params: {
  guardId: string;
  companyId: string;
  schedulingId: string;
  date: string | Date;
  actionType?: ManualEntryActionType | null;
  checkInTime?: string | null;
  checkOutTime?: string | null;
}): Promise<void> {
  if (params.actionType === ManualEntryActionType.ABSENT) {
    return;
  }

  const companyTz = await getCompanyAttendanceTimezone(params.companyId);
  const zone = resolveAttendanceZone(companyTz);
  const baseDateStr = calendarDateKeyInZone(params.date, zone);
  const referenceMoment = moment.tz(baseDateStr, zone);
  const startOfDay = referenceMoment.clone().startOf("day").toDate();
  const endOfDay = referenceMoment.clone().endOf("day").toDate();

  const scheduling = await Scheduling.findOne({
    _id: params.schedulingId,
    assigneeId: params.guardId,
    fromDate: { $lte: endOfDay },
    toDate: { $gte: startOfDay },
    isDeleted: 0,
  });

  if (!scheduling) {
    const err = new Error("attendance.No_active_scheduling");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const shiftContext = await loadManualShiftContext({
    shiftId: String(scheduling.shiftId),
    companyId: params.companyId,
    companyTz,
    referenceMoment,
  });

  if (shiftContext.ok === false) {
    const err = new Error(shiftContext.messageKey);
    (err as any).statusCode = shiftContext.statusCode;
    throw err;
  }

  const checkInTimeStr = params.checkInTime?.trim();
  const checkOutTimeStr = params.checkOutTime?.trim();

  if (!checkInTimeStr || !checkOutTimeStr) {
    const err = new Error("attendance.At_least_one_time_required");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const checkInDateTime = parseManualDateTimeInZone(baseDateStr, checkInTimeStr, zone);
  const checkOutDateTime = resolveManualCheckOutDateTime(
    checkInDateTime,
    baseDateStr,
    checkOutTimeStr,
    zone
  );

  const sessionValidation = validateManualSessionTimes({
    checkInTime: checkInDateTime,
    checkOutTime: checkOutDateTime,
    shiftWindow: shiftContext.shiftWindow,
    graceSettings: shiftContext.graceSettings,
  });

  if (sessionValidation.ok === false) {
    const err = new Error(sessionValidation.messageKey);
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }
}

/** Company cannot create/apply manual entry while a site request is still pending. */
export async function assertNoSitePendingManualEntryForGuardDate(params: {
  guardId: string;
  companyId: string;
  startOfDay: Date;
  endOfDay: Date;
}): Promise<void> {
  const existingSitePending = await ManualEntryRequest.findOne({
    guardId: params.guardId,
    companyId: params.companyId,
    date: { $gte: params.startOfDay, $lte: params.endOfDay },
    status: ManualEntryRequestStatus.PENDING,
    source: ManualEntrySource.SITE_REQUEST,
    isDeleted: 0,
  });

  if (existingSitePending) {
    const err = new Error("attendance.Manual_entry_site_pending_blocks_company");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }
}

const normalizeManualTimeHm = (value?: string | null): string | null => {
  if (value == null) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  const match = trimmed.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return trimmed;
  const hh = String(Math.min(23, Math.max(0, Number(match[1])))).padStart(2, "0");
  const mm = String(Math.min(59, Math.max(0, Number(match[2])))).padStart(2, "0");
  return `${hh}:${mm}`;
};

/** Block creating another manual entry with the same check-in/out times for the same guard/day/shift. */
export async function assertNoDuplicateManualEntrySessionTimes(params: {
  guardId: string;
  companyId: string;
  schedulingId: string;
  startOfDay: Date;
  endOfDay: Date;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  excludeRequestId?: string | mongoose.Types.ObjectId;
}): Promise<void> {
  const checkInTime = normalizeManualTimeHm(params.checkInTime);
  const checkOutTime = normalizeManualTimeHm(params.checkOutTime);
  if (!checkInTime && !checkOutTime) {
    return;
  }

  const query: Record<string, unknown> = {
    guardId: params.guardId,
    companyId: params.companyId,
    schedulingId: params.schedulingId,
    date: { $gte: params.startOfDay, $lte: params.endOfDay },
    status: {
      $in: [ManualEntryRequestStatus.PENDING, ManualEntryRequestStatus.APPLIED],
    },
    actionType: { $ne: ManualEntryActionType.DELETE_ATTENDANCE },
    isDeleted: 0,
  };

  if (params.excludeRequestId) {
    query._id = { $ne: params.excludeRequestId };
  }

  const timeMatchers: Record<string, unknown>[] = [
    {
      checkInTime,
      checkOutTime,
    },
  ];

  // Applied requests may store times on applied* fields after approve
  if (checkInTime && checkOutTime) {
    timeMatchers.push({
      appliedCheckInTime: checkInTime,
      appliedCheckOutTime: checkOutTime,
    });
  }

  query.$or = timeMatchers;

  const existing = await ManualEntryRequest.findOne(query).select("_id").lean();
  if (existing) {
    const err = new Error("attendance.Manual_entry_same_session_time_exists");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }
}

/** Site request only — link pending request to the day without applying the action. */
export async function stampPendingManualEntryOnDaily(params: {
  guardId: string;
  companyId: string;
  schedulingId: string;
  startOfDay: Date;
  endOfDay: Date;
  manualEntryRequestId: string | mongoose.Types.ObjectId;
  /** When true, always link pending id (edit/delete) even if a company action was already applied. */
  forceStamp?: boolean;
}) {
  let dailyAttendance = await DailyAttendance.findOne({
    assigneeId: params.guardId,
    companyId: params.companyId,
    date: { $gte: params.startOfDay, $lte: params.endOfDay },
    isDeleted: 0,
  });

  if (!dailyAttendance) {
    dailyAttendance = await createDailyAttendanceIfNotExists({
      guardId: String(params.guardId),
      companyId: params.companyId,
      date: params.startOfDay,
      status: DailyAttendanceStatus.PRESENT,
      scheduleId: params.schedulingId,
    });
  }

  if (!dailyAttendance) {
    return null;
  }

  const updatePayload: Record<string, unknown> = {
    scheduleId: new mongoose.Types.ObjectId(params.schedulingId),
  };

  // Keep applied company action request id unless this is an edit/delete pending stamp.
  if (params.forceStamp || !dailyAttendance.hasManualEntryAction) {
    updatePayload.manualEntryRequestId = new mongoose.Types.ObjectId(
      String(params.manualEntryRequestId)
    );
  }

  await DailyAttendance.updateOne({ _id: dailyAttendance._id }, { $set: updatePayload });
  return DailyAttendance.findById(dailyAttendance._id);
}

/** Company reject/cancel — clear pending request link from daily attendance. */
export async function clearPendingManualEntryFromDaily(params: {
  guardId: string;
  companyId: string;
  requestId: string | mongoose.Types.ObjectId;
  startOfDay: Date;
  endOfDay: Date;
}) {
  const dailyAttendance = await DailyAttendance.findOne({
    assigneeId: params.guardId,
    companyId: params.companyId,
    date: { $gte: params.startOfDay, $lte: params.endOfDay },
    isDeleted: 0,
    manualEntryRequestId: params.requestId,
  });

  if (!dailyAttendance) {
    return null;
  }

  dailyAttendance.manualEntryRequestId = null;
  await dailyAttendance.save();
  return dailyAttendance;
}

/** Remove provisional manual sessions that match a pending request's times (not yet approved). */
export async function removeManualEntrySessionsMatchingRequest(params: {
  request: Pick<
    ManualEntryRequestRevertRef,
    "guardId" | "schedulingId" | "date" | "actionType" | "checkInTime" | "checkOutTime"
  >;
  companyId: string;
}): Promise<void> {
  if (
    params.request.actionType === ManualEntryActionType.ABSENT ||
    params.request.actionType === ManualEntryActionType.DELETE_ATTENDANCE ||
    params.request.actionType === ManualEntryActionType.EDIT_ATTENDANCE
  ) {
    return;
  }

  const checkInTimeStr = params.request.checkInTime?.trim();
  const checkOutTimeStr = params.request.checkOutTime?.trim();
  if (!checkInTimeStr || !checkOutTimeStr) {
    return;
  }

  const companyTz = await getCompanyAttendanceTimezone(params.companyId);
  const zone = resolveAttendanceZone(companyTz);
  const baseDateStr = calendarDateKeyInZone(params.request.date, zone);
  const startOfDay = moment.tz(baseDateStr, zone).startOf("day").toDate();
  const endOfDay = moment.tz(baseDateStr, zone).endOf("day").toDate();

  const expectedCheckIn = parseManualDateTimeInZone(baseDateStr, checkInTimeStr, zone);
  const expectedCheckOut = resolveManualCheckOutDateTime(
    expectedCheckIn,
    baseDateStr,
    checkOutTimeStr,
    zone
  );

  const attendances = await Attendance.find({
    userId: params.request.guardId,
    schedulingId: params.request.schedulingId,
    isDeleted: 0,
    manualCheckIn: true,
    manualCheckOut: true,
    checkIn: { $gte: startOfDay, $lte: endOfDay },
  });

  for (const attendance of attendances) {
    if (!attendance.checkOut) continue;

    const checkInMatch =
      Math.abs(attendance.checkIn.getTime() - expectedCheckIn.getTime()) <= 60_000;
    const checkOutMatch =
      Math.abs(attendance.checkOut.getTime() - expectedCheckOut.getTime()) <= 60_000;

    if (checkInMatch && checkOutMatch) {
      await softDeleteAttendanceRecord(attendance);
    }
  }
}

/** Restore provisional manual sessions hidden when a site pending request was submitted. */
export async function restoreManualEntrySessionsMatchingRequest(params: {
  request: Pick<
    ManualEntryRequestRevertRef,
    "guardId" | "schedulingId" | "date" | "actionType" | "checkInTime" | "checkOutTime"
  >;
  companyId: string;
}): Promise<void> {
  if (
    params.request.actionType === ManualEntryActionType.ABSENT ||
    params.request.actionType === ManualEntryActionType.DELETE_ATTENDANCE ||
    params.request.actionType === ManualEntryActionType.EDIT_ATTENDANCE
  ) {
    return;
  }

  const checkInTimeStr = params.request.checkInTime?.trim();
  const checkOutTimeStr = params.request.checkOutTime?.trim();
  if (!checkInTimeStr || !checkOutTimeStr) {
    return;
  }

  const companyTz = await getCompanyAttendanceTimezone(params.companyId);
  const zone = resolveAttendanceZone(companyTz);
  const baseDateStr = calendarDateKeyInZone(params.request.date, zone);
  const startOfDay = moment.tz(baseDateStr, zone).startOf("day").toDate();
  const endOfDay = moment.tz(baseDateStr, zone).endOf("day").toDate();

  const expectedCheckIn = parseManualDateTimeInZone(baseDateStr, checkInTimeStr, zone);
  const expectedCheckOut = resolveManualCheckOutDateTime(
    expectedCheckIn,
    baseDateStr,
    checkOutTimeStr,
    zone
  );

  const attendances = await Attendance.find({
    userId: params.request.guardId,
    schedulingId: params.request.schedulingId,
    isDeleted: 1,
    manualCheckIn: true,
    manualCheckOut: true,
    checkIn: { $gte: startOfDay, $lte: endOfDay },
  });

  for (const attendance of attendances) {
    if (!attendance.checkOut) continue;

    const checkInMatch =
      Math.abs(attendance.checkIn.getTime() - expectedCheckIn.getTime()) <= 60_000;
    const checkOutMatch =
      Math.abs(attendance.checkOut.getTime() - expectedCheckOut.getTime()) <= 60_000;

    if (checkInMatch && checkOutMatch) {
      await revertAttendanceSoftDelete({
        attendanceId: attendance._id,
        companyId: params.companyId,
      });
    }
  }
}

/** True when this applied penalty manual entry is the active day stamp on User Attendance. */
export async function isManualEntryDayFinalAttendanceAction(params: {
  requestId: string | mongoose.Types.ObjectId;
  companyId: string;
  guardId: string | mongoose.Types.ObjectId;
  date: Date | string;
}): Promise<boolean> {
  const companyTz = await getCompanyAttendanceTimezone(params.companyId);
  const zone = resolveAttendanceZone(companyTz);
  const baseDateStr = calendarDateKeyInZone(params.date, zone);
  const startOfDay = moment.tz(baseDateStr, zone).startOf("day").toDate();
  const endOfDay = moment.tz(baseDateStr, zone).endOf("day").toDate();

  const daily = await DailyAttendance.findOne({
    assigneeId: params.guardId,
    companyId: params.companyId,
    date: { $gte: startOfDay, $lte: endOfDay },
    isDeleted: 0,
    hasManualEntryAction: true,
    manualEntryActionType: ManualEntryActionType.PENALTY_DEDUCTION,
  })
    .select("manualEntryRequestId")
    .lean();
  if (!daily) return false;
  if (!daily.manualEntryRequestId) return true;
  return String(daily.manualEntryRequestId) === String(params.requestId);
}

const REVOCABLE_MANUAL_ENTRY_ACTION_TYPES = [
  ManualEntryActionType.PENALTY_DEDUCTION,
  ManualEntryActionType.HALF_DAY,
  ManualEntryActionType.ABSENT,
];

/**
 * Clear manual-entry action badge from daily attendance but keep check-in/out sessions.
 * Used when revoke chooses "approve this attendance".
 * Recalc hours so half-day cuts are undone; restore Present when absent and sessions remain.
 */
async function clearManualEntryPenaltyStampKeepSessions(params: {
  dailyAttendance: mongoose.HydratedDocument<any>;
}): Promise<void> {
  const daily = params.dailyAttendance;
  const priorActionType = Number(daily.manualEntryActionType);
  daily.hasManualEntryAction = false;
  daily.manualEntryActionType = null;
  daily.manualEntryPenaltyAmount = null;
  daily.manualEntryAppliedBy = null;
  daily.manualEntryAppliedAt = null;
  daily.manualEntryRequestId = null;

  if (priorActionType === ManualEntryActionType.ABSENT) {
    const { startOfDay, endOfDay } = await (async () => {
      const companyTz = await getCompanyAttendanceTimezone(String(daily.companyId));
      const zone = resolveAttendanceZone(companyTz);
      const baseDateStr = calendarDateKeyInZone(daily.date, zone);
      return {
        startOfDay: moment.tz(baseDateStr, zone).startOf("day").toDate(),
        endOfDay: moment.tz(baseDateStr, zone).endOf("day").toDate(),
      };
    })();
    const activeSessions = await Attendance.countDocuments({
      userId: daily.assigneeId,
      isDeleted: 0,
      checkIn: { $gte: startOfDay, $lte: endOfDay },
    });
    if (activeSessions > 0) {
      daily.status = DailyAttendanceStatus.PRESENT;
      daily.type = DailyAttendanceType.AUTO;
    }
  }

  if (typeof daily.calculateAndUpdateHours === "function") {
    await daily.calculateAndUpdateHours();
  }
  if (!Array.isArray(daily.attendanceIds)) {
    daily.attendanceIds = [];
  }
  await daily.save();
}

export async function findPreviousSupersededManualEntry(params: {
  guardId: string | mongoose.Types.ObjectId;
  companyId: string | mongoose.Types.ObjectId;
  startOfDay: Date;
  endOfDay: Date;
  excludeRequestId?: string | mongoose.Types.ObjectId | null;
}) {
  const match: Record<string, unknown> = {
    guardId: params.guardId,
    companyId: params.companyId,
    date: { $gte: params.startOfDay, $lte: params.endOfDay },
    status: ManualEntryRequestStatus.SUPERSEDED,
    isDeleted: 0,
    $or: [
      { appliedActionType: { $in: REVOCABLE_MANUAL_ENTRY_ACTION_TYPES } },
      { actionType: { $in: REVOCABLE_MANUAL_ENTRY_ACTION_TYPES } },
    ],
  };
  if (params.excludeRequestId) {
    match._id = { $ne: params.excludeRequestId };
  }
  return ManualEntryRequest.findOne(match).sort({ appliedAt: -1, createdAt: -1 });
}

/**
 * Re-apply the most recent SUPERSEDED manual entry for the day (e.g. half day)
 * after a later penalty entry was revoked with keep_previous.
 */
export async function restorePreviousSupersededManualEntry(params: {
  previous: mongoose.HydratedDocument<ManualEntryRequestDoc>;
  companyId: string;
  actorId: string | mongoose.Types.ObjectId;
  actorUserType: UserType;
}): Promise<void> {
  const previous = params.previous;
  const appliedFields = await resolveAppliedManualEntryFields({
    request: previous,
    appliedActionType: previous.appliedActionType ?? previous.actionType,
    appliedCheckInTime: previous.appliedCheckInTime ?? previous.checkInTime,
    appliedCheckOutTime: previous.appliedCheckOutTime ?? previous.checkOutTime,
    appliedPenaltyAmount: previous.appliedPenaltyAmount ?? previous.penaltyAmount,
  });

  const applyResult = await applyManualEntryAction({
    guardId: String(previous.guardId),
    schedulingId: String(previous.schedulingId),
    companyId: params.companyId,
    siteManagementId: String(previous.siteManagementId),
    date: previous.date,
    actionType: appliedFields.appliedActionType,
    checkInTime: appliedFields.appliedCheckInTime,
    checkOutTime: appliedFields.appliedCheckOutTime,
    penaltyAmount: appliedFields.appliedPenaltyAmount,
    reason: previous.reason,
    actorId: String(params.actorId),
    actorUserType: params.actorUserType,
    source: previous.source,
    manualEntryRequestId: previous._id,
    attendanceId: null,
  });

  previous.status = ManualEntryRequestStatus.APPLIED;
  previous.attendanceId = applyResult.attendanceId;
  previous.appliedActionType = appliedFields.appliedActionType;
  previous.appliedCheckInTime = appliedFields.appliedCheckInTime;
  previous.appliedCheckOutTime = appliedFields.appliedCheckOutTime;
  previous.appliedPenaltyAmount = appliedFields.appliedPenaltyAmount;
  previous.appliedBy = new mongoose.Types.ObjectId(String(params.actorId)) as any;
  previous.appliedAt = new Date();
  await previous.save();
}

/**
 * Company revoke of an APPLIED day-level manual entry (penalty / half day / absent).
 * - approve: remove salary (if any) + clear badge; keep this entry's session times / restore hours
 * - keep_previous: remove salary, remove this entry's sessions, restore the prior
 *   SUPERSEDED day action on User Attendance
 */
export async function revokeAppliedManualEntryPenalty(params: {
  requestId: string | mongoose.Types.ObjectId;
  companyId: string;
  revokedBy: string | mongoose.Types.ObjectId;
  revokedByUserType: UserType;
  revokeReason?: string | null;
  attendanceAction?: "approve" | "keep_previous" | null;
}): Promise<{ request: any; isDayFinalAttendanceAction: boolean }> {
  const request = await ManualEntryRequest.findOne({
    _id: params.requestId,
    companyId: params.companyId,
    isDeleted: 0,
  });
  if (!request) {
    const err = new Error("attendance.manual_entry_not_found");
    (err as any).statusCode = StatusCodes.NOT_FOUND;
    throw err;
  }
  if (Number(request.status) !== ManualEntryRequestStatus.APPLIED) {
    const err = new Error("penalty.only_applied_manual_can_revoke");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }
  const appliedType = Number(request.appliedActionType ?? request.actionType);
  if (!REVOCABLE_MANUAL_ENTRY_ACTION_TYPES.includes(appliedType)) {
    const err = new Error("penalty.only_penalty_manual_can_revoke");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const companyTz = await getCompanyAttendanceTimezone(params.companyId);
  const zone = resolveAttendanceZone(companyTz);
  const baseDateStr = calendarDateKeyInZone(request.date, zone);
  const startOfDay = moment.tz(baseDateStr, zone).startOf("day").toDate();
  const endOfDay = moment.tz(baseDateStr, zone).endOf("day").toDate();

  // Must own the active daily stamp — older superseded actions cannot be revoked.
  const dailyAttendance = await DailyAttendance.findOne({
    assigneeId: request.guardId,
    companyId: params.companyId,
    date: { $gte: startOfDay, $lte: endOfDay },
    isDeleted: 0,
    hasManualEntryAction: true,
    manualEntryRequestId: request._id,
  });
  if (!dailyAttendance) {
    const err = new Error("penalty.only_active_day_final_can_revoke");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const isDayFinal = true;
  if (!params.attendanceAction) {
    const err = new Error("penalty.attendance_action_required");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const attendanceAction = params.attendanceAction ?? null;

  const penaltyAmount = Number(request.appliedPenaltyAmount ?? request.penaltyAmount ?? 0);
  if (penaltyAmount > 0) {
    await removePenaltyFromSalary(
      request.guardId,
      params.companyId,
      startOfDay,
      penaltyAmount
    );
  }

  if (isDayFinal && dailyAttendance) {
    if (attendanceAction === "keep_previous") {
      // Drop this entry's sessions so the previous action can be restored cleanly.
      if (request.attendanceId) {
        const linkedAttendance = await Attendance.findOne({
          _id: request.attendanceId,
          isDeleted: 0,
        });
        if (linkedAttendance) {
          await softDeleteAttendanceRecord(linkedAttendance);
        }
      }
      await removeManualEntrySessionsMatchingRequest({
        request: {
          guardId: request.guardId,
          schedulingId: request.schedulingId,
          date: request.date,
          actionType: appliedType,
          checkInTime: request.appliedCheckInTime ?? request.checkInTime,
          checkOutTime: request.appliedCheckOutTime ?? request.checkOutTime,
        },
        companyId: params.companyId,
      });
      await clearManualEntryPenaltyStampKeepSessions({ dailyAttendance });
    } else {
      // approve: clear badge; restore hours / Present; keep session times as normal attendance
      await clearManualEntryPenaltyStampKeepSessions({ dailyAttendance });
    }
  }

  request.status = ManualEntryRequestStatus.REVOKED;
  request.revokeAttendanceAction = attendanceAction;
  request.revokedBy = new mongoose.Types.ObjectId(String(params.revokedBy)) as any;
  request.revokedAt = new Date();
  request.revokeReason = params.revokeReason?.trim() || null;
  await request.save();

  if (attendanceAction === "keep_previous") {
    // Lazy import avoids circular dependency with dayFinalRestoreHelper.
    const { restorePreviousDayFinalAfterRevoke } = await import("./dayFinalRestoreHelper");
    await restorePreviousDayFinalAfterRevoke({
      guardId: request.guardId,
      companyId: params.companyId,
      startOfDay,
      endOfDay,
      exclude: { manualEntryId: request._id },
      actorId: params.revokedBy,
      actorUserType: params.revokedByUserType,
    });
  }

  return { request, isDayFinalAttendanceAction: false };
}

/**
 * Clears User Attendance manual-entry penalty badges that still point at revoked requests
 * (e.g. older revoke with keep_previous left the stamp). Safe to call before list/detail.
 */
export async function clearStaleRevokedManualEntryPenaltyStamps(params: {
  companyId: string | mongoose.Types.ObjectId;
  guardId?: string | mongoose.Types.ObjectId | null;
  startOfDay?: Date | null;
  endOfDay?: Date | null;
}): Promise<number> {
  const match: Record<string, unknown> = {
    companyId: params.companyId,
    isDeleted: 0,
    hasManualEntryAction: true,
    manualEntryActionType: { $in: REVOCABLE_MANUAL_ENTRY_ACTION_TYPES },
  };
  if (params.guardId) {
    match.assigneeId = params.guardId;
  }
  if (params.startOfDay && params.endOfDay) {
    match.date = { $gte: params.startOfDay, $lte: params.endOfDay };
  }

  const dailies = await DailyAttendance.find(match);
  if (!dailies.length) return 0;

  const requestIds = dailies
    .map((row) => row.manualEntryRequestId)
    .filter(Boolean);
  const inactiveLinkedIds = new Set<string>();
  if (requestIds.length) {
    const linkedRequests = await ManualEntryRequest.find({
      _id: { $in: requestIds },
      isDeleted: 0,
      status: { $ne: ManualEntryRequestStatus.APPLIED },
    })
      .select("_id")
      .lean();
    for (const row of linkedRequests) {
      inactiveLinkedIds.add(String(row._id));
    }
  }

  let cleared = 0;
  for (const daily of dailies) {
    const linkedId = daily.manualEntryRequestId
      ? String(daily.manualEntryRequestId)
      : "";

    if (linkedId && inactiveLinkedIds.has(linkedId)) {
      await clearManualEntryPenaltyStampKeepSessions({ dailyAttendance: daily });
      cleared += 1;
      continue;
    }

    // Legacy stamp without request id: clear only when no APPLIED revocable entry remains that day.
    if (!linkedId) {
      const companyTz = await getCompanyAttendanceTimezone(String(daily.companyId));
      const zone = resolveAttendanceZone(companyTz);
      const baseDateStr = calendarDateKeyInZone(daily.date, zone);
      const startOfDay = moment.tz(baseDateStr, zone).startOf("day").toDate();
      const endOfDay = moment.tz(baseDateStr, zone).endOf("day").toDate();
      const appliedStillExists = await ManualEntryRequest.exists({
        companyId: daily.companyId,
        guardId: daily.assigneeId,
        isDeleted: 0,
        status: ManualEntryRequestStatus.APPLIED,
        $or: [
          { appliedActionType: { $in: REVOCABLE_MANUAL_ENTRY_ACTION_TYPES } },
          { actionType: { $in: REVOCABLE_MANUAL_ENTRY_ACTION_TYPES } },
        ],
        date: { $gte: startOfDay, $lte: endOfDay },
      });
      if (appliedStillExists) continue;

      const revokedForDay = await ManualEntryRequest.exists({
        companyId: daily.companyId,
        guardId: daily.assigneeId,
        isDeleted: 0,
        status: ManualEntryRequestStatus.REVOKED,
        $or: [
          { appliedActionType: { $in: REVOCABLE_MANUAL_ENTRY_ACTION_TYPES } },
          { actionType: { $in: REVOCABLE_MANUAL_ENTRY_ACTION_TYPES } },
        ],
        date: { $gte: startOfDay, $lte: endOfDay },
      });
      if (revokedForDay) {
        await clearManualEntryPenaltyStampKeepSessions({ dailyAttendance: daily });
        cleared += 1;
      }
    }
  }

  // Finish keep_previous restores that cleared the stamp but did not re-apply prior action.
  await repairKeepPreviousManualEntryRestores(params);

  return cleared;
}

/**
 * If a penalty was revoked with keep_previous but the prior SUPERSEDED action was not
 * restored (e.g. interrupted revoke), re-apply it onto User Attendance.
 */
async function repairKeepPreviousManualEntryRestores(params: {
  companyId: string | mongoose.Types.ObjectId;
  guardId?: string | mongoose.Types.ObjectId | null;
  startOfDay?: Date | null;
  endOfDay?: Date | null;
}): Promise<void> {
  const match: Record<string, unknown> = {
    companyId: params.companyId,
    isDeleted: 0,
    status: ManualEntryRequestStatus.REVOKED,
    // keep_previous restores prior action; null covers older revokes before the flag existed
    revokeAttendanceAction: { $in: ["keep_previous", null] },
    $or: [
      { appliedActionType: ManualEntryActionType.PENALTY_DEDUCTION },
      { actionType: ManualEntryActionType.PENALTY_DEDUCTION },
    ],
  };
  if (params.guardId) match.guardId = params.guardId;
  if (params.startOfDay && params.endOfDay) {
    match.date = { $gte: params.startOfDay, $lte: params.endOfDay };
  }

  const revokedRows = await ManualEntryRequest.find(match)
    .sort({ appliedAt: -1, createdAt: -1 })
    .limit(50);
  if (!revokedRows.length) return;

  for (const revoked of revokedRows) {
    const companyTz = await getCompanyAttendanceTimezone(String(revoked.companyId));
    const zone = resolveAttendanceZone(companyTz);
    const baseDateStr = calendarDateKeyInZone(revoked.date, zone);
    const startOfDay = moment.tz(baseDateStr, zone).startOf("day").toDate();
    const endOfDay = moment.tz(baseDateStr, zone).endOf("day").toDate();

    const appliedExists = await ManualEntryRequest.exists({
      companyId: revoked.companyId,
      guardId: revoked.guardId,
      date: { $gte: startOfDay, $lte: endOfDay },
      status: ManualEntryRequestStatus.APPLIED,
      isDeleted: 0,
    });
    if (appliedExists) continue;

    const daily = await DailyAttendance.findOne({
      assigneeId: revoked.guardId,
      companyId: revoked.companyId,
      date: { $gte: startOfDay, $lte: endOfDay },
      isDeleted: 0,
    });
    if (daily?.hasManualEntryAction) continue;

    const previous = await findPreviousSupersededManualEntry({
      guardId: revoked.guardId,
      companyId: revoked.companyId,
      startOfDay,
      endOfDay,
      excludeRequestId: revoked._id,
    });
    if (!previous) continue;

    try {
      await restorePreviousSupersededManualEntry({
        previous,
        companyId: String(revoked.companyId),
        actorId: revoked.appliedBy || revoked.requestedBy,
        actorUserType: UserType.COMPANY,
      });
    } catch (error) {
      console.error("Failed to repair keep_previous manual entry restore:", error);
    }
  }
}

async function revertAppliedManualEntryOnDaily(params: {
  dailyAttendance: mongoose.HydratedDocument<any>;
  request: ManualEntryRequestRevertRef;
  companyId: string;
  startOfDay: Date;
  endOfDay: Date;
}): Promise<void> {
  const actionType =
    params.dailyAttendance.manualEntryActionType ?? params.request.actionType;

  if (actionType === ManualEntryActionType.PENALTY_DEDUCTION) {
    const penaltyAmount = Number(
      params.dailyAttendance.manualEntryPenaltyAmount ?? params.request.penaltyAmount ?? 0
    );
    if (penaltyAmount > 0) {
      await removePenaltyFromSalary(
        params.request.guardId,
        params.companyId,
        params.startOfDay,
        penaltyAmount
      );
    }
  }

  if (params.request.attendanceId) {
    const linkedAttendance = await Attendance.findOne({
      _id: params.request.attendanceId,
      isDeleted: 0,
    });
    if (linkedAttendance) {
      await softDeleteAttendanceRecord(linkedAttendance);
    }
  }

  await removeManualEntrySessionsMatchingRequest({
    request: params.request,
    companyId: params.companyId,
  });

  params.dailyAttendance.hasManualEntryAction = false;
  params.dailyAttendance.manualEntryActionType = null;
  params.dailyAttendance.manualEntryPenaltyAmount = null;
  params.dailyAttendance.manualEntryAppliedBy = null;
  params.dailyAttendance.manualEntryAppliedAt = null;
  params.dailyAttendance.manualEntryRequestId = null;

  if (actionType === ManualEntryActionType.ABSENT) {
    const activeSessions = await Attendance.countDocuments({
      userId: params.request.guardId,
      isDeleted: 0,
      checkIn: { $gte: params.startOfDay, $lte: params.endOfDay },
    });
    if (activeSessions > 0) {
      params.dailyAttendance.status = DailyAttendanceStatus.PRESENT;
      params.dailyAttendance.type = DailyAttendanceType.AUTO;
    }
  }

  if (typeof params.dailyAttendance.calculateAndUpdateHours === "function") {
    await params.dailyAttendance.calculateAndUpdateHours();
  }

  await params.dailyAttendance.save();
}

/** Undo all side effects for a pending/rejected manual entry request. */
export async function revertManualEntryRequestEffects(params: {
  request: ManualEntryRequestRevertRef;
  companyId: string;
}): Promise<void> {
  const companyTz = await getCompanyAttendanceTimezone(params.companyId);
  const zone = resolveAttendanceZone(companyTz);
  const baseDateStr = calendarDateKeyInZone(params.request.date, zone);
  const startOfDay = moment.tz(baseDateStr, zone).startOf("day").toDate();
  const endOfDay = moment.tz(baseDateStr, zone).endOf("day").toDate();

  if (params.request.actionType === ManualEntryActionType.DELETE_ATTENDANCE) {
    if (params.request.attendanceId) {
      await revertAttendanceSoftDelete({
        attendanceId: params.request.attendanceId,
        companyId: params.companyId,
      });
    }

    await clearPendingManualEntryFromDaily({
      guardId: String(params.request.guardId),
      companyId: params.companyId,
      requestId: params.request._id,
      startOfDay,
      endOfDay,
    });
    return;
  }

  if (params.request.actionType === ManualEntryActionType.EDIT_ATTENDANCE) {
    await clearPendingManualEntryFromDaily({
      guardId: String(params.request.guardId),
      companyId: params.companyId,
      requestId: params.request._id,
      startOfDay,
      endOfDay,
    });
    return;
  }

  const dailyAttendance = await DailyAttendance.findOne({
    assigneeId: params.request.guardId,
    companyId: params.companyId,
    date: { $gte: startOfDay, $lte: endOfDay },
    isDeleted: 0,
  });

  if (
    dailyAttendance?.hasManualEntryAction &&
    dailyAttendance.manualEntryRequestId &&
    String(dailyAttendance.manualEntryRequestId) === String(params.request._id)
  ) {
    const linkedAppliedRequest = await ManualEntryRequest.findOne({
      _id: dailyAttendance.manualEntryRequestId,
      status: ManualEntryRequestStatus.APPLIED,
      isDeleted: 0,
    });

    if (linkedAppliedRequest) {
      await revertAppliedManualEntryOnDaily({
        dailyAttendance,
        request: linkedAppliedRequest,
        companyId: params.companyId,
        startOfDay,
        endOfDay,
      });
      return;
    }
  }

  await restoreManualEntrySessionsMatchingRequest({
    request: params.request,
    companyId: params.companyId,
  });

  if (params.request.attendanceId) {
    const linkedAttendance = await Attendance.findOne({
      _id: params.request.attendanceId,
      isDeleted: 0,
    });
    if (linkedAttendance) {
      await softDeleteAttendanceRecord(linkedAttendance);
    }
  }

  await clearPendingManualEntryFromDaily({
    guardId: String(params.request.guardId),
    companyId: params.companyId,
    requestId: params.request._id,
    startOfDay,
    endOfDay,
  });
}

async function stampManualEntryOnDaily(params: {
  dailyAttendance: mongoose.HydratedDocument<any> | null;
  guardId: string;
  companyId: string;
  startOfDay: Date;
  endOfDay: Date;
  schedulingId: string;
  actionType?: ManualEntryActionType | null;
  actorId: string;
  manualEntryRequestId?: string | mongoose.Types.ObjectId | null;
  attendanceId?: mongoose.Types.ObjectId | null;
  penaltyAmount?: number | null;
}) {
  if (!params.dailyAttendance) {
    return null;
  }

  if (params.actionType != null) {
    params.dailyAttendance.hasManualEntryAction = true;
    params.dailyAttendance.manualEntryActionType = params.actionType;
    params.dailyAttendance.manualEntryPenaltyAmount =
      params.actionType === ManualEntryActionType.PENALTY_DEDUCTION
        ? Number(params.penaltyAmount ?? 0) || null
        : null;
    params.dailyAttendance.manualEntryAppliedBy = requireObjectId(
      params.actorId,
      "error.unauthorized"
    );
    params.dailyAttendance.manualEntryAppliedAt = new Date();
    params.dailyAttendance.type = DailyAttendanceType.MANUAL;
    params.dailyAttendance.hasApprovalRejection = false;
    params.dailyAttendance.approvalRejectionActionType = null;
    params.dailyAttendance.dayFinalActionSource = null;
    params.dailyAttendance.dayFinalActionAt = null;
    params.dailyAttendance.dayFinalActionType = null;
    params.dailyAttendance.dayFinalActionPenaltyAmount = null;
    params.dailyAttendance.dayFinalActionApprovalId = null;
    params.dailyAttendance.dayFinalActionApprovalType = null;
    params.dailyAttendance.dayFinalActionSelfieReminderId = null;
    params.dailyAttendance.dayFinalActionPenaltyId = null;
  }

  if (params.manualEntryRequestId) {
    params.dailyAttendance.manualEntryRequestId = requireObjectId(
      params.manualEntryRequestId,
      "attendance.Manual_entry_not_found"
    );
  }

  if (params.attendanceId) {
    if (!params.dailyAttendance.attendanceIds.some((id: mongoose.Types.ObjectId) => String(id) === String(params.attendanceId))) {
      params.dailyAttendance.attendanceIds.push(params.attendanceId);
    }
  }

  if (params.schedulingId) {
    params.dailyAttendance.scheduleId = requireObjectId(
      params.schedulingId,
      "attendance.No_active_scheduling"
    );
  }

  await params.dailyAttendance.save();
  return params.dailyAttendance;
}

/** Before applying a newer manual entry action, undo the previous applied action for the day. */
async function revertExistingAppliedManualEntryBeforeApply(params: {
  guardId: string;
  companyId: string;
  startOfDay: Date;
  endOfDay: Date;
  excludeRequestId?: string | mongoose.Types.ObjectId | null;
}): Promise<mongoose.HydratedDocument<any> | null> {
  let dailyAttendance = await DailyAttendance.findOne({
    assigneeId: params.guardId,
    companyId: params.companyId,
    date: { $gte: params.startOfDay, $lte: params.endOfDay },
    isDeleted: 0,
  });

  if (!dailyAttendance?.hasManualEntryAction) {
    return dailyAttendance;
  }

  let previousApplied: ManualEntryRequestRevertRef | null = null;

  if (dailyAttendance.manualEntryRequestId) {
    const linkedApplied = await ManualEntryRequest.findOne({
      _id: dailyAttendance.manualEntryRequestId,
      status: ManualEntryRequestStatus.APPLIED,
      isDeleted: 0,
    });

    if (
      linkedApplied &&
      (!params.excludeRequestId ||
        String(linkedApplied._id) !== String(params.excludeRequestId))
    ) {
      previousApplied = linkedApplied;
    }
  }

  if (!previousApplied) {
    const previousAppliedQuery: Record<string, unknown> = {
      guardId: params.guardId,
      companyId: params.companyId,
      date: { $gte: params.startOfDay, $lte: params.endOfDay },
      status: ManualEntryRequestStatus.APPLIED,
      isDeleted: 0,
    };

    if (params.excludeRequestId) {
      previousAppliedQuery._id = { $ne: params.excludeRequestId };
    }

    previousApplied = await ManualEntryRequest.findOne(previousAppliedQuery).sort({
      appliedAt: -1,
      createdAt: -1,
    });
  }

  if (previousApplied) {
    await revertAppliedManualEntryOnDaily({
      dailyAttendance,
      request: previousApplied,
      companyId: params.companyId,
      startOfDay: params.startOfDay,
      endOfDay: params.endOfDay,
    });
  } else {
    await revertAppliedManualEntryOnDaily({
      dailyAttendance,
      request: {
        guardId: dailyAttendance.assigneeId,
        schedulingId: dailyAttendance.scheduleId,
        date: params.startOfDay,
        actionType: dailyAttendance.manualEntryActionType,
        penaltyAmount: dailyAttendance.manualEntryPenaltyAmount,
        attendanceId: null,
      } as ManualEntryRequestRevertRef,
      companyId: params.companyId,
      startOfDay: params.startOfDay,
      endOfDay: params.endOfDay,
    });
  }

  const supersededQuery: Record<string, unknown> = {
    guardId: params.guardId,
    companyId: params.companyId,
    date: { $gte: params.startOfDay, $lte: params.endOfDay },
    status: ManualEntryRequestStatus.APPLIED,
    isDeleted: 0,
  };

  if (params.excludeRequestId) {
    supersededQuery._id = { $ne: params.excludeRequestId };
  }

  await ManualEntryRequest.updateMany(supersededQuery, {
    $set: { status: ManualEntryRequestStatus.SUPERSEDED },
  });

  return DailyAttendance.findOne({
    assigneeId: params.guardId,
    companyId: params.companyId,
    date: { $gte: params.startOfDay, $lte: params.endOfDay },
    isDeleted: 0,
  });
}

export async function applyManualEntryAction(
  input: ApplyManualEntryInput
): Promise<ApplyManualEntryResult> {
  if (!mongoose.Types.ObjectId.isValid(String(input.actorId ?? "").trim())) {
    const err = new Error("error.unauthorized");
    (err as any).statusCode = StatusCodes.FORBIDDEN;
    throw err;
  }

  const companyTz = await getCompanyAttendanceTimezone(input.companyId);
  const zone = resolveAttendanceZone(companyTz);

  if (isTodayInCompanyZone(input.date, zone)) {
    const err = new Error("attendance.Manual_entry_not_allowed_for_today");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const guard = await User.findOne({
    _id: input.guardId,
    companyId: input.companyId,
    userType: { $in: [UserType.GUARD, UserType.SITE_SUPERVISOR] },
    isDeleted: 0,
  });

  if (!guard) {
    const err = new Error("guard.Guard_not_found");
    (err as any).statusCode = StatusCodes.NOT_FOUND;
    throw err;
  }

  const baseDateStr = calendarDateKeyInZone(input.date, zone);
  const referenceMoment = moment.tz(baseDateStr, zone);
  const startOfDay = referenceMoment.clone().startOf("day").toDate();
  const endOfDay = referenceMoment.clone().endOf("day").toDate();

  if (moment(input.date).isAfter(moment.utc())) {
    const err = new Error("attendance.Scheduling_not_started");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const scheduling = await Scheduling.findOne({
    _id: input.schedulingId,
    assigneeId: input.guardId,
    fromDate: { $lte: endOfDay },
    toDate: { $gte: startOfDay },
    isDeleted: 0,
  });

  if (!scheduling) {
    const err = new Error("attendance.No_active_scheduling");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const shiftContext = await loadManualShiftContext({
    shiftId: String(scheduling.shiftId),
    companyId: input.companyId,
    companyTz,
    referenceMoment,
  });

  if (shiftContext.ok === false) {
    const err = new Error(shiftContext.messageKey);
    (err as any).statusCode = shiftContext.statusCode;
    throw err;
  }

  const { shiftWindow, graceSettings } = shiftContext;
  let attendanceId: mongoose.Types.ObjectId | null = null;
  let dailyAttendance = await revertExistingAppliedManualEntryBeforeApply({
    guardId: input.guardId,
    companyId: input.companyId,
    startOfDay,
    endOfDay,
    excludeRequestId: input.manualEntryRequestId,
  });

  if (input.actionType === ManualEntryActionType.ABSENT) {
    dailyAttendance = await markDailyAttendanceAbsentForDate(
      input.guardId,
      input.companyId,
      startOfDay,
      endOfDay,
      scheduling._id
    );
    if (dailyAttendance) {
      dailyAttendance.notes = input.reason?.trim() || "Manual Entry - Absent";
    }
    await stampManualEntryOnDaily({
      dailyAttendance,
      guardId: input.guardId,
      companyId: input.companyId,
      startOfDay,
      endOfDay,
      schedulingId: String(scheduling._id),
      actionType: input.actionType,
      actorId: input.actorId,
      manualEntryRequestId: input.manualEntryRequestId,
    });
    return { attendanceId: null, dailyAttendance };
  }

  const checkInTimeStr = input.checkInTime?.trim();
  const checkOutTimeStr = input.checkOutTime?.trim();

  if (!checkInTimeStr || !checkOutTimeStr) {
    const err = new Error("attendance.At_least_one_time_required");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const checkInDateTime = parseManualDateTimeInZone(baseDateStr, checkInTimeStr, zone);
  const checkOutDateTime = resolveManualCheckOutDateTime(
    checkInDateTime,
    baseDateStr,
    checkOutTimeStr,
    zone
  );

  const sessionValidation = validateManualSessionTimes({
    checkInTime: checkInDateTime,
    checkOutTime: checkOutDateTime,
    shiftWindow,
    graceSettings,
  });

  if (sessionValidation.ok === false) {
    const err = new Error(sessionValidation.messageKey);
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const dailyAttendanceExisting = await DailyAttendance.findOne({
    assigneeId: input.guardId,
    companyId: input.companyId,
    date: { $gte: startOfDay, $lte: endOfDay },
    isDeleted: 0,
  });

  const replaceAttendanceId = input.attendanceId
    ? String(input.attendanceId).trim()
    : "";
  let existingAttendanceToReplace: mongoose.HydratedDocument<any> | null = null;

  if (replaceAttendanceId) {
    if (!mongoose.Types.ObjectId.isValid(replaceAttendanceId)) {
      const err = new Error("attendance.attendance_not_found");
      (err as any).statusCode = StatusCodes.NOT_FOUND;
      throw err;
    }

    existingAttendanceToReplace = await Attendance.findOne({
      _id: replaceAttendanceId,
      userId: input.guardId,
      isDeleted: 0,
    });

    if (!existingAttendanceToReplace) {
      const err = new Error("attendance.attendance_not_found");
      (err as any).statusCode = StatusCodes.NOT_FOUND;
      throw err;
    }
  }

  if (dailyAttendanceExisting) {
    const hoursData = await calculateDailyAttendanceHours(
      dailyAttendanceExisting,
      checkInDateTime,
      checkOutDateTime,
      existingAttendanceToReplace?._id ?? null
    );
    if (!hoursData) {
      const err = new Error("attendance.Total_attendance_duration_cannot_exceed_24_hours");
      (err as any).statusCode = StatusCodes.BAD_REQUEST;
      throw err;
    }
  }

  if (
    await checkAttendanceTimeConflict(
      input.guardId,
      checkInDateTime,
      checkOutDateTime,
      existingAttendanceToReplace?._id ?? null
    )
  ) {
    const err = new Error("attendance.Time_conflict_exists");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const recordEnteredByUserId = await resolveManualEntryRecordEnteredByUserId(input);

  let attendance: mongoose.HydratedDocument<any>;

  if (existingAttendanceToReplace) {
    existingAttendanceToReplace.checkIn = checkInDateTime;
    existingAttendanceToReplace.checkOut = checkOutDateTime;
    existingAttendanceToReplace.ipAddress =
      input.ipAddress || existingAttendanceToReplace.ipAddress;
    existingAttendanceToReplace.manualCheckIn = true;
    existingAttendanceToReplace.manualCheckInBy = recordEnteredByUserId;
    existingAttendanceToReplace.manualCheckOut = true;
    existingAttendanceToReplace.manualCheckOutBy = recordEnteredByUserId;
    existingAttendanceToReplace.autoCheckedOut = false;
    await existingAttendanceToReplace.save();
    attendance = existingAttendanceToReplace;
    attendanceId = attendance._id;
  } else {
    attendance = new Attendance({
      userId: input.guardId,
      schedulingId: scheduling._id,
      checkIn: checkInDateTime,
      checkOut: checkOutDateTime,
      ipAddress: input.ipAddress,
      isDeleted: 0,
      manualCheckIn: true,
      manualCheckInBy: recordEnteredByUserId,
      manualCheckOut: true,
      manualCheckOutBy: recordEnteredByUserId,
    });
    await attendance.save();
    attendanceId = attendance._id;
  }

  await recordManualAttendanceGrace({
    attendance,
    guardId: input.guardId,
    companyId: input.companyId,
    schedulingId: scheduling._id,
    siteId: scheduling.siteManagementId,
    shiftWindow,
    checkIn: checkInDateTime,
    checkOut: checkOutDateTime,
  });

  await updateDailyAttendanceForCheckIn(
    input.guardId,
    String(scheduling._id),
    input.companyId,
    attendance._id,
    startOfDay,
    endOfDay
  );
  await updateDailyAttendanceForCheckOut(attendance._id, startOfDay, endOfDay);

  if (input.actionType === ManualEntryActionType.HALF_DAY) {
    dailyAttendance = await applyHalfDayLeaveRejection(
      input.guardId,
      input.companyId,
      startOfDay,
      endOfDay,
      scheduling._id,
      attendance._id
    );
    if (dailyAttendance) {
      dailyAttendance.notes = input.reason?.trim() || "Manual Entry - Half Day";
      await dailyAttendance.save();
    }
  } else if (input.actionType === ManualEntryActionType.PENALTY_DEDUCTION) {
    const penaltyAmount = Number(input.penaltyAmount ?? 0);
    if (!penaltyAmount || penaltyAmount <= 0) {
      const err = new Error("attendance.penaltyAmount_required");
      (err as any).statusCode = StatusCodes.BAD_REQUEST;
      throw err;
    }

    await assertPenaltyAmountWithinSalaryLimit(
      input.guardId,
      input.companyId,
      startOfDay,
      penaltyAmount
    );

    await applyPenaltyDeductionToSalary(input.guardId, input.companyId, startOfDay, penaltyAmount);

    dailyAttendance = await DailyAttendance.findOne({
      assigneeId: input.guardId,
      companyId: input.companyId,
      date: { $gte: startOfDay, $lte: endOfDay },
      isDeleted: 0,
    });
    if (dailyAttendance) {
      dailyAttendance.notes =
        input.reason?.trim() || `Manual Entry - Penalty ${formatAppCurrency(penaltyAmount)}`;
    }
  }

  if (!dailyAttendance) {
    dailyAttendance = await DailyAttendance.findOne({
      assigneeId: input.guardId,
      companyId: input.companyId,
      date: { $gte: startOfDay, $lte: endOfDay },
      isDeleted: 0,
    });
  }

  await stampManualEntryOnDaily({
    dailyAttendance,
    guardId: input.guardId,
    companyId: input.companyId,
    startOfDay,
    endOfDay,
    schedulingId: String(scheduling._id),
    actionType: input.actionType,
    actorId: input.actorId,
    manualEntryRequestId: input.manualEntryRequestId,
    attendanceId,
    penaltyAmount: input.penaltyAmount,
  });

  if (isAttendanceSessionCountable(attendance)) {
    await newPayrollController.updateSalaryForAttendance(attendance);
  }

  return { attendanceId, dailyAttendance };
}

export type ApplyManualAttendanceTimesInput = {
  guardId: string;
  schedulingId: string;
  companyId: string;
  date: string | Date;
  checkInTime: string;
  checkOutTime: string;
  actorId: string;
  actorUserType?: UserType;
  ipAddress?: string;
};

/** Record check-in/check-out only — no manual entry request or guard action. */
export async function applyManualAttendanceTimesOnly(
  input: ApplyManualAttendanceTimesInput
): Promise<ApplyManualEntryResult> {
  const companyTz = await getCompanyAttendanceTimezone(input.companyId);
  const zone = resolveAttendanceZone(companyTz);

  if (isTodayInCompanyZone(input.date, zone)) {
    const err = new Error("attendance.Manual_entry_not_allowed_for_today");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const guard = await User.findOne({
    _id: input.guardId,
    companyId: input.companyId,
    userType: { $in: [UserType.GUARD, UserType.SITE_SUPERVISOR] },
    isDeleted: 0,
  });

  if (!guard) {
    const err = new Error("guard.Guard_not_found");
    (err as any).statusCode = StatusCodes.NOT_FOUND;
    throw err;
  }

  const baseDateStr = calendarDateKeyInZone(input.date, zone);
  const referenceMoment = moment.tz(baseDateStr, zone);
  const startOfDay = referenceMoment.clone().startOf("day").toDate();
  const endOfDay = referenceMoment.clone().endOf("day").toDate();

  if (
    input.actorUserType === UserType.COMPANY ||
    input.actorUserType === UserType.COMPANY_ROLE
  ) {
    await assertNoSitePendingManualEntryForGuardDate({
      guardId: input.guardId,
      companyId: input.companyId,
      startOfDay,
      endOfDay,
    });
  }

  if (moment(input.date).isAfter(moment.utc())) {
    const err = new Error("attendance.Scheduling_not_started");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  await assertGuardShiftHasNoPendingAttendanceApproval({
    guardId: input.guardId,
    schedulingId: input.schedulingId,
    startOfDay,
    endOfDay,
  });

  await validateManualEntryShiftTimes({
    guardId: input.guardId,
    companyId: input.companyId,
    schedulingId: input.schedulingId,
    date: input.date,
    actionType: null,
    checkInTime: input.checkInTime,
    checkOutTime: input.checkOutTime,
  });

  await assertNoDuplicateManualEntrySessionTimes({
    guardId: input.guardId,
    companyId: input.companyId,
    schedulingId: input.schedulingId,
    startOfDay,
    endOfDay,
    checkInTime: input.checkInTime,
    checkOutTime: input.checkOutTime,
  });

  const scheduling = await Scheduling.findOne({
    _id: input.schedulingId,
    assigneeId: input.guardId,
    fromDate: { $lte: endOfDay },
    toDate: { $gte: startOfDay },
    isDeleted: 0,
  });

  if (!scheduling) {
    const err = new Error("attendance.No_active_scheduling");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const shiftContext = await loadManualShiftContext({
    shiftId: String(scheduling.shiftId),
    companyId: input.companyId,
    companyTz,
    referenceMoment,
  });

  if (shiftContext.ok === false) {
    const err = new Error(shiftContext.messageKey);
    (err as any).statusCode = shiftContext.statusCode;
    throw err;
  }

  const { shiftWindow, graceSettings } = shiftContext;
  const checkInTimeStr = input.checkInTime.trim();
  const checkOutTimeStr = input.checkOutTime.trim();

  const checkInDateTime = parseManualDateTimeInZone(baseDateStr, checkInTimeStr, zone);
  const checkOutDateTime = resolveManualCheckOutDateTime(
    checkInDateTime,
    baseDateStr,
    checkOutTimeStr,
    zone
  );

  const sessionValidation = validateManualSessionTimes({
    checkInTime: checkInDateTime,
    checkOutTime: checkOutDateTime,
    shiftWindow,
    graceSettings,
  });

  if (sessionValidation.ok === false) {
    const err = new Error(sessionValidation.messageKey);
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const dailyAttendanceExisting = await DailyAttendance.findOne({
    assigneeId: input.guardId,
    companyId: input.companyId,
    date: { $gte: startOfDay, $lte: endOfDay },
    isDeleted: 0,
  });

  if (dailyAttendanceExisting) {
    const hoursData = await calculateDailyAttendanceHours(
      dailyAttendanceExisting,
      checkInDateTime,
      checkOutDateTime,
      null
    );
    if (!hoursData) {
      const err = new Error("attendance.Total_attendance_duration_cannot_exceed_24_hours");
      (err as any).statusCode = StatusCodes.BAD_REQUEST;
      throw err;
    }
  }

  if (await checkAttendanceTimeConflict(input.guardId, checkInDateTime, checkOutDateTime)) {
    const err = new Error("attendance.Time_conflict_exists");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const attendance = new Attendance({
    userId: input.guardId,
    schedulingId: scheduling._id,
    checkIn: checkInDateTime,
    checkOut: checkOutDateTime,
    ipAddress: input.ipAddress,
    isDeleted: 0,
    manualCheckIn: true,
    manualCheckInBy: input.actorId,
    manualCheckOut: true,
    manualCheckOutBy: input.actorId,
  });
  await attendance.save();

  await recordManualAttendanceGrace({
    attendance,
    guardId: input.guardId,
    companyId: input.companyId,
    schedulingId: scheduling._id,
    siteId: scheduling.siteManagementId,
    shiftWindow,
    checkIn: checkInDateTime,
    checkOut: checkOutDateTime,
  });

  await recordAppliedManualAttendanceTimesRequest({
    guardId: input.guardId,
    companyId: input.companyId,
    schedulingId: String(scheduling._id),
    siteManagementId: String(scheduling.siteManagementId),
    date: startOfDay,
    checkInTime: checkInTimeStr,
    checkOutTime: checkOutTimeStr,
    actorId: input.actorId,
    actorUserType: input.actorUserType ?? UserType.COMPANY,
    attendanceId: attendance._id,
  });

  await updateDailyAttendanceForCheckIn(
    input.guardId,
    String(scheduling._id),
    input.companyId,
    attendance._id,
    startOfDay,
    endOfDay
  );
  await updateDailyAttendanceForCheckOut(attendance._id, startOfDay, endOfDay);

  const dailyAttendance = await DailyAttendance.findOne({
    assigneeId: input.guardId,
    companyId: input.companyId,
    date: { $gte: startOfDay, $lte: endOfDay },
    isDeleted: 0,
  });

  if (isAttendanceSessionCountable(attendance)) {
    await newPayrollController.updateSalaryForAttendance(attendance);
  }

  return { attendanceId: attendance._id, dailyAttendance };
}

async function recordAppliedManualAttendanceTimesRequest(params: {
  guardId: string;
  companyId: string;
  schedulingId: string;
  siteManagementId: mongoose.Types.ObjectId | string;
  date: Date;
  checkInTime: string;
  checkOutTime: string;
  actorId: string;
  actorUserType: UserType;
  attendanceId: mongoose.Types.ObjectId;
}): Promise<void> {
  const source =
    params.actorUserType === UserType.SITE_SUPERVISOR
      ? ManualEntrySource.SITE_REQUEST
      : ManualEntrySource.COMPANY_DIRECT;

  await ManualEntryRequest.create({
    guardId: params.guardId,
    companyId: params.companyId,
    siteManagementId: params.siteManagementId,
    schedulingId: params.schedulingId,
    date: params.date,
    actionType: null,
    checkInTime: params.checkInTime.trim(),
    checkOutTime: params.checkOutTime.trim(),
    status: ManualEntryRequestStatus.APPLIED,
    source,
    requestedBy: params.actorId,
    requestedByUserType: params.actorUserType,
    appliedBy: params.actorId,
    appliedAt: new Date(),
    appliedCheckInTime: params.checkInTime.trim(),
    appliedCheckOutTime: params.checkOutTime.trim(),
    attendanceId: params.attendanceId,
    isDeleted: 0,
  });
}

export async function createManualEntryRequestRecord(params: {
  guardId: string;
  companyId: string;
  siteManagementId: string;
  schedulingId: string;
  date: string | Date;
  actionType: ManualEntryActionType;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  penaltyAmount?: number | null;
  reason?: string | null;
  requestedBy: string;
  requestedByUserType: UserType;
  source: ManualEntrySource;
  attendanceId?: string | mongoose.Types.ObjectId | null;
}): Promise<mongoose.HydratedDocument<ManualEntryRequestDoc>> {
  const companyTz = await getCompanyAttendanceTimezone(params.companyId);
  const zone = resolveAttendanceZone(companyTz);

  if (isTodayInCompanyZone(params.date, zone)) {
    const err = new Error("attendance.Manual_entry_not_allowed_for_today");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  if (params.actionType == null) {
    const err = new Error("attendance.Manual_entry_action_required");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  if (params.actionType !== ManualEntryActionType.ABSENT) {
    if (!params.checkInTime?.trim() || !params.checkOutTime?.trim()) {
      const err = new Error("attendance.At_least_one_time_required");
      (err as any).statusCode = StatusCodes.BAD_REQUEST;
      throw err;
    }
  }

  if (params.actionType === ManualEntryActionType.PENALTY_DEDUCTION) {
    const penaltyAmount = Number(params.penaltyAmount ?? 0);
    if (!penaltyAmount || penaltyAmount <= 0) {
      const err = new Error("attendance.penaltyAmount_required");
      (err as any).statusCode = StatusCodes.BAD_REQUEST;
      throw err;
    }

    await assertPenaltyAmountWithinSalaryLimit(
      params.guardId,
      params.companyId,
      moment(params.date).toDate(),
      penaltyAmount
    );
  }

  if (!params.reason?.trim() || params.reason.trim().length < 2) {
    const err = new Error("attendance.Manual_entry_reason_required");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const siteManagementId = String(params.siteManagementId ?? "").trim();
  if (!mongoose.Types.ObjectId.isValid(siteManagementId)) {
    const err = new Error("site.Site_not_found");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const baseDateStr = calendarDateKeyInZone(params.date, zone);
  const startOfDay = moment.tz(baseDateStr, zone).startOf("day").toDate();
  const endOfDay = moment.tz(baseDateStr, zone).endOf("day").toDate();

  await assertGuardShiftHasNoPendingAttendanceApproval({
    guardId: params.guardId,
    schedulingId: params.schedulingId,
    startOfDay,
    endOfDay,
  });

  await validateManualEntryShiftTimes({
    guardId: params.guardId,
    companyId: params.companyId,
    schedulingId: params.schedulingId,
    date: params.date,
    actionType: params.actionType,
    checkInTime: params.checkInTime,
    checkOutTime: params.checkOutTime,
  });

  if (params.actionType !== ManualEntryActionType.ABSENT) {
    await assertNoDuplicateManualEntrySessionTimes({
      guardId: params.guardId,
      companyId: params.companyId,
      schedulingId: params.schedulingId,
      startOfDay,
      endOfDay,
      checkInTime: params.checkInTime,
      checkOutTime: params.checkOutTime,
    });
  }

  if (params.source === ManualEntrySource.COMPANY_DIRECT) {
    await assertNoSitePendingManualEntryForGuardDate({
      guardId: params.guardId,
      companyId: params.companyId,
      startOfDay,
      endOfDay,
    });
  }

  const request = await ManualEntryRequest.create({
    guardId: params.guardId,
    companyId: params.companyId,
    siteManagementId,
    schedulingId: params.schedulingId,
    date: startOfDay,
    actionType: params.actionType,
    checkInTime: params.checkInTime?.trim() || null,
    checkOutTime: params.checkOutTime?.trim() || null,
    penaltyAmount:
      params.actionType === ManualEntryActionType.PENALTY_DEDUCTION
        ? Number(params.penaltyAmount ?? 0)
        : null,
    reason: params.reason?.trim() || null,
    status: ManualEntryRequestStatus.PENDING,
    source: params.source,
    requestedBy: params.requestedBy,
    requestedByUserType: params.requestedByUserType,
    attendanceId: params.attendanceId && mongoose.Types.ObjectId.isValid(String(params.attendanceId))
      ? new mongoose.Types.ObjectId(String(params.attendanceId))
      : null,
  });

  if (params.source === ManualEntrySource.SITE_REQUEST) {
    await stampPendingManualEntryOnDaily({
      guardId: params.guardId,
      companyId: params.companyId,
      schedulingId: params.schedulingId,
      startOfDay,
      endOfDay,
      manualEntryRequestId: request._id,
    });

    await removeManualEntrySessionsMatchingRequest({
      request,
      companyId: params.companyId,
    });
  }

  return request;
}

/** Company approves a site delete request — remove the session only; keep day-level manual actions. */
export async function finalizeApprovedAttendanceDeleteRequest(params: {
  request: ManualEntryRequestRevertRef;
  companyId: string;
}): Promise<void> {
  const companyTz = await getCompanyAttendanceTimezone(params.companyId);
  const zone = resolveAttendanceZone(companyTz);
  const baseDateStr = calendarDateKeyInZone(params.request.date, zone);
  const startOfDay = moment.tz(baseDateStr, zone).startOf("day").toDate();
  const endOfDay = moment.tz(baseDateStr, zone).endOf("day").toDate();

  if (params.request.attendanceId) {
    const attendance = await Attendance.findOne({
      _id: params.request.attendanceId,
      isDeleted: 0,
    });

    if (attendance) {
      await softDeleteAttendanceRecord(attendance);
    }
  }

  await clearPendingManualEntryFromDaily({
    guardId: String(params.request.guardId),
    companyId: params.companyId,
    requestId: params.request._id,
    startOfDay,
    endOfDay,
  });
}

export async function cancelSitePendingManualEntryRequest(params: {
  requestId: string;
  companyId: string;
  siteManagementId: string;
}): Promise<mongoose.HydratedDocument<ManualEntryRequestDoc>> {
  const request = await ManualEntryRequest.findOne({
    _id: params.requestId,
    companyId: params.companyId,
    siteManagementId: params.siteManagementId,
    status: ManualEntryRequestStatus.PENDING,
    source: ManualEntrySource.SITE_REQUEST,
    isDeleted: 0,
  });

  if (!request) {
    const processedRequest = await ManualEntryRequest.findOne({
      _id: params.requestId,
      companyId: params.companyId,
      siteManagementId: params.siteManagementId,
      source: ManualEntrySource.SITE_REQUEST,
      isDeleted: 0,
    });

    if (processedRequest) {
      const err = new Error("attendance.Manual_entry_request_already_processed");
      (err as any).statusCode = StatusCodes.CONFLICT;
      throw err;
    }

    const err = new Error("attendance.Manual_entry_not_found");
    (err as any).statusCode = StatusCodes.NOT_FOUND;
    throw err;
  }

  await revertManualEntryRequestEffects({
    request,
    companyId: params.companyId,
  });

  request.status = ManualEntryRequestStatus.CANCELLED;
  await request.save();

  return request;
}

async function assertNoPendingAttendanceApprovalOnSessions(
  attendanceIds: mongoose.Types.ObjectId[]
): Promise<void> {
  if (!attendanceIds.length) return;

  const attendances = await Attendance.find({
    _id: { $in: attendanceIds },
    isDeleted: 0,
  }).select("checkInApprovalStatus checkOutApprovalStatus");

  for (const attendance of attendances) {
    if (
      attendance.checkInApprovalStatus === AttendanceApprovalStatus.PENDING ||
      attendance.checkOutApprovalStatus === AttendanceApprovalStatus.PENDING
    ) {
      const err = new Error("attendance.Attendance_approval_pending");
      (err as any).statusCode = StatusCodes.BAD_REQUEST;
      throw err;
    }
  }

  const approvals = await AttendanceApproval.find({
    attendanceId: { $in: attendanceIds },
    isDeleted: 0,
  });

  for (const approval of approvals) {
    const { companyStatus } = hydrateApprovalActorStatuses(approval);
    if (companyStatus === AttendanceApprovalStatus.PENDING) {
      const err = new Error("attendance.Attendance_approval_pending");
      (err as any).statusCode = StatusCodes.BAD_REQUEST;
      throw err;
    }
  }
}

export async function assertGuardShiftHasNoPendingAttendanceApproval(params: {
  guardId: string;
  schedulingId: string;
  startOfDay: Date;
  endOfDay: Date;
}): Promise<void> {
  const attendances = await Attendance.find({
    userId: params.guardId,
    schedulingId: params.schedulingId,
    isDeleted: 0,
    checkIn: { $gte: params.startOfDay, $lte: params.endOfDay },
  }).select("_id");

  await assertNoPendingAttendanceApprovalOnSessions(attendances.map((attendance) => attendance._id));
}

export async function assertAttendanceAllowsDelete(attendanceId: string): Promise<void> {
  if (!mongoose.Types.ObjectId.isValid(attendanceId)) {
    const err = new Error("attendance.Invalid_attendance_id");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  await assertNoPendingAttendanceApprovalOnSessions([
    new mongoose.Types.ObjectId(attendanceId),
  ]);
}

export async function softDeleteAttendanceRecord(
  attendance: mongoose.HydratedDocument<any>
): Promise<void> {
  await assertAttendanceAllowsDelete(String(attendance._id));

  let companyId: string | undefined;
  const schedulingRef = attendance.schedulingId;

  if (
    schedulingRef &&
    typeof schedulingRef === "object" &&
    schedulingRef !== null &&
    "companyId" in schedulingRef &&
    (schedulingRef as { companyId?: unknown }).companyId
  ) {
    companyId = String((schedulingRef as { companyId: unknown }).companyId);
  } else if (schedulingRef) {
    const scheduling = await Scheduling.findById(schedulingRef).select("companyId").lean();
    companyId = scheduling?.companyId ? String(scheduling.companyId) : undefined;
  }

  if (!companyId) {
    const err = new Error("attendance.attendance_not_found");
    (err as any).statusCode = StatusCodes.NOT_FOUND;
    throw err;
  }

  attendance.isDeleted = 1;
  await attendance.save();

  const companyTz = await getCompanyAttendanceTimezone(companyId);
  const zone = resolveAttendanceZone(companyTz);
  const startOfDay = moment.tz(attendance.checkIn, zone).startOf("day").toDate();
  const endOfDay = moment.tz(attendance.checkIn, zone).endOf("day").toDate();

  await updateDailyAttendanceMinutesOnDelete(attendance, startOfDay, endOfDay, companyId);
  if (isAttendanceSessionCountable(attendance)) {
    await newPayrollController.updateSalaryForAttendance(attendance);
  }
}

export async function revertAttendanceSoftDelete(params: {
  attendanceId: string | mongoose.Types.ObjectId;
  companyId: string;
}) {
  const attendance = await Attendance.findOne({
    _id: params.attendanceId,
    isDeleted: 1,
  }).populate({
    path: "schedulingId",
    select: "companyId siteManagementId",
    match: { companyId: params.companyId },
  });

  if (!attendance || !attendance.schedulingId) {
    const err = new Error("attendance.attendance_not_found");
    (err as any).statusCode = StatusCodes.NOT_FOUND;
    throw err;
  }

  attendance.isDeleted = 0;
  await attendance.save();

  const companyTz = await getCompanyAttendanceTimezone(params.companyId);
  const zone = resolveAttendanceZone(companyTz);
  const startOfDay = moment.tz(attendance.checkIn, zone).startOf("day").toDate();
  const endOfDay = moment.tz(attendance.checkIn, zone).endOf("day").toDate();

  await updateDailyAttendanceForCheckIn(
    String(attendance.userId),
    String(attendance.schedulingId),
    params.companyId,
    attendance._id,
    startOfDay,
    endOfDay
  );

  if (attendance.checkOut) {
    await updateDailyAttendanceForCheckOut(attendance._id, startOfDay, endOfDay);
  }

  if (isAttendanceSessionCountable(attendance)) {
    await newPayrollController.updateSalaryForAttendance(attendance);
  }

  return attendance;
}

export async function isCompanyDirectManualEntryAttendance(
  attendanceId: mongoose.Types.ObjectId | string
): Promise<boolean> {
  const linked = await ManualEntryRequest.exists({
    attendanceId,
    source: ManualEntrySource.COMPANY_DIRECT,
    isDeleted: 0,
  });
  if (linked) return true;

  const attendance = await Attendance.findOne({
    _id: attendanceId,
    isDeleted: 0,
  })
    .select("manualCheckIn manualCheckOut manualCheckInBy manualCheckOutBy")
    .lean();

  if (!attendance?.manualCheckIn && !attendance?.manualCheckOut) {
    return false;
  }

  const actorId = attendance.manualCheckInBy ?? attendance.manualCheckOutBy;
  if (!actorId) return false;

  const actor = await User.findOne({ _id: actorId, isDeleted: 0 }).select("userType").lean();
  return actor?.userType === UserType.COMPANY || actor?.userType === UserType.COMPANY_ROLE;
}

export async function submitSiteAttendanceDeleteRequest(params: {
  attendanceId: string;
  companyId: string;
  siteManagementId: string;
  requestedBy: string;
  reason?: string | null;
}) {
  const attendance = await Attendance.findOne({
    _id: params.attendanceId,
    isDeleted: 0,
  }).populate({
    path: "schedulingId",
    select: "companyId siteManagementId assigneeId",
    match: { companyId: params.companyId },
  });

  if (!attendance || !attendance.schedulingId) {
    const deletedAttendance = await Attendance.findOne({
      _id: params.attendanceId,
      isDeleted: 1,
    }).populate({
      path: "schedulingId",
      select: "companyId siteManagementId assigneeId",
      match: { companyId: params.companyId },
    });

    if (deletedAttendance?.schedulingId) {
      const deletedScheduling = deletedAttendance.schedulingId as unknown as {
        siteManagementId: mongoose.Types.ObjectId;
      };

      if (String(deletedScheduling.siteManagementId) === String(params.siteManagementId)) {
        const err = new Error("attendance.attendance_entry_already_deleted_refresh");
        (err as any).statusCode = StatusCodes.CONFLICT;
        throw err;
      }
    }

    const err = new Error("attendance.attendance_not_found");
    (err as any).statusCode = StatusCodes.NOT_FOUND;
    throw err;
  }

  const scheduling = attendance.schedulingId as unknown as {
    _id: mongoose.Types.ObjectId;
    companyId: mongoose.Types.ObjectId;
    siteManagementId: mongoose.Types.ObjectId;
    assigneeId: mongoose.Types.ObjectId;
  };

  if (String(scheduling.siteManagementId) !== String(params.siteManagementId)) {
    const err = new Error("error.unauthorized");
    (err as any).statusCode = StatusCodes.FORBIDDEN;
    throw err;
  }

  if (await isCompanyDirectManualEntryAttendance(attendance._id)) {
    const err = new Error("attendance.Manual_entry_company_created_not_deletable_by_site");
    (err as any).statusCode = StatusCodes.FORBIDDEN;
    throw err;
  }

  const companyTz = await getCompanyAttendanceTimezone(params.companyId);
  const zone = resolveAttendanceZone(companyTz);
  const baseDateStr = moment(attendance.checkIn).tz(zone).format("YYYY-MM-DD");

  if (isTodayInCompanyZone(baseDateStr, zone)) {
    const err = new Error("attendance.Manual_entry_not_allowed_for_today");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const startOfDay = moment.tz(baseDateStr, zone).startOf("day").toDate();
  const endOfDay = moment.tz(baseDateStr, zone).endOf("day").toDate();

  const pendingAddRequest = await ManualEntryRequest.findOne({
    guardId: scheduling.assigneeId ?? attendance.userId,
    schedulingId: scheduling._id,
    date: { $gte: startOfDay, $lte: endOfDay },
    status: ManualEntryRequestStatus.PENDING,
    actionType: { $ne: ManualEntryActionType.DELETE_ATTENDANCE },
    isDeleted: 0,
  });

  if (pendingAddRequest) {
    const err = new Error("attendance.Manual_entry_cancel_pending_add_first");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const existingPendingDelete = await ManualEntryRequest.findOne({
    attendanceId: attendance._id,
    actionType: ManualEntryActionType.DELETE_ATTENDANCE,
    status: ManualEntryRequestStatus.PENDING,
    isDeleted: 0,
  });

  if (existingPendingDelete) {
    const err = new Error("attendance.Manual_entry_request_already_pending");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  await softDeleteAttendanceRecord(attendance);

  const sessionCheckInTime = moment(attendance.checkIn).tz(zone).format("HH:mm");
  const sessionCheckOutTime = attendance.checkOut
    ? moment(attendance.checkOut).tz(zone).format("HH:mm")
    : null;

  const request = await ManualEntryRequest.create({
    guardId: scheduling.assigneeId ?? attendance.userId,
    companyId: params.companyId,
    siteManagementId: params.siteManagementId,
    schedulingId: scheduling._id,
    date: startOfDay,
    actionType: ManualEntryActionType.DELETE_ATTENDANCE,
    checkInTime: sessionCheckInTime,
    checkOutTime: sessionCheckOutTime,
    penaltyAmount: null,
    reason: params.reason?.trim() || null,
    status: ManualEntryRequestStatus.PENDING,
    source: ManualEntrySource.SITE_REQUEST,
    requestedBy: params.requestedBy,
    requestedByUserType: UserType.SITE_SUPERVISOR,
    attendanceId: attendance._id,
  });

  await stampPendingManualEntryOnDaily({
    guardId: String(attendance.userId),
    companyId: params.companyId,
    schedulingId: String(scheduling._id),
    startOfDay,
    endOfDay,
    manualEntryRequestId: request._id,
    forceStamp: true,
  });

  return request;
}

export async function submitSiteAttendanceEditRequest(params: {
  attendanceId: string;
  companyId: string;
  siteManagementId: string;
  requestedBy: string;
  type: 1 | 2;
  time: string;
  date?: string;
  reason?: string | null;
}) {
  const attendance = await Attendance.findOne({
    _id: params.attendanceId,
    isDeleted: 0,
  }).populate({
    path: "schedulingId",
    select: "companyId siteManagementId assigneeId shiftId",
    match: { companyId: params.companyId },
  });

  if (!attendance || !attendance.schedulingId) {
    const deletedAttendance = await Attendance.findOne({
      _id: params.attendanceId,
      isDeleted: 1,
    }).populate({
      path: "schedulingId",
      select: "companyId siteManagementId assigneeId",
      match: { companyId: params.companyId },
    });

    if (deletedAttendance?.schedulingId) {
      const deletedScheduling = deletedAttendance.schedulingId as unknown as {
        siteManagementId: mongoose.Types.ObjectId;
      };

      if (String(deletedScheduling.siteManagementId) === String(params.siteManagementId)) {
        const err = new Error("attendance.attendance_entry_already_deleted_refresh");
        (err as any).statusCode = StatusCodes.CONFLICT;
        throw err;
      }
    }

    const err = new Error("attendance.attendance_not_found");
    (err as any).statusCode = StatusCodes.NOT_FOUND;
    throw err;
  }

  const scheduling = attendance.schedulingId as unknown as {
    _id: mongoose.Types.ObjectId;
    companyId: mongoose.Types.ObjectId;
    siteManagementId: mongoose.Types.ObjectId;
    assigneeId: mongoose.Types.ObjectId;
    shiftId: mongoose.Types.ObjectId;
  };

  if (String(scheduling.siteManagementId) !== String(params.siteManagementId)) {
    const err = new Error("error.unauthorized");
    (err as any).statusCode = StatusCodes.FORBIDDEN;
    throw err;
  }

  if (await isCompanyDirectManualEntryAttendance(attendance._id)) {
    const err = new Error("attendance.Manual_entry_company_created_not_editable_by_site");
    (err as any).statusCode = StatusCodes.FORBIDDEN;
    throw err;
  }

  const companyTz = await getCompanyAttendanceTimezone(params.companyId);
  const zone = resolveAttendanceZone(companyTz);
  const baseDateStr = params.date
    ? calendarDateKeyInZone(params.date, zone)
    : moment(attendance.checkIn).tz(zone).format("YYYY-MM-DD");

  if (isTodayInCompanyZone(baseDateStr, zone)) {
    const err = new Error("attendance.Manual_entry_not_allowed_for_today");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const startOfDay = moment.tz(baseDateStr, zone).startOf("day").toDate();
  const endOfDay = moment.tz(baseDateStr, zone).endOf("day").toDate();

  await assertNoPendingAttendanceApprovalOnSessions([attendance._id]);

  const pendingAddRequest = await ManualEntryRequest.findOne({
    guardId: scheduling.assigneeId ?? attendance.userId,
    schedulingId: scheduling._id,
    date: { $gte: startOfDay, $lte: endOfDay },
    status: ManualEntryRequestStatus.PENDING,
    source: ManualEntrySource.SITE_REQUEST,
    actionType: {
      $in: [
        ManualEntryActionType.PENALTY_DEDUCTION,
        ManualEntryActionType.HALF_DAY,
        ManualEntryActionType.ABSENT,
      ],
    },
    isDeleted: 0,
  });

  if (pendingAddRequest) {
    const err = new Error("attendance.Manual_entry_cancel_pending_add_first");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const existingPendingEdit = await ManualEntryRequest.findOne({
    attendanceId: attendance._id,
    actionType: ManualEntryActionType.EDIT_ATTENDANCE,
    status: ManualEntryRequestStatus.PENDING,
    isDeleted: 0,
  });

  if (existingPendingEdit) {
    const err = new Error("attendance.Manual_entry_request_already_pending");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const sessionCheckInTime = moment(attendance.checkIn).tz(zone).format("HH:mm");
  const sessionCheckOutTime = attendance.checkOut
    ? moment(attendance.checkOut).tz(zone).format("HH:mm")
    : null;

  const proposedCheckInTime = params.type === 1 ? params.time.trim() : sessionCheckInTime;
  const proposedCheckOutTime =
    params.type === 2 ? params.time.trim() : sessionCheckOutTime;

  const referenceMoment = moment.tz(baseDateStr, zone);
  const shiftContext = await loadManualShiftContext({
    shiftId: String(scheduling.shiftId),
    companyId: params.companyId,
    companyTz,
    referenceMoment,
  });

  if (shiftContext.ok === false) {
    const err = new Error(shiftContext.messageKey);
    (err as any).statusCode = shiftContext.statusCode;
    throw err;
  }

  const proposedCheckInDateTime = parseManualDateTimeInZone(
    baseDateStr,
    proposedCheckInTime,
    zone
  );
  let proposedCheckOutDateTime: Date | null = null;

  if (proposedCheckOutTime?.trim()) {
    proposedCheckOutDateTime = resolveManualCheckOutDateTime(
      proposedCheckInDateTime,
      baseDateStr,
      proposedCheckOutTime.trim(),
      zone
    );

    const sessionValidation = validateManualSessionTimes({
      checkInTime: proposedCheckInDateTime,
      checkOutTime: proposedCheckOutDateTime,
      shiftWindow: shiftContext.shiftWindow,
      graceSettings: shiftContext.graceSettings,
    });
    if (sessionValidation.ok === false) {
      const err = new Error(sessionValidation.messageKey);
      (err as any).statusCode = StatusCodes.BAD_REQUEST;
      throw err;
    }
  } else if (attendance.checkOut && proposedCheckInDateTime >= attendance.checkOut) {
    const err = new Error("attendance.Check_in_time_must_be_before_check_out");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  } else if (params.type === 1) {
    const checkInValidation = validateManualCheckInAgainstShift({
      checkInTime: proposedCheckInDateTime,
      shiftWindow: shiftContext.shiftWindow,
      graceSettings: shiftContext.graceSettings,
    });
    if (checkInValidation.ok === false) {
      const err = new Error(checkInValidation.messageKey);
      (err as any).statusCode = StatusCodes.BAD_REQUEST;
      throw err;
    }
  }

  if (
    await checkAttendanceTimeConflict(
      attendance.userId.toString(),
      proposedCheckInDateTime,
      proposedCheckOutDateTime ?? undefined,
      attendance._id
    )
  ) {
    const err = new Error("attendance.Time_conflict_exists");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const request = await ManualEntryRequest.create({
    guardId: scheduling.assigneeId ?? attendance.userId,
    companyId: params.companyId,
    siteManagementId: params.siteManagementId,
    schedulingId: scheduling._id,
    date: startOfDay,
    actionType: ManualEntryActionType.EDIT_ATTENDANCE,
    checkInTime: proposedCheckInTime,
    checkOutTime: proposedCheckOutTime,
    penaltyAmount: null,
    reason: params.reason?.trim() || null,
    status: ManualEntryRequestStatus.PENDING,
    source: ManualEntrySource.SITE_REQUEST,
    requestedBy: params.requestedBy,
    requestedByUserType: UserType.SITE_SUPERVISOR,
    attendanceId: attendance._id,
  });

  await stampPendingManualEntryOnDaily({
    guardId: String(attendance.userId),
    companyId: params.companyId,
    schedulingId: String(scheduling._id),
    startOfDay,
    endOfDay,
    manualEntryRequestId: request._id,
    forceStamp: true,
  });

  return request;
}

/** Company approves a site edit request — apply proposed times to the attendance session. */
export async function finalizeApprovedAttendanceEditRequest(params: {
  request: ManualEntryRequestRevertRef;
  companyId: string;
  actorId: string;
}): Promise<void> {
  const companyTz = await getCompanyAttendanceTimezone(params.companyId);
  const zone = resolveAttendanceZone(companyTz);
  const baseDateStr = calendarDateKeyInZone(params.request.date, zone);
  const startOfDay = moment.tz(baseDateStr, zone).startOf("day").toDate();
  const endOfDay = moment.tz(baseDateStr, zone).endOf("day").toDate();

  if (!params.request.attendanceId) {
    const err = new Error("attendance.attendance_not_found");
    (err as any).statusCode = StatusCodes.NOT_FOUND;
    throw err;
  }

  const attendance = await Attendance.findOne({
    _id: params.request.attendanceId,
    isDeleted: 0,
  });

  if (!attendance) {
    const err = new Error("attendance.attendance_not_found");
    (err as any).statusCode = StatusCodes.NOT_FOUND;
    throw err;
  }

  const originalCheckInStr = moment(attendance.checkIn).tz(zone).format("HH:mm");
  const originalCheckOutStr = attendance.checkOut
    ? moment(attendance.checkOut).tz(zone).format("HH:mm")
    : null;

  const checkInTimeStr = params.request.checkInTime?.trim();
  if (!checkInTimeStr) {
    const err = new Error("attendance.At_least_one_time_required");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const scheduling = await Scheduling.findOne({
    _id: attendance.schedulingId,
    isDeleted: 0,
  }).select("shiftId");
  const referenceMoment = moment.tz(baseDateStr, zone);
  const shiftContext = scheduling?.shiftId
    ? await loadManualShiftContext({
        shiftId: String(scheduling.shiftId),
        companyId: params.companyId,
        companyTz,
        referenceMoment,
      })
    : null;

  const checkInDateTime = parseManualDateTimeInZone(baseDateStr, checkInTimeStr, zone);
  let checkOutDateTime: Date | null = null;
  const checkOutTimeStr = params.request.checkOutTime?.trim();

  if (checkOutTimeStr) {
    checkOutDateTime = resolveManualCheckOutDateTime(
      checkInDateTime,
      baseDateStr,
      checkOutTimeStr,
      zone
    );

    if (shiftContext?.ok === true) {
      const sessionValidation = validateManualSessionTimes({
        checkInTime: checkInDateTime,
        checkOutTime: checkOutDateTime,
        shiftWindow: shiftContext.shiftWindow,
        graceSettings: shiftContext.graceSettings,
      });
      if (sessionValidation.ok === false) {
        const err = new Error(sessionValidation.messageKey);
        (err as any).statusCode = StatusCodes.BAD_REQUEST;
        throw err;
      }
    } else if (checkOutDateTime <= checkInDateTime) {
      const err = new Error("attendance.Check_out_time_must_be_after_check_in");
      (err as any).statusCode = StatusCodes.BAD_REQUEST;
      throw err;
    }
  } else if (attendance.checkOut && checkInDateTime >= attendance.checkOut) {
    const err = new Error("attendance.Check_in_time_must_be_before_check_out");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  } else if (shiftContext?.ok === true) {
    const checkInValidation = validateManualCheckInAgainstShift({
      checkInTime: checkInDateTime,
      shiftWindow: shiftContext.shiftWindow,
      graceSettings: shiftContext.graceSettings,
    });
    if (checkInValidation.ok === false) {
      const err = new Error(checkInValidation.messageKey);
      (err as any).statusCode = StatusCodes.BAD_REQUEST;
      throw err;
    }
  }

  if (
    await checkAttendanceTimeConflict(
      attendance.userId.toString(),
      checkInDateTime,
      checkOutDateTime ?? undefined,
      attendance._id
    )
  ) {
    const err = new Error("attendance.Time_conflict_exists");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const dailyAttendance = await DailyAttendance.findOne({
    assigneeId: attendance.userId,
    companyId: params.companyId,
    date: { $gte: startOfDay, $lte: endOfDay },
    isDeleted: 0,
  });

  if (dailyAttendance && checkOutDateTime) {
    const data = await calculateDailyAttendanceHours(
      dailyAttendance,
      checkInDateTime,
      checkOutDateTime,
      attendance._id
    );
    if (!data) {
      const err = new Error("attendance.Total_attendance_duration_cannot_exceed_24_hours");
      (err as any).statusCode = StatusCodes.BAD_REQUEST;
      throw err;
    }
  }

  attendance.checkIn = checkInDateTime;
  if (checkInTimeStr !== originalCheckInStr) {
    attendance.manualCheckIn = true;
    attendance.manualCheckInBy = params.actorId as any;
    attendance.autoCheckedOut = false;
  }

  if (checkOutTimeStr) {
    attendance.checkOut = checkOutDateTime!;
    if (checkOutTimeStr !== originalCheckOutStr) {
      attendance.manualCheckOut = true;
      attendance.manualCheckOutBy = params.actorId as any;
    }
  }

  await attendance.save();

  if (checkOutDateTime) {
    await updateDailyAttendanceForCheckOut(attendance._id.toString(), startOfDay, endOfDay);
  } else {
    await updateDailyAttendanceForCheckIn(
      attendance.userId.toString(),
      attendance.schedulingId.toString(),
      params.companyId,
      attendance._id.toString(),
      startOfDay,
      endOfDay
    );
  }

  if (isAttendanceSessionCountable(attendance)) {
    await newPayrollController.updateSalaryForAttendance(attendance);
  }

  await clearPendingManualEntryFromDaily({
    guardId: String(attendance.userId),
    companyId: params.companyId,
    requestId: params.request._id,
    startOfDay,
    endOfDay,
  });
}
