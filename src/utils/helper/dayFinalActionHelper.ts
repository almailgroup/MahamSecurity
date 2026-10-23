import mongoose from "mongoose";
import { Attendance } from "../../models/attendanceModel";
import { AttendanceApproval } from "../../models/attendanceApprovalModel";
import { DailyAttendance } from "../../models/dailyAttendanceModel";
import { Penalty } from "../../models/penaltyModel";
import {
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
import { removePenaltyFromSalary } from "./attendanceApprovalRejectionHelper";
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

const isPenaltyDayFinalStamp = (daily: {
  dayFinalActionType?: number | null;
  hasApprovalRejection?: boolean;
  approvalRejectionActionType?: number | null;
}): boolean => {
  if (Number(daily.dayFinalActionType) === AttendanceRejectionActionType.PENALTY_DEDUCTION) {
    return true;
  }
  return (
    daily.hasApprovalRejection === true &&
    Number(daily.approvalRejectionActionType) ===
      AttendanceRejectionActionType.PENALTY_DEDUCTION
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
    if (!candidate || !isPenaltyDayFinalStamp(candidate)) return false;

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
      { dayFinalActionType: AttendanceRejectionActionType.PENALTY_DEDUCTION },
      {
        hasApprovalRejection: true,
        approvalRejectionActionType: AttendanceRejectionActionType.PENALTY_DEDUCTION,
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
  if (!dailies.length) return 0;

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

    // Legacy stamp without approval id: clear when a revoked penalty approval exists that day.
    if (!linkedId) {
      const { startOfDay, endOfDay } = await companyLocalDayBoundsFromInstant(
        daily.companyId,
        daily.date
      );
      const revokedForDay = await AttendanceApproval.exists({
        companyId: daily.companyId,
        guardId: daily.assigneeId,
        isDeleted: 0,
        penaltyRevoked: true,
        rejectionActionType: AttendanceRejectionActionType.PENALTY_DEDUCTION,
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
