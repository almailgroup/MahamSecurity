import mongoose from "mongoose";
import { ManualEntryRequest } from "../../models/manualEntryRequestModel";
import { Penalty } from "../../models/penaltyModel";
import { SelfieReminderRequest } from "../../models/selfieReminderRequestModel";
import {
  DayFinalActionSource,
  ManualEntryActionType,
  ManualEntryRequestStatus,
  PenaltyStatus,
  SelfieReminderReviewAction,
  SelfieReminderReviewDecision,
  UserType,
} from "../enum";
import {
  applyHalfDayLeaveRejection,
  applyPenaltyDeductionToSalary,
} from "./attendanceApprovalRejectionHelper";
import { markDailyAttendanceAbsentForDate } from "./dailyAttendanceHelper";
import {
  findPreviousRevocableRejectedApproval,
  mapSelfieActionToRejectionType,
  replaceAndStampDayFinalAction,
  restorePreviousApprovalDayFinalAction,
} from "./dayFinalActionHelper";
import {
  findPreviousSupersededManualEntry,
  restorePreviousSupersededManualEntry,
} from "./manualEntryActionHelper";

const REVOCABLE_MANUAL_TYPES = [
  ManualEntryActionType.PENALTY_DEDUCTION,
  ManualEntryActionType.HALF_DAY,
  ManualEntryActionType.ABSENT,
];

const REVOCABLE_SELFIE_ACTIONS = [
  SelfieReminderReviewAction.ABSENT,
  SelfieReminderReviewAction.HALF_DAY,
  SelfieReminderReviewAction.PENALTY,
];

export type DayFinalCandidateSource = "approval" | "manual" | "selfie";

export type DayFinalCandidate = {
  source: DayFinalCandidateSource;
  at: Date;
  approval?: any;
  manual?: any;
  selfie?: any;
};

export type DayFinalExcludeRefs = {
  approvalId?: string | mongoose.Types.ObjectId | null;
  manualEntryId?: string | mongoose.Types.ObjectId | null;
  selfieReminderId?: string | mongoose.Types.ObjectId | null;
  penaltyId?: string | mongoose.Types.ObjectId | null;
};

/**
 * Find the most recent prior day-final candidate for a guard+day across
 * Attendance Approval, Manual Entry, and Selfie (excluding the revoked owner).
 */
