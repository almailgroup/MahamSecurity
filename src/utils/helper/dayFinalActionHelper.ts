import mongoose from "mongoose";
import { Attendance } from "../../models/attendanceModel";
import { AttendanceApproval } from "../../models/attendanceApprovalModel";
import { DailyAttendance } from "../../models/dailyAttendanceModel";
import { Penalty } from "../../models/penaltyModel";
import {
  AttendanceApprovalStatus,
  AttendanceApprovalType,
  AttendanceRejectionActionType,
  DailyAttendanceStatus,
  DailyAttendanceType,
  DayFinalActionSource,
  PenaltyStatus,
  SelfieReminderHistoryEventType,
  SelfieReminderReviewAction,
  SelfieReminderReviewDecision,
} from "../enum";
import { companyLocalDayBoundsFromInstant } from "./attendanceDateHelper";
import {
  applyAttendanceRejectionAction,
  removePenaltyFromSalary,
} from "./attendanceApprovalRejectionHelper";
import { findDailyAttendanceForDay } from "./dailyAttendanceApprovalActionHelper";
import { recordSelfieReminderActionHistory } from "./selfieReminderActionHistoryHelper";

export const mapSelfieActionToRejectionType = (
  action: SelfieReminderReviewAction
): AttendanceRejectionActionType => {
  switch (action) {
    case SelfieReminderReviewAction.ABSENT:
      return AttendanceRejectionActionType.FULL_DAY_ABSENT;
    case SelfieReminderReviewAction.HALF_DAY:
      return AttendanceRejectionActionType.HALF_DAY_LEAVE;
    case SelfieReminderReviewAction.PENALTY:
      return AttendanceRejectionActionType.PENALTY_DEDUCTION;
    default:
      return AttendanceRejectionActionType.FULL_DAY_ABSENT;
  }
};

const clearDayFinalStampFields = (daily: mongoose.HydratedDocument<any>) => {
  daily.hasApprovalRejection = false;
  daily.approvalRejectionActionType = null;
  daily.dayFinalActionSource = null;
  daily.dayFinalActionAt = null;
  daily.dayFinalActionType = null;
  daily.dayFinalActionPenaltyAmount = null;
  daily.dayFinalActionApprovalId = null;
  daily.dayFinalActionApprovalType = null;
  daily.dayFinalActionSelfieReminderId = null;
  daily.dayFinalActionPenaltyId = null;
};

const restoreDayHoursAfterAction = async (
  daily: mongoose.HydratedDocument<any>,
  startOfDay: Date,
  endOfDay: Date
) => {
  const activeSessions = await Attendance.countDocuments({
    userId: daily.assigneeId,
    isDeleted: 0,
    checkIn: { $gte: startOfDay, $lte: endOfDay },
  });

  if (activeSessions > 0) {
    daily.status = DailyAttendanceStatus.PRESENT;
    daily.type = DailyAttendanceType.AUTO;
  }

  if (daily.notes === "Half Day Leave" || daily.notes === "Selfie presence confirmed") {
    daily.notes = undefined;
  }

  if (typeof daily.calculateAndUpdateHours === "function") {
    await daily.calculateAndUpdateHours();
  }
};

async function recordSelfieSupersededHistory(params: {
  daily: mongoose.HydratedDocument<any>;
  startOfDay: Date;
  performedBy?: string | mongoose.Types.ObjectId | null;
}) {
  const reminderId = params.daily.dayFinalActionSelfieReminderId;
  if (!reminderId) return;

  try {
    await recordSelfieReminderActionHistory({
      companyId: params.daily.companyId,
      guardId: params.daily.assigneeId,
      siteManagementId: null,
      schedulingId: params.daily.scheduleId ?? null,
      shiftDate: params.startOfDay,
      selfieReminderId: reminderId,
      eventType: SelfieReminderHistoryEventType.SUPERSEDED,
      previousDecision: SelfieReminderReviewDecision.REJECTED,
      newDecision: SelfieReminderReviewDecision.REJECTED,
      previousReviewAction: null,
      newReviewAction: null,
      previousPenaltyAmount: params.daily.dayFinalActionPenaltyAmount ?? null,
      newPenaltyAmount: null,
      remark: "Superseded by a later attendance final action",
      performedBy: params.performedBy ?? params.daily.assigneeId,
      performedAt: new Date(),
    });
  } catch (error) {
    console.error("Failed to record selfie superseded history:", error);
  }
}

