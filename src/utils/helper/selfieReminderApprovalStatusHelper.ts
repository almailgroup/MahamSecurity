import mongoose from "mongoose";
import {
  AttendanceApprovalStatus,
  SelfieReminderActionStatus,
  SelfieReminderReviewDecision,
  SelfieReminderStatus,
  UserType,
} from "../enum";

export type SelfieReminderActorStatuses = {
  siteStatus: AttendanceApprovalStatus;
  companyStatus: AttendanceApprovalStatus;
};

export function isCompanySideSelfieActor(userType: number): boolean {
  return userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE;
}

export function isSiteSupervisorSelfieActor(userType: number): boolean {
  return userType === UserType.SITE_SUPERVISOR;
}

export function hydrateSelfieReminderActorStatuses(row: {
  siteStatus?: AttendanceApprovalStatus | null;
  companyStatus?: AttendanceApprovalStatus | null;
  siteReviewedBy?: mongoose.Types.ObjectId | string | null;
  companyReviewedBy?: mongoose.Types.ObjectId | string | null;
  actionStatus?: SelfieReminderActionStatus | null;
  reviewDecision?: SelfieReminderReviewDecision | null;
  reviewedBy?: mongoose.Types.ObjectId | string | null;
}): SelfieReminderActorStatuses {
  let siteStatus =
    row.siteStatus != null
      ? row.siteStatus
      : row.siteReviewedBy
        ? AttendanceApprovalStatus.APPROVED
        : AttendanceApprovalStatus.PENDING;

  let companyStatus =
    row.companyStatus != null
      ? row.companyStatus
      : row.companyReviewedBy
        ? AttendanceApprovalStatus.APPROVED
        : AttendanceApprovalStatus.PENDING;

  // Legacy single-actor resolution: treat as company-finalized.
  if (
    row.companyStatus == null &&
    row.actionStatus === SelfieReminderActionStatus.RESOLVED &&
    (row.reviewedBy || row.reviewDecision != null)
  ) {
    if (row.reviewDecision === SelfieReminderReviewDecision.REJECTED) {
      companyStatus = AttendanceApprovalStatus.REJECTED;
    } else {
      companyStatus = AttendanceApprovalStatus.APPROVED;
    }
  }

  return { siteStatus, companyStatus };
}

export function isSelfieCompanyVisibleSiteStatus(
  siteStatus?: AttendanceApprovalStatus | number | null
): boolean {
  return (
    siteStatus === AttendanceApprovalStatus.APPROVED ||
    siteStatus === AttendanceApprovalStatus.REJECTED ||
    siteStatus === AttendanceApprovalStatus.ESCALATED
  );
}

/** Site supervisor may recommend while site still pending (before escalate / company final). */
export function canSiteActOnSelfieReminder(params: {
  siteStatus: AttendanceApprovalStatus;
  companyStatus: AttendanceApprovalStatus;
}): boolean {
  return (
    params.siteStatus === AttendanceApprovalStatus.PENDING &&
    params.companyStatus === AttendanceApprovalStatus.PENDING
  );
}

/** Company may finalize after SS acted / escalated, or immediately on guard reason. */
export function canCompanyActOnSelfieReminder(params: {
  siteStatus: AttendanceApprovalStatus;
  companyStatus: AttendanceApprovalStatus;
  reminderStatus?: SelfieReminderStatus | number | null;
}): boolean {
  if (params.companyStatus !== AttendanceApprovalStatus.PENDING) return false;
  // Guard submitted a reason — company can approve/reject without waiting for SS
  if (Number(params.reminderStatus) === SelfieReminderStatus.REASON_SUBMITTED) {
    return true;
  }
  return isSelfieCompanyVisibleSiteStatus(params.siteStatus);
}

export function attachSelfieReminderStatusMeta<T extends object>(row: T) {
  const meta = hydrateSelfieReminderActorStatuses(
    row as Parameters<typeof hydrateSelfieReminderActorStatuses>[0]
  );
  return {
    ...row,
    siteStatus: meta.siteStatus,
    companyStatus: meta.companyStatus,
  };
}
