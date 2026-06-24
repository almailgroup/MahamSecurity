import moment from "moment-timezone";
import { leaveModelDoc } from "../../models/leaveModel";
import { resolveAttendanceZone } from "./attendanceDateHelper";

/** Cancel allowed when every leave date is on or after the start of the previous month (no upper limit). */
export const isLeaveWithinCancellationWindow = (
  leave: Pick<leaveModelDoc, "leaveDate">,
  zone: string
): boolean => {
  const leaveDates = leave.leaveDate ?? [];
  if (!leaveDates.length) return false;

  const resolvedZone = resolveAttendanceZone(zone);
  const minDay = moment.tz(resolvedZone).subtract(1, "month").startOf("month");

  return leaveDates.every((entry) => {
    const leaveDay = moment.tz(entry.date, resolvedZone).startOf("day");
    return !leaveDay.isBefore(minDay, "day");
  });
};
