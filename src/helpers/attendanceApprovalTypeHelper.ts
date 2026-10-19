import { AttendanceApprovalType } from "@/actions/clientCommon";

export function isCheckInApprovalType(type?: number | null): boolean {
  return type === AttendanceApprovalType.LATE_CHECK_IN;
}

export function isCheckOutApprovalType(type?: number | null): boolean {
  return type === AttendanceApprovalType.EARLY_CHECK_OUT;
}

export function isMissedSelfieHistoryType(type?: number | null): boolean {
  return type === AttendanceApprovalType.MISSED_SELFIE;
}

export function getAttendanceApprovalTypeLabel(
  t: (key: string) => string,
  type?: number | null
): string {
  if (isMissedSelfieHistoryType(type)) {
    return t("attendance.approval_type_missed_selfie");
  }
  if (isCheckOutApprovalType(type)) {
    return t("attendance.approval_type_early_checkout");
  }
  return t("attendance.approval_type_late_checkin");
}

/** Same badge color for late check-in and early check-out (readable in dark mode). */
export function getAttendanceApprovalTypeBadgeVariant(
  _type?: number | null
): "lightPrimary" {
  return "lightPrimary";
}

/** Label for the request's actual punch time (check-in vs check-out). */
export function getAttendanceApprovalActualTimeLabel(
  t: (key: string) => string,
  type?: number | null
): string {
  if (isMissedSelfieHistoryType(type)) {
    return t("selfie_reminder.missed_selfie_deadline");
  }
  if (isCheckOutApprovalType(type)) {
    return t("attendance.check_out_time");
  }
  return t("attendance.check_in_time");
}
