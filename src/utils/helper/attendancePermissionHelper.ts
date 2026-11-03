import { UserType } from "../enum";

/** Supervisor attendance permissions — any one grants company-equivalent access. */
export const SUPERVISOR_ATTENDANCE_PERMISSIONS = [
  "attendance_list",
  "attendance_upsert_manual",
  "attendance_delete",
] as const;

export function isCompanySideAttendanceActor(userType: UserType): boolean {
  return userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE;
}

/** Site portal login (SITE_MANAGEMENT) or legacy site actor (SITE_SUPERVISOR) acting on a single site. */
export function isSiteSideAttendanceActor(userType: UserType): boolean {
  return userType === UserType.SITE_MANAGEMENT || userType === UserType.SITE_SUPERVISOR;
}