export async function revertDayFinalAction(params: {
  daily: mongoose.HydratedDocument<any>;
  startOfDay: Date;
  endOfDay: Date;
  performedBy?: string | mongoose.Types.ObjectId | null;
}): Promise<void> {
  const { daily, startOfDay, endOfDay } = params;
  const actionType = Number(daily.dayFinalActionType);
  const source = Number(daily.dayFinalActionSource);
  const penaltyAmount = Number(daily.dayFinalActionPenaltyAmount ?? 0);

  if (
    actionType === AttendanceRejectionActionType.PENALTY_DEDUCTION ||
    actionType === AttendanceRejectionActionType.HALF_DAY_LEAVE
  ) {
    if (penaltyAmount > 0) {
      try {
        await removePenaltyFromSalary(
          daily.assigneeId,
          daily.companyId,
          startOfDay,
          penaltyAmount
        );
      } catch (error) {
        console.error("Failed to remove day-final penalty from salary:", error);
      }
    }
  }

  if (
    source === DayFinalActionSource.SELFIE_REVIEW &&
    actionType === AttendanceRejectionActionType.PENALTY_DEDUCTION &&
    daily.dayFinalActionPenaltyId
  ) {
    const penalty = await Penalty.findById(daily.dayFinalActionPenaltyId);
    if (penalty && penalty.status !== PenaltyStatus.REJECTED) {
      penalty.status = PenaltyStatus.REJECTED;
      penalty.rejectReason = "Superseded by a later day final action";
      penalty.actionAt = new Date();
      await penalty.save();
    }
    await recordSelfieSupersededHistory({
      daily,
      startOfDay,
      performedBy: params.performedBy,
    });
  } else if (source === DayFinalActionSource.SELFIE_REVIEW) {
    await recordSelfieSupersededHistory({
      daily,
      startOfDay,
      performedBy: params.performedBy,
    });
  }

  if (
    actionType === AttendanceRejectionActionType.FULL_DAY_ABSENT ||
    actionType === AttendanceRejectionActionType.HALF_DAY_LEAVE ||
    actionType === AttendanceRejectionActionType.PENALTY_DEDUCTION
  ) {
    await restoreDayHoursAfterAction(daily, startOfDay, endOfDay);
  }

  clearDayFinalStampFields(daily);
  await daily.save();
}

export async function clearSelfieSourcedDayFinalAction(params: {
  guardId: string | mongoose.Types.ObjectId;
  companyId: string | mongoose.Types.ObjectId;
  startOfDay: Date;
  endOfDay: Date;
}): Promise<void> {
  const daily = await findDailyAttendanceForDay(params);
  if (!daily) return;
  if (Number(daily.dayFinalActionSource) !== DayFinalActionSource.SELFIE_REVIEW) {
    return;
  }
  await revertDayFinalAction({
    daily,
    startOfDay: params.startOfDay,
    endOfDay: params.endOfDay,
  });
}

/** True when this penalty is the active day-final stamp on a daily attendance row. */
export async function isPenaltyDayFinalAttendanceAction(
  penaltyId: string | mongoose.Types.ObjectId
): Promise<boolean> {
  const linked = await DailyAttendance.exists({
    dayFinalActionPenaltyId: penaltyId,
    isDeleted: 0,
  });
  return Boolean(linked);
}

/**
 * After a penalty salary revoke: clear day-final stamp and restore present/hours.
 * Does not touch salary or the penalty document (already revoked).
 */
export async function approveAttendanceAfterPenaltyRevoke(params: {
  penaltyId: string | mongoose.Types.ObjectId;
  performedBy?: string | mongoose.Types.ObjectId | null;
}): Promise<boolean> {
  const daily = await DailyAttendance.findOne({
    dayFinalActionPenaltyId: params.penaltyId,
    isDeleted: 0,
  });
  if (!daily) return false;
  return clearDayFinalStampAfterSalaryRevoke({
    daily,
    performedBy: params.performedBy,
  });
}

