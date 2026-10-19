import mongoose from "mongoose";
import {
  AttendanceApprovalStatus,
  SelfieReminderActionStatus,
  SelfieReminderReviewDecision,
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

/** Sender type that allows site supervisor to recommend (advisory). */
export function isSupervisorSentReminder(senderUserType?: number | null): boolean {
  return senderUserType === UserType.SITE_SUPERVISOR;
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

export function canSiteActOnSelfieReminder(params: {
  senderUserType?: number | null;
  siteStatus: AttendanceApprovalStatus;
  companyStatus: AttendanceApprovalStatus;
}): boolean {
  if (!isSupervisorSentReminder(params.senderUserType)) return false;
  return (
    params.siteStatus === AttendanceApprovalStatus.PENDING &&
    params.companyStatus === AttendanceApprovalStatus.PENDING
  );
}

export function canCompanyActOnSelfieReminder(params: {
  companyStatus: AttendanceApprovalStatus;
}): boolean {
  return params.companyStatus === AttendanceApprovalStatus.PENDING;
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
