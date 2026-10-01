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