/** True when this approval is the active day-final stamp on a daily attendance row. */
export async function isApprovalDayFinalAttendanceAction(
  approvalId: string | mongoose.Types.ObjectId
): Promise<boolean> {
  const linked = await DailyAttendance.exists({
    dayFinalActionApprovalId: approvalId,
    isDeleted: 0,
  });
  return Boolean(linked);
}

/** True when this selfie reminder owns the active day-final stamp. */
export async function isSelfieDayFinalAttendanceAction(
  selfieReminderId: string | mongoose.Types.ObjectId
): Promise<boolean> {
  const linked = await DailyAttendance.exists({
    dayFinalActionSelfieReminderId: selfieReminderId,
    isDeleted: 0,
  });
  return Boolean(linked);
}

/** Clear day-final stamp after a selfie day-final revoke (salary already handled). */
export async function approveAttendanceAfterSelfieRevoke(params: {
  selfieReminderId: string | mongoose.Types.ObjectId;
  performedBy?: string | mongoose.Types.ObjectId | null;
}): Promise<boolean> {
  const daily = await DailyAttendance.findOne({
    dayFinalActionSelfieReminderId: params.selfieReminderId,
    isDeleted: 0,
  });
  if (!daily) return false;
  return clearDayFinalStampAfterSalaryRevoke({
    daily,
    performedBy: params.performedBy,
  });
}

const REVOCABLE_APPROVAL_DAY_FINAL_TYPES = [
  AttendanceRejectionActionType.PENALTY_DEDUCTION,
  AttendanceRejectionActionType.HALF_DAY_LEAVE,
  AttendanceRejectionActionType.FULL_DAY_ABSENT,
];

/** True when daily carries a revocable approval day-final stamp (penalty / half-day / absent). */
const isRevocableApprovalDayFinalStamp = (daily: {
  dayFinalActionType?: number | null;
  hasApprovalRejection?: boolean;
  approvalRejectionActionType?: number | null;
}): boolean => {
  const dayFinalType = Number(daily.dayFinalActionType);
  if (REVOCABLE_APPROVAL_DAY_FINAL_TYPES.includes(dayFinalType)) {
    return true;
  }
  return (
    daily.hasApprovalRejection === true &&
    REVOCABLE_APPROVAL_DAY_FINAL_TYPES.includes(Number(daily.approvalRejectionActionType))
  );
};

/**
 * After an approval/manual salary revoke: clear day-final stamp and restore present/hours.
 * Does not touch salary (already removed by revoke).
 * Falls back to the approval's calendar day when dayFinalActionApprovalId was never stamped.
 */
export async function approveAttendanceAfterApprovalPenaltyRevoke(params: {
  approvalId: string | mongoose.Types.ObjectId;
  performedBy?: string | mongoose.Types.ObjectId | null;
}): Promise<boolean> {
  let daily = await DailyAttendance.findOne({
    dayFinalActionApprovalId: params.approvalId,
    isDeleted: 0,
  });

  if (!daily) {
    const approval = await AttendanceApproval.findById(params.approvalId)
      .select("guardId companyId actualTime scheduledTime")
      .lean();
    if (!approval) return false;

    const { startOfDay, endOfDay } = await companyLocalDayBoundsFromInstant(
      approval.companyId,
      approval.actualTime || approval.scheduledTime || new Date()
    );
    const candidate = await findDailyAttendanceForDay({
      guardId: approval.guardId,
      companyId: approval.companyId,
      startOfDay,
      endOfDay,
    });
    if (!candidate || !isRevocableApprovalDayFinalStamp(candidate)) return false;

    const linkedApprovalId = candidate.dayFinalActionApprovalId
      ? String(candidate.dayFinalActionApprovalId)
      : "";
    // Clear only when this approval owns the stamp, or legacy stamp has no approval link.
    if (linkedApprovalId && linkedApprovalId !== String(params.approvalId)) {
      return false;
    }
    daily = candidate;
  }

  return clearDayFinalStampAfterSalaryRevoke({
    daily,
    performedBy: params.performedBy,
  });
}

