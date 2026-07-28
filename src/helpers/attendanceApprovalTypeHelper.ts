import { AttendanceApprovalType } from "@/actions/clientCommon";

export function isCheckInApprovalType(type?: number | null): boolean {
  return type === AttendanceApprovalType.LATE_CHECK_IN;
}

export function isCheckOutApprovalType(type?: number | null): boolean {
  return type === AttendanceApprovalType.EARLY_CHECK_OUT;
}

export function getAttendanceApprovalTypeLabel(
  t: (key: string) => string,
  type?: number | null
): string {
  if (isCheckOutApprovalType(type)) {
    return t("attendance.approval_type_early_checkout");
  }
  return t("attendance.approval_type_late_checkin");
}

/** Label for the request's actual punch time (check-in vs check-out). */
export function getAttendanceApprovalActualTimeLabel(
  t: (key: string) => string,
  type?: number | null
): string {
  if (isCheckOutApprovalType(type)) {
    return t("attendance.check_out_time");
  }
  return t("attendance.check_in_time");
}
