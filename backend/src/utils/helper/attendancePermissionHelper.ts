import { UserType } from "../enum";

/** Company role must have this permission to create or update manual attendance. */
export const ATTENDANCE_UPSERT_MANUAL_PERMISSION = "attendance_upsert_manual";

/** Company role must have this permission to delete an attendance record. */
export const ATTENDANCE_DELETE_PERMISSION = "attendance_delete";

export function isCompanySideAttendanceActor(userType: UserType): boolean {
  return userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE;
}

/** Site portal login (SITE_MANAGEMENT) or legacy site actor (SITE_SUPERVISOR) acting on a single site. */
export function isSiteSideAttendanceActor(userType: UserType): boolean {
  return userType === UserType.SITE_MANAGEMENT || userType === UserType.SITE_SUPERVISOR;
}