/**
 * Clears day-final penalty badges that still point at approvals whose penalty was revoked
 * (e.g. older revoke with keep_previous left the stamp). Safe to call before list/detail.
 */
export async function clearStaleRevokedApprovalPenaltyStamps(params: {
  companyId: string | mongoose.Types.ObjectId;
  guardId?: string | mongoose.Types.ObjectId | null;
  startOfDay?: Date | null;
  endOfDay?: Date | null;
}): Promise<number> {
  const match: Record<string, unknown> = {
    companyId: params.companyId,
    isDeleted: 0,
    $or: [
      { dayFinalActionType: { $in: REVOCABLE_APPROVAL_DAY_FINAL_TYPES } },
      {
        hasApprovalRejection: true,
        approvalRejectionActionType: { $in: REVOCABLE_APPROVAL_DAY_FINAL_TYPES },
      },
    ],
  };
  if (params.guardId) {
    match.assigneeId = params.guardId;
  }
  if (params.startOfDay && params.endOfDay) {
    match.date = { $gte: params.startOfDay, $lte: params.endOfDay };
  }

  // Load full docs — pre-save needs attendanceIds/scheduleId when we clear + save.
  const dailies = await DailyAttendance.find(match);
  if (!dailies.length) {
    await repairKeepPreviousApprovalRestores(params);
    return 0;
  }

  const linkedApprovalIds = dailies
    .map((row) => row.dayFinalActionApprovalId)
    .filter(Boolean);
  const revokedById = new Set<string>();
  if (linkedApprovalIds.length) {
    const revokedLinked = await AttendanceApproval.find({
      _id: { $in: linkedApprovalIds },
      penaltyRevoked: true,
    })
      .select("_id")
      .lean();
    for (const row of revokedLinked) {
      revokedById.add(String(row._id));
    }
  }

  let cleared = 0;
  for (const daily of dailies) {
    const linkedId = daily.dayFinalActionApprovalId
      ? String(daily.dayFinalActionApprovalId)
      : "";

    if (linkedId && revokedById.has(linkedId)) {
      const didClear = await clearDayFinalStampAfterSalaryRevoke({ daily });
      if (didClear) cleared += 1;
      continue;
    }

    // Legacy stamp without approval id: clear when a revoked day-final approval exists that day.
    if (!linkedId) {
      const { startOfDay, endOfDay } = await companyLocalDayBoundsFromInstant(
        daily.companyId,
        daily.date
      );
      const stampType = Number(
        daily.dayFinalActionType ?? daily.approvalRejectionActionType
      );
      const revokedForDay = await AttendanceApproval.exists({
        companyId: daily.companyId,
        guardId: daily.assigneeId,
        isDeleted: 0,
        penaltyRevoked: true,
        rejectionActionType: REVOCABLE_APPROVAL_DAY_FINAL_TYPES.includes(stampType)
          ? stampType
          : { $in: REVOCABLE_APPROVAL_DAY_FINAL_TYPES },
        $or: [
          { actualTime: { $gte: startOfDay, $lte: endOfDay } },
          { scheduledTime: { $gte: startOfDay, $lte: endOfDay } },
        ],
      });
      if (revokedForDay) {
        const didClear = await clearDayFinalStampAfterSalaryRevoke({ daily });
        if (didClear) cleared += 1;
      }
    }
  }

  // Finish keep_previous restores that cleared the stamp but did not re-apply prior action.
  await repairKeepPreviousApprovalRestores(params);

  return cleared;
}

