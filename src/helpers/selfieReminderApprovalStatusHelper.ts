import { AttendanceApprovalStatus, UserType } from "@/actions/clientCommon";

export type SelfieReminderActorRow = {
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

export function canSiteActOnSelfieReminder(row: SelfieReminderActorRow) {
  const senderType = resolveSelfieSenderUserType(row);
  if (senderType !== UserType.SITE_SUPERVISOR) return false;
  const { siteStatus, companyStatus } = getSelfieReminderActorStatus(row);
  return (
    siteStatus === AttendanceApprovalStatus.PENDING &&
    companyStatus === AttendanceApprovalStatus.PENDING
  );
}

export function canCompanyActOnSelfieReminder(row: SelfieReminderActorRow) {
  const { companyStatus } = getSelfieReminderActorStatus(row);
  return companyStatus === AttendanceApprovalStatus.PENDING;
}

/** Who may click Approve/Reject on a reminder row. */
export function canUserActOnSelfieReminder(
  row: SelfieReminderActorRow,
  userType?: number,
  currentUserId?: string
) {
  if (userType === UserType.SITE_MANAGEMENT) return false;

  if (userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE) {
    return canCompanyActOnSelfieReminder(row);
  }

  if (userType === UserType.SITE_SUPERVISOR) {
    if (!currentUserId) return false;
    const senderId = row.requestedBy ? String(row.requestedBy) : "";
    if (!senderId || senderId !== String(currentUserId)) return false;
    return canSiteActOnSelfieReminder(row);
  }

  return false;
}
