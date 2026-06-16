import moment from "moment-timezone";
import mongoose from "mongoose";
import { Attendance } from "../../models/attendanceModel";
import { AttendanceApproval } from "../../models/attendanceApprovalModel";
import {
  AttendanceApprovalStatus,
  AttendanceApprovalType,
  AttendanceRejectionActionType,
  AttendanceShiftHistoryEventType,
  UserType,
} from "../enum";
import { isCheckInApprovalType } from "./attendanceApprovalTypeHelper";
import { syncApprovalDocumentStatuses } from "./attendanceApprovalStatusHelper";
import {
  applyAttendanceRejectionAction,
  applyPenaltyDeductionToSalary,
  removePenaltyFromSalary,
  RejectionActionInput,
} from "./attendanceApprovalRejectionHelper";
import {
  findShiftApprovalsForDay,
  recordShiftActionHistory,
} from "./attendanceShiftActionHistoryHelper";
import { recordDailyAttendanceRejectionAction } from "./dailyAttendanceApprovalActionHelper";

function cascadesToNonPending(actionType: AttendanceRejectionActionType): boolean {
  return (
    actionType === AttendanceRejectionActionType.HALF_DAY_LEAVE ||
    actionType === AttendanceRejectionActionType.FULL_DAY_ABSENT ||
    actionType === AttendanceRejectionActionType.PENALTY_DEDUCTION
  );
}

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
  triggerApproval: mongoose.HydratedDocument<any>,
  startOfDay: Date,
  endOfDay: Date,
  actionType: AttendanceRejectionActionType
) {
  if (!cascadesToNonPending(actionType)) {
    return [triggerApproval];
  }

  const allApprovals = await findShiftApprovalsForDay(
    triggerApproval.guardId,
    triggerApproval.schedulingId,
    triggerApproval.companyId,
    startOfDay,
    endOfDay
  );

  const targetMap = new Map<string, mongoose.HydratedDocument<any>>();
  for (const approval of allApprovals) {
    if (approval.status !== AttendanceApprovalStatus.PENDING) {
      targetMap.set(String(approval._id), approval);
    }
  }
  targetMap.set(String(triggerApproval._id), triggerApproval);
  return Array.from(targetMap.values());
}

export async function applyApprovalRequestAction(params: {
  triggerApproval: mongoose.HydratedDocument<any>;
  approverId: mongoose.Types.ObjectId;
  rejectionReason: string;
  input: RejectionActionInput;
  startOfDay: Date;
  endOfDay: Date;
  refDate: Date;
  actorUserType?: UserType;
}) {
  const { triggerApproval, approverId, rejectionReason, input, startOfDay, endOfDay, refDate, actorUserType } =
    params;
  const isCascade = cascadesToNonPending(input.actionType);
  const rejectingAsSite = actorUserType === UserType.SITES;

  const rejectedAt = moment.utc().toDate();
  const targets = await resolveTargetApprovals(
    triggerApproval,
    startOfDay,
    endOfDay,
    input.actionType
  );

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
    const previousStatus = approval.status;
    const previousRejectionActionType = approval.rejectionActionType ?? null;
    const previousPenaltyAmount = approval.penaltyAmount ?? null;
    const isTrigger = String(approval._id) === String(triggerApproval._id);

    // Cascade to other shift requests: only the rejecting actor's status changes;
    // preserve the other party's approval (e.g. Site Approved + Company Rejected).
    if (!isTrigger && actorUserType != null) {
      if (rejectingAsSite) {
        approval.siteStatus = AttendanceApprovalStatus.REJECTED;
        approval.siteApprovedBy = null;
        approval.siteApprovedAt = null;
      } else {
        approval.companyStatus = AttendanceApprovalStatus.REJECTED;
        approval.companyApprovedBy = null;
        approval.companyApprovedAt = null;
      }
    }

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
      previousStatus === AttendanceApprovalStatus.APPROVED ||
      previousStatus === AttendanceApprovalStatus.REJECTED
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
      previousStatus,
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