async function clearDayFinalStampAfterSalaryRevoke(params: {
  daily: mongoose.HydratedDocument<any>;
  performedBy?: string | mongoose.Types.ObjectId | null;
}): Promise<boolean> {
  const { daily } = params;
  const { startOfDay, endOfDay } = await companyLocalDayBoundsFromInstant(
    daily.companyId,
    daily.date
  );

  const actionType = Number(
    daily.dayFinalActionType ?? daily.approvalRejectionActionType
  );
  const source = Number(daily.dayFinalActionSource);

  if (source === DayFinalActionSource.SELFIE_REVIEW) {
    await recordSelfieSupersededHistory({
      daily,
      startOfDay,
      performedBy: params.performedBy,
    });
  }

  if (
    actionType === AttendanceRejectionActionType.FULL_DAY_ABSENT ||
    actionType === AttendanceRejectionActionType.HALF_DAY_LEAVE ||
    actionType === AttendanceRejectionActionType.PENALTY_DEDUCTION
  ) {
    await restoreDayHoursAfterAction(daily, startOfDay, endOfDay);
  }

  clearDayFinalStampFields(daily);
  if (!Array.isArray(daily.attendanceIds)) {
    daily.attendanceIds = [];
  }
  await daily.save();
  return true;
}

type StampRefs = {
  approvalId?: string | mongoose.Types.ObjectId | null;
  approvalType?: AttendanceApprovalType | number | null;
  selfieReminderId?: string | mongoose.Types.ObjectId | null;
  penaltyId?: string | mongoose.Types.ObjectId | null;
};

export async function replaceAndStampDayFinalAction<T>(params: {
  guardId: string | mongoose.Types.ObjectId;
  companyId: string | mongoose.Types.ObjectId;
  startOfDay: Date;
  endOfDay: Date;
  source: DayFinalActionSource;
  actionType: AttendanceRejectionActionType;
  at: Date;
  penaltyAmount?: number | null;
  refs?: StampRefs;
  performedBy?: string | mongoose.Types.ObjectId | null;
  applyFn: () => Promise<T>;
}): Promise<{ skipped: boolean; result?: T; dailyAttendance: any }> {
  let daily = await findDailyAttendanceForDay({
    guardId: params.guardId,
    companyId: params.companyId,
    startOfDay: params.startOfDay,
    endOfDay: params.endOfDay,
  });

  const hasExisting =
    daily &&
    (daily.dayFinalActionType != null ||
      daily.hasApprovalRejection === true ||
      daily.dayFinalActionSource != null);

  if (hasExisting && daily) {
    const existingAt = daily.dayFinalActionAt
      ? new Date(daily.dayFinalActionAt).getTime()
      : 0;
    const nextAt = new Date(params.at).getTime();
    if (existingAt > nextAt) {
      return { skipped: true, dailyAttendance: daily };
    }

    // Ensure legacy approval-only stamps are treated as day-final for revert.
    if (daily.dayFinalActionType == null && daily.approvalRejectionActionType != null) {
      daily.dayFinalActionType = daily.approvalRejectionActionType;
      daily.dayFinalActionSource =
        daily.dayFinalActionSource ?? DayFinalActionSource.APPROVAL_REJECTION;
      daily.dayFinalActionAt = daily.dayFinalActionAt ?? params.at;
    }

    // Legacy penalty amount: pull from linked approval when stamp amount missing.
    if (
      daily.dayFinalActionPenaltyAmount == null &&
      Number(daily.dayFinalActionType) ===
        AttendanceRejectionActionType.PENALTY_DEDUCTION &&
      daily.dayFinalActionApprovalId
    ) {
      try {
        const priorApproval = await AttendanceApproval.findById(
          daily.dayFinalActionApprovalId
        )
          .select("penaltyAmount")
          .lean();
        if (priorApproval?.penaltyAmount != null) {
          daily.dayFinalActionPenaltyAmount = Number(priorApproval.penaltyAmount);
        }
      } catch {
        /* ignore */
      }
    }

    await revertDayFinalAction({
      daily,
      startOfDay: params.startOfDay,
      endOfDay: params.endOfDay,
      performedBy: params.performedBy,
    });
  }

  const result = await params.applyFn();

  daily = await findDailyAttendanceForDay({
    guardId: params.guardId,
    companyId: params.companyId,
    startOfDay: params.startOfDay,
    endOfDay: params.endOfDay,
  });

  if (!daily) {
    return { skipped: false, result, dailyAttendance: null };
  }

  daily.hasApprovalRejection = true;
  daily.approvalRejectionActionType = params.actionType;
  daily.dayFinalActionSource = params.source;
  daily.dayFinalActionAt = params.at;
  daily.dayFinalActionType = params.actionType;
  daily.dayFinalActionPenaltyAmount =
    params.penaltyAmount != null && Number(params.penaltyAmount) > 0
      ? Number(params.penaltyAmount)
      : null;
  daily.dayFinalActionApprovalId = params.refs?.approvalId
    ? new mongoose.Types.ObjectId(String(params.refs.approvalId))
    : null;
  daily.dayFinalActionApprovalType =
    params.source === DayFinalActionSource.APPROVAL_REJECTION &&
    params.refs?.approvalType != null
      ? Number(params.refs.approvalType)
      : null;
  daily.dayFinalActionSelfieReminderId = params.refs?.selfieReminderId
    ? new mongoose.Types.ObjectId(String(params.refs.selfieReminderId))
    : null;
  daily.dayFinalActionPenaltyId = params.refs?.penaltyId
    ? new mongoose.Types.ObjectId(String(params.refs.penaltyId))
    : null;
  await daily.save();

  return { skipped: false, result, dailyAttendance: daily };
}