export async function findPreviousDayFinalCandidate(params: {
  guardId: string | mongoose.Types.ObjectId;
  companyId: string | mongoose.Types.ObjectId;
  startOfDay: Date;
  endOfDay: Date;
  exclude?: DayFinalExcludeRefs;
}): Promise<DayFinalCandidate | null> {
  const excludeApprovalId = params.exclude?.approvalId
    ? String(params.exclude.approvalId)
    : null;
  const excludeManualId = params.exclude?.manualEntryId
    ? String(params.exclude.manualEntryId)
    : null;
  const excludeSelfieId = params.exclude?.selfieReminderId
    ? String(params.exclude.selfieReminderId)
    : null;

  const candidates: DayFinalCandidate[] = [];

  const approval = await findPreviousRevocableRejectedApproval({
    guardId: params.guardId,
    companyId: params.companyId,
    startOfDay: params.startOfDay,
    endOfDay: params.endOfDay,
    excludeApprovalId,
  });
  if (approval) {
    candidates.push({
      source: "approval",
      at: new Date(approval.rejectedAt || approval.updatedAt || approval.createdAt),
      approval,
    });
  }

  const supersededManual = await findPreviousSupersededManualEntry({
    guardId: params.guardId,
    companyId: params.companyId,
    startOfDay: params.startOfDay,
    endOfDay: params.endOfDay,
    excludeRequestId: excludeManualId,
  });
  if (supersededManual) {
    candidates.push({
      source: "manual",
      at: new Date(
        supersededManual.appliedAt || supersededManual.updatedAt || supersededManual.createdAt
      ),
      manual: supersededManual,
    });
  }

  // APPLIED manuals that are no longer the active stamp (overwritten by approval/selfie).
  const appliedManuals = await ManualEntryRequest.find({
    guardId: params.guardId,
    companyId: params.companyId,
    date: { $gte: params.startOfDay, $lte: params.endOfDay },
    status: ManualEntryRequestStatus.APPLIED,
    isDeleted: 0,
    ...(excludeManualId ? { _id: { $ne: excludeManualId } } : {}),
    $or: [
      { appliedActionType: { $in: REVOCABLE_MANUAL_TYPES } },
      { actionType: { $in: REVOCABLE_MANUAL_TYPES } },
    ],
  })
    .sort({ appliedAt: -1, createdAt: -1 })
    .limit(5);

  for (const manual of appliedManuals) {
    if (excludeManualId && String(manual._id) === excludeManualId) continue;
    if (candidates.some((c) => c.source === "manual" && String(c.manual?._id) === String(manual._id))) {
      continue;
    }
    candidates.push({
      source: "manual",
      at: new Date(manual.appliedAt || manual.updatedAt || manual.createdAt),
      manual,
    });
  }

  const selfieMatch: Record<string, unknown> = {
    guardId: params.guardId,
    companyId: params.companyId,
    isDeleted: 0,
    reviewDecision: SelfieReminderReviewDecision.REJECTED,
    reviewAction: { $in: REVOCABLE_SELFIE_ACTIONS },
    dayFinalRevoked: { $ne: true },
    $or: [
      { scheduledAt: { $gte: params.startOfDay, $lte: params.endOfDay } },
      { reviewedAt: { $gte: params.startOfDay, $lte: params.endOfDay } },
    ],
  };
  if (excludeSelfieId) {
    selfieMatch._id = { $ne: excludeSelfieId };
  }
  if (params.exclude?.penaltyId) {
    selfieMatch.penaltyId = { $ne: params.exclude.penaltyId };
  }

  const selfies = await SelfieReminderRequest.find(selfieMatch)
    .sort({ reviewedAt: -1, updatedAt: -1, createdAt: -1 })
    .limit(5);

  for (const selfie of selfies) {
    candidates.push({
      source: "selfie",
      at: new Date(selfie.reviewedAt || selfie.updatedAt || selfie.createdAt || selfie.scheduledAt),
      selfie,
    });
  }

  if (!candidates.length) return null;

  candidates.sort((a, b) => b.at.getTime() - a.at.getTime());
  return candidates[0];
}

/**
 * Re-apply a prior selfie rejection as the active day-final stamp.
 * Half day / Absent only re-stamp attendance. Penalty re-approves linked penalty + salary.
 */
export async function restorePreviousSelfieDayFinalAction(params: {
  previous: mongoose.HydratedDocument<any> | Record<string, any>;
  performedBy?: string | mongoose.Types.ObjectId | null;
  startOfDay: Date;
  endOfDay: Date;
}): Promise<boolean> {
  const previous = params.previous;
  const reviewAction = Number(previous.reviewAction) as SelfieReminderReviewAction;
  if (!REVOCABLE_SELFIE_ACTIONS.includes(reviewAction)) {
    return false;
  }

  const rejectionType = mapSelfieActionToRejectionType(reviewAction);
  let penaltyAmount: number | null = null;

  const dayFinalResult = await replaceAndStampDayFinalAction({
    guardId: previous.guardId,
    companyId: previous.companyId,
    startOfDay: params.startOfDay,
    endOfDay: params.endOfDay,
    source: DayFinalActionSource.SELFIE_REVIEW,
    actionType: rejectionType,
    at: new Date(),
    penaltyAmount: null,
    refs: {
      selfieReminderId: previous._id,
      penaltyId: previous.penaltyId ?? null,
    },
    performedBy: params.performedBy,
    applyFn: async () => {
      if (reviewAction === SelfieReminderReviewAction.ABSENT) {
        await markDailyAttendanceAbsentForDate(
          previous.guardId,
          previous.companyId,
          params.startOfDay,
          params.endOfDay,
          previous.schedulingId
        );
        return { penaltyAmount: 0 };
      }

      if (reviewAction === SelfieReminderReviewAction.HALF_DAY) {
        await applyHalfDayLeaveRejection(
          previous.guardId,
          previous.companyId,
          params.startOfDay,
          params.endOfDay,
          previous.schedulingId,
          previous.attendanceId
        );
        return { penaltyAmount: 0 };
      }

      // PENALTY: restore linked penalty document + salary deduction when possible.
      if (previous.penaltyId) {
        const penalty = await Penalty.findById(previous.penaltyId);
        if (penalty) {
          const amount = Number(
            penalty.companyPenaltyAmount ?? penalty.sitePenaltyAmount ?? 0
          );
          if (amount > 0 && penalty.status !== PenaltyStatus.APPROVED) {
            await applyPenaltyDeductionToSalary(
              previous.guardId,
              previous.companyId,
              params.startOfDay,
              amount
            );
            penalty.status = PenaltyStatus.APPROVED;
            penalty.actionAt = new Date();
            if (params.performedBy) {
              penalty.actionBy = new mongoose.Types.ObjectId(String(params.performedBy));
            }
            await penalty.save();
          }
          penaltyAmount = amount > 0 ? amount : null;
          return { penaltyAmount: amount };
        }
      }
      return { penaltyAmount: 0 };
    },
  });

  if (dayFinalResult.skipped) return false;

  if (dayFinalResult.dailyAttendance) {
    dayFinalResult.dailyAttendance.dayFinalActionSelfieReminderId = previous._id as any;
    if (previous.penaltyId) {
      dayFinalResult.dailyAttendance.dayFinalActionPenaltyId = previous.penaltyId as any;
    }
    if (penaltyAmount != null && penaltyAmount > 0) {
      dayFinalResult.dailyAttendance.dayFinalActionPenaltyAmount = penaltyAmount;
    }
    await dayFinalResult.dailyAttendance.save();
  }

  return true;
}

