import mongoose from "mongoose";
import { Attendance } from "../../models/attendanceModel";
import { AttendanceApproval } from "../../models/attendanceApprovalModel";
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
    userId: daily.guardId,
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
      guardId: params.daily.guardId,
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
      performedBy: params.performedBy ?? params.daily.guardId,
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
          daily.guardId,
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