/** Most recent non-revoked company rejection that can own the day-final stamp again. */
export async function findPreviousRevocableRejectedApproval(params: {
  guardId: string | mongoose.Types.ObjectId;
  companyId: string | mongoose.Types.ObjectId;
  startOfDay: Date;
  endOfDay: Date;
  excludeApprovalId?: string | mongoose.Types.ObjectId | null;
}) {
  const match: Record<string, unknown> = {
    guardId: params.guardId,
    companyId: params.companyId,
    isDeleted: 0,
    companyStatus: AttendanceApprovalStatus.REJECTED,
    penaltyRevoked: { $ne: true },
    rejectionActionType: { $in: REVOCABLE_APPROVAL_DAY_FINAL_TYPES },
    $or: [
      { actualTime: { $gte: params.startOfDay, $lte: params.endOfDay } },
      { scheduledTime: { $gte: params.startOfDay, $lte: params.endOfDay } },
    ],
  };
  if (params.excludeApprovalId) {
    match._id = { $ne: params.excludeApprovalId };
  }
  return AttendanceApproval.findOne(match).sort({ rejectedAt: -1, updatedAt: -1, createdAt: -1 });
}

/**
 * Re-apply a prior company rejection as the active day-final action
 * (e.g. half day after a later absent was revoked with keep_previous).
 */
export async function restorePreviousApprovalDayFinalAction(params: {
  previous: mongoose.HydratedDocument<any> | Record<string, any>;
  performedBy?: string | mongoose.Types.ObjectId | null;
}): Promise<boolean> {
  const previous = params.previous;
  const actionType = Number(previous.rejectionActionType) as AttendanceRejectionActionType;
  if (!REVOCABLE_APPROVAL_DAY_FINAL_TYPES.includes(actionType)) {
    return false;
  }

  const refInstant = previous.actualTime || previous.scheduledTime || new Date();
  const { startOfDay, endOfDay } = await companyLocalDayBoundsFromInstant(
    previous.companyId,
    refInstant
  );

  const penaltyAmountForStamp =
    actionType === AttendanceRejectionActionType.PENALTY_DEDUCTION
      ? Number(previous.penaltyAmount ?? 0)
      : null;

  const dayFinalResult = await replaceAndStampDayFinalAction({
    guardId: previous.guardId,
    companyId: previous.companyId,
    startOfDay,
    endOfDay,
    source: DayFinalActionSource.APPROVAL_REJECTION,
    actionType,
    // Use now so restore is never skipped against a leftover newer stamp timestamp.
    at: new Date(),
    penaltyAmount: penaltyAmountForStamp,
    refs: {
      approvalId: previous._id,
      approvalType: previous.type,
    },
    performedBy: params.performedBy,
    applyFn: async () => {
      return applyAttendanceRejectionAction({
        guardId: previous.guardId,
        companyId: previous.companyId,
        startOfDay,
        endOfDay,
        schedulingId: previous.schedulingId,
        attendanceId: previous.attendanceId,
        refDate: refInstant,
        input: {
          actionType,
          penaltyAmount:
            previous.penaltyAmount != null ? Number(previous.penaltyAmount) : undefined,
          penaltyOptionId: previous.penaltyOptionId ?? null,
        },
      });
    },
  });

  if (dayFinalResult.skipped) {
    return false;
  }

  if (
    actionType === AttendanceRejectionActionType.HALF_DAY_LEAVE &&
    dayFinalResult.dailyAttendance &&
    dayFinalResult.result?.penaltyAmount != null &&
    Number(dayFinalResult.result.penaltyAmount) > 0
  ) {
    dayFinalResult.dailyAttendance.dayFinalActionPenaltyAmount = Number(
      dayFinalResult.result.penaltyAmount
    );
    await dayFinalResult.dailyAttendance.save();
  }

  return true;
}

