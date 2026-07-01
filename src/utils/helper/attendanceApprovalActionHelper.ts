import moment from "moment-timezone";
import mongoose from "mongoose";
import { Attendance } from "../../models/attendanceModel";
import { AttendanceApproval } from "../../models/attendanceApprovalModel";
import {
  AttendanceApprovalStatus,
  AttendanceApprovalType,
  AttendanceRejectionActionType,
  AttendanceShiftHistoryEventType,
} from "../enum";
import { isCheckInApprovalType } from "./attendanceApprovalTypeHelper";
import { syncApprovalDocumentStatuses, hydrateApprovalActorStatuses } from "./attendanceApprovalStatusHelper";
import {
  applyAttendanceRejectionAction,
  applyPenaltyDeductionToSalary,
  removePenaltyFromSalary,
  RejectionActionInput,
} from "./attendanceApprovalRejectionHelper";
import {
  recordShiftActionHistory,
  findShiftApprovalsForDay,
} from "./attendanceShiftActionHistoryHelper";
import type { ShiftWindow } from "./attendanceGraceHelper";
import {
  findDailyAttendanceForDay,
  recordDailyAttendanceRejectionAction,
} from "./dailyAttendanceApprovalActionHelper";

async function applyRejectionToAttendanceRecord(
  attendance: mongoose.Document & {
    checkInApprovalStatus?: number;
    checkOutApprovalStatus?: number;
  },
  approvalType: AttendanceApprovalType
) {
  if (isCheckInApprovalType(approvalType)) {
    attendance.checkInApprovalStatus = AttendanceApprovalStatus.REJECTED;
  } else {
    attendance.checkOutApprovalStatus = AttendanceApprovalStatus.REJECTED;
  }
  await attendance.save();
}

async function revertPreviousPenaltyIfAny(
  approval: mongoose.HydratedDocument<any>,
  refDate: Date
) {
  const oldPenalty = Number(approval.penaltyAmount ?? 0);
  if (oldPenalty > 0) {
    await removePenaltyFromSalary(
      approval.guardId,
      approval.companyId,
      refDate,
      oldPenalty
    );
  }
}

async function resolveTargetApprovals(
  triggerApproval: mongoose.HydratedDocument<any>
) {
  // Only the request being acted on is updated. Daily attendance / salary side effects
  // are shift-day scoped but each AttendanceApproval row stays independent so company
  // can act on remaining requests separately after site rejections.
  return [triggerApproval];
}

async function resolveHistoryPreviousRejectionContext(params: {
  approval: mongoose.HydratedDocument<any>;
  startOfDay: Date;
  endOfDay: Date;
  dayApprovals: mongoose.HydratedDocument<any>[];
  dailyBeforeAction: Awaited<ReturnType<typeof findDailyAttendanceForDay>>;
}) {
  const { approval, dayApprovals, dailyBeforeAction } = params;
  const actorMeta = hydrateApprovalActorStatuses(approval);
  let previousCompanyStatus = actorMeta.companyStatus;
  let previousRejectionActionType = approval.rejectionActionType ?? null;
  let previousPenaltyAmount = approval.penaltyAmount ?? null;

  if (
    previousRejectionActionType == null &&
    dailyBeforeAction?.hasApprovalRejection &&
    dailyBeforeAction.approvalRejectionActionType != null
  ) {
    previousRejectionActionType = dailyBeforeAction.approvalRejectionActionType;
    previousCompanyStatus = AttendanceApprovalStatus.REJECTED;

    if (
      Number(previousRejectionActionType) === AttendanceRejectionActionType.PENALTY_DEDUCTION
    ) {
      const currentIndex = dayApprovals.findIndex(
        (item) => String(item._id) === String(approval._id)
      );
      for (let index = currentIndex - 1; index >= 0; index -= 1) {
        const prior = dayApprovals[index];
        const priorMeta = hydrateApprovalActorStatuses(prior);
        if (
          priorMeta.companyStatus === AttendanceApprovalStatus.REJECTED &&
          Number(prior.rejectionActionType) === AttendanceRejectionActionType.PENALTY_DEDUCTION
        ) {
          previousPenaltyAmount = prior.penaltyAmount ?? null;
          break;
        }
      }
    }
  }

  return {
    previousCompanyStatus,
    previousRejectionActionType,
    previousPenaltyAmount,
  };
}

