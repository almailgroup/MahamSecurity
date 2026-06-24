import { AttendanceApprovalType } from "../enum";

export function isCheckInApprovalType(type: AttendanceApprovalType | number): boolean {
  return type === AttendanceApprovalType.LATE_CHECK_IN;
}

export function isCheckOutApprovalType(type: AttendanceApprovalType | number): boolean {
  return type === AttendanceApprovalType.EARLY_CHECK_OUT;
}