/**
 * If a day-final approval was revoked with keep_previous but the prior action was not
 * restored (interrupted revoke / older bug), re-apply it onto User Attendance.
 */
async function repairKeepPreviousApprovalRestores(params: {
  companyId: string | mongoose.Types.ObjectId;
  guardId?: string | mongoose.Types.ObjectId | null;
  startOfDay?: Date | null;
  endOfDay?: Date | null;
}): Promise<void> {
  const match: Record<string, unknown> = {
    companyId: params.companyId,
    isDeleted: 0,
    penaltyRevoked: true,
    // keep_previous restores prior action; null covers older revokes before the flag existed
    revokeAttendanceAction: { $in: ["keep_previous", null] },
    rejectionActionType: { $in: REVOCABLE_APPROVAL_DAY_FINAL_TYPES },
  };
  if (params.guardId) {
    match.guardId = params.guardId;
  }
  if (params.startOfDay && params.endOfDay) {
    match.$or = [
      { actualTime: { $gte: params.startOfDay, $lte: params.endOfDay } },
      { scheduledTime: { $gte: params.startOfDay, $lte: params.endOfDay } },
    ];
  }

  const revokedRows = await AttendanceApproval.find(match)
    .sort({ penaltyRevokedAt: -1, rejectedAt: -1, createdAt: -1 })
    .limit(50);
  if (!revokedRows.length) return;

  for (const revoked of revokedRows) {
    const { startOfDay, endOfDay } = await companyLocalDayBoundsFromInstant(
      revoked.companyId,
      revoked.actualTime || revoked.scheduledTime || revoked.penaltyRevokedAt || new Date()
    );

    const stamped = await DailyAttendance.findOne({
      assigneeId: revoked.guardId,
      companyId: revoked.companyId,
      date: { $gte: startOfDay, $lte: endOfDay },
      isDeleted: 0,
      $or: [
        { dayFinalActionApprovalId: { $ne: null } },
        { dayFinalActionSelfieReminderId: { $ne: null } },
        { hasManualEntryAction: true },
      ],
    })
      .select("dayFinalActionApprovalId dayFinalActionSelfieReminderId hasManualEntryAction")
      .lean();
    if (
      stamped?.dayFinalActionApprovalId ||
      stamped?.dayFinalActionSelfieReminderId ||
      stamped?.hasManualEntryAction
    ) {
      continue;
    }

    try {
      const { restorePreviousDayFinalAfterRevoke } = await import("./dayFinalRestoreHelper");
      const restored = await restorePreviousDayFinalAfterRevoke({
        guardId: revoked.guardId,
        companyId: revoked.companyId,
        startOfDay,
        endOfDay,
        exclude: { approvalId: revoked._id },
        actorId: revoked.penaltyRevokedBy || revoked.rejectedBy || revoked.guardId,
      });
      if (restored && revoked.revokeAttendanceAction == null) {
        revoked.revokeAttendanceAction = "keep_previous";
        await revoked.save();
      }
    } catch (error) {
      console.error("Failed to repair keep_previous approval restore:", error);
    }
  }
}
