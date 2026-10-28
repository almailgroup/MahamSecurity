import { AttendanceApprovalStatus, UserType } from "@/actions/clientCommon";

/** Matches backend SelfieReminderStatus.REASON_SUBMITTED */
const STATUS_REASON_SUBMITTED = 6;

export type SelfieReminderActorRow = {
  status?: number | null;
  siteStatus?: number | null;
  companyStatus?: number | null;
  siteReviewedBy?: string | null;
  companyReviewedBy?: string | null;
  actionStatus?: number | null;
  reviewDecision?: number | null;
  reviewedBy?: string | null;
  requestedBy?: string | null;
  requestedByUserType?: number | null;
  requestedByUser?: { userType?: number } | null;
};

const ACTION_STATUS_RESOLVED = 2;
const REVIEW_REJECTED = 2;

export function resolveSelfieSenderUserType(row: SelfieReminderActorRow): number | null {
  if (row.requestedByUserType != null) return Number(row.requestedByUserType);
  if (row.requestedByUser?.userType != null) return Number(row.requestedByUser.userType);
  if (!row.requestedBy) return null;
  return null;
}

export function getSelfieReminderActorStatus(row: SelfieReminderActorRow) {
  let siteStatus =
    row.siteStatus ??
    (row.siteReviewedBy ? AttendanceApprovalStatus.APPROVED : AttendanceApprovalStatus.PENDING);
  let companyStatus =
    row.companyStatus ??
    (row.companyReviewedBy
      ? AttendanceApprovalStatus.APPROVED
      : AttendanceApprovalStatus.PENDING);

  if (
    row.companyStatus == null &&
    row.actionStatus === ACTION_STATUS_RESOLVED &&
    (row.reviewedBy || row.reviewDecision != null)
  ) {
    companyStatus =
      row.reviewDecision === REVIEW_REJECTED
        ? AttendanceApprovalStatus.REJECTED
        : AttendanceApprovalStatus.APPROVED;
  }

  return { siteStatus, companyStatus };
}

export function isSelfieCompanyVisibleSiteStatus(siteStatus?: number | null) {
  return (
    siteStatus === AttendanceApprovalStatus.APPROVED ||
    siteStatus === AttendanceApprovalStatus.REJECTED ||
    siteStatus === AttendanceApprovalStatus.ESCALATED
  );
}

export function canSiteActOnSelfieReminder(row: SelfieReminderActorRow) {
  const { siteStatus, companyStatus } = getSelfieReminderActorStatus(row);
  return (
    siteStatus === AttendanceApprovalStatus.PENDING &&
    companyStatus === AttendanceApprovalStatus.PENDING
  );
}

export function canCompanyActOnSelfieReminder(row: SelfieReminderActorRow) {
  const { siteStatus, companyStatus } = getSelfieReminderActorStatus(row);
  if (companyStatus !== AttendanceApprovalStatus.PENDING) return false;
  // Guard submitted a reason — company can act without waiting for SS
  if (Number(row.status) === STATUS_REASON_SUBMITTED) return true;
  return isSelfieCompanyVisibleSiteStatus(siteStatus);
}

/** Who may click Approve/Reject on a reminder row. */
export function canUserActOnSelfieReminder(
  row: SelfieReminderActorRow,
  userType?: number,
  _currentUserId?: string
) {
  if (userType === UserType.SITE_MANAGEMENT) return false;

  if (userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE) {
    return canCompanyActOnSelfieReminder(row);
  }

  if (userType === UserType.SITE_SUPERVISOR) {
    return canSiteActOnSelfieReminder(row);
  }

  return false;
}