/** Restore whichever prior day-final candidate won the ranking. */
export async function restorePreviousDayFinalCandidate(params: {
  candidate: DayFinalCandidate;
  companyId: string | mongoose.Types.ObjectId;
  actorId: string | mongoose.Types.ObjectId;
  actorUserType?: UserType;
  startOfDay: Date;
  endOfDay: Date;
}): Promise<boolean> {
  const { candidate } = params;

  if (candidate.source === "approval" && candidate.approval) {
    return restorePreviousApprovalDayFinalAction({
      previous: candidate.approval,
      performedBy: params.actorId,
    });
  }

  if (candidate.source === "manual" && candidate.manual) {
    // APPLIED rows that were overwritten: mark SUPERSEDED briefly then restore, or restore directly.
    if (Number(candidate.manual.status) === ManualEntryRequestStatus.APPLIED) {
      candidate.manual.status = ManualEntryRequestStatus.SUPERSEDED;
      await candidate.manual.save();
    }
    await restorePreviousSupersededManualEntry({
      previous: candidate.manual,
      companyId: String(params.companyId),
      actorId: params.actorId,
      actorUserType: params.actorUserType ?? UserType.COMPANY,
    });
    return true;
  }

  if (candidate.source === "selfie" && candidate.selfie) {
    return restorePreviousSelfieDayFinalAction({
      previous: candidate.selfie,
      performedBy: params.actorId,
      startOfDay: params.startOfDay,
      endOfDay: params.endOfDay,
    });
  }

  return false;
}

/** Convenience: find + restore previous day-final after a keep_previous revoke. */
export async function restorePreviousDayFinalAfterRevoke(params: {
  guardId: string | mongoose.Types.ObjectId;
  companyId: string | mongoose.Types.ObjectId;
  startOfDay: Date;
  endOfDay: Date;
  exclude?: DayFinalExcludeRefs;
  actorId: string | mongoose.Types.ObjectId;
  actorUserType?: UserType;
}): Promise<DayFinalCandidate | null> {
  const candidate = await findPreviousDayFinalCandidate({
    guardId: params.guardId,
    companyId: params.companyId,
    startOfDay: params.startOfDay,
    endOfDay: params.endOfDay,
    exclude: params.exclude,
  });
  if (!candidate) return null;

  await restorePreviousDayFinalCandidate({
    candidate,
    companyId: params.companyId,
    actorId: params.actorId,
    actorUserType: params.actorUserType,
    startOfDay: params.startOfDay,
    endOfDay: params.endOfDay,
  });
  return candidate;
}