export async function applyApprovalRequestAction(params: {
  triggerApproval: mongoose.HydratedDocument<any>;
  approverId: mongoose.Types.ObjectId;
  rejectionReason: string;
  input: RejectionActionInput;
  startOfDay: Date;
  endOfDay: Date;
  refDate: Date;
  shiftWindow?: ShiftWindow | null;
}) {
  const { triggerApproval, approverId, rejectionReason, input, startOfDay, endOfDay, refDate, shiftWindow } =
    params;

  const rejectedAt = moment.utc().toDate();
  const targets = await resolveTargetApprovals(triggerApproval);
  const dayApprovals = await findShiftApprovalsForDay(
    triggerApproval.guardId,
    triggerApproval.schedulingId,
    triggerApproval.companyId,
    startOfDay,
    endOfDay,
    shiftWindow
  );
  const dailyBeforeAction = await findDailyAttendanceForDay({
    guardId: triggerApproval.guardId,
    companyId: triggerApproval.companyId,
    startOfDay,
    endOfDay,
  });

  let dailyAttendance = null;
  let salary = null;
  let resolvedPenaltyAmount = 0;

  if (
    input.actionType === AttendanceRejectionActionType.FULL_DAY_ABSENT ||
    input.actionType === AttendanceRejectionActionType.HALF_DAY_LEAVE
  ) {
    for (const approval of targets) {
      await revertPreviousPenaltyIfAny(approval, refDate);
    }

    const rejectionResult = await applyAttendanceRejectionAction({
      guardId: triggerApproval.guardId,
      companyId: triggerApproval.companyId,
      startOfDay,
      endOfDay,
      schedulingId: triggerApproval.schedulingId,
      attendanceId: triggerApproval.attendanceId,
      refDate,
      input,
    });

    dailyAttendance = rejectionResult.dailyAttendance;
    salary = rejectionResult.salary;
    resolvedPenaltyAmount = rejectionResult.penaltyAmount ?? 0;
  } else if (input.actionType === AttendanceRejectionActionType.PENALTY_DEDUCTION) {
    for (const approval of targets) {
      await revertPreviousPenaltyIfAny(approval, refDate);
    }

    resolvedPenaltyAmount = Number(input.penaltyAmount ?? 0);
    if (resolvedPenaltyAmount > 0) {
      salary = await applyPenaltyDeductionToSalary(
        triggerApproval.guardId,
        triggerApproval.companyId,
        refDate,
        resolvedPenaltyAmount
      );
    }

    await recordDailyAttendanceRejectionAction({
      guardId: triggerApproval.guardId,
      companyId: triggerApproval.companyId,
      startOfDay,
      endOfDay,
      schedulingId: triggerApproval.schedulingId,
      attendanceId: triggerApproval.attendanceId,
      rejectionActionType: input.actionType,
    });
  }

  const updatedApprovals: mongoose.HydratedDocument<any>[] = [];

  for (const approval of targets) {
    const historyPrevious = await resolveHistoryPreviousRejectionContext({
      approval,
      startOfDay,
      endOfDay,
      dayApprovals,
      dailyBeforeAction,
    });
    const previousCompanyStatus = historyPrevious.previousCompanyStatus;
    const previousRejectionActionType = historyPrevious.previousRejectionActionType;
    const previousPenaltyAmount = historyPrevious.previousPenaltyAmount;
    const isTrigger = String(approval._id) === String(triggerApproval._id);

    approval.shiftRejectionId = null;
    approval.rejectedBy = approverId;
    approval.rejectionReason = rejectionReason.trim();
    approval.rejectedAt = rejectedAt;

    approval.rejectionActionType = input.actionType;
    approval.penaltyAmount =
      input.actionType === AttendanceRejectionActionType.PENALTY_DEDUCTION && isTrigger
        ? resolvedPenaltyAmount > 0
          ? resolvedPenaltyAmount
          : null
        : null;

    syncApprovalDocumentStatuses(approval);
    await approval.save();

    const attendance = await Attendance.findOne({ _id: approval.attendanceId, isDeleted: 0 });
    if (attendance) {
      if (input.actionType === AttendanceRejectionActionType.PENALTY_DEDUCTION) {
        if (isCheckInApprovalType(approval.type)) {
          attendance.checkInApprovalStatus = AttendanceApprovalStatus.REJECTED;
        } else {
          attendance.checkOutApprovalStatus = AttendanceApprovalStatus.REJECTED;
        }
        await attendance.save();
      } else {
        await applyRejectionToAttendanceRecord(attendance, approval.type);
      }
    }

    const eventType =
      previousCompanyStatus === AttendanceApprovalStatus.APPROVED ||
      previousCompanyStatus === AttendanceApprovalStatus.REJECTED ||
      Boolean(dailyBeforeAction?.hasApprovalRejection)
        ? AttendanceShiftHistoryEventType.SHIFT_ACTION_UPDATED
        : AttendanceShiftHistoryEventType.SHIFT_REJECTED;

    await recordShiftActionHistory({
      companyId: approval.companyId,
      guardId: approval.guardId,
      siteId: approval.siteId,
      schedulingId: approval.schedulingId,
      shiftDate: startOfDay,
      approvalRequestId: approval._id,
      eventType,
      previousStatus: previousCompanyStatus,
      newStatus: AttendanceApprovalStatus.REJECTED,
      previousRejectionActionType,
      newRejectionActionType: approval.rejectionActionType,
      previousPenaltyAmount,
      newPenaltyAmount: approval.penaltyAmount ?? null,
      remark: rejectionReason.trim(),
      performedBy: approverId,
      performedAt: rejectedAt,
    });

    updatedApprovals.push(approval);
  }

  return {
    updatedApprovals,
    dailyAttendance,
    salary,
    penaltyAmount: resolvedPenaltyAmount,
  };
}
