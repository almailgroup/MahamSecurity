import moment from "moment-timezone";

/** Cancel allowed when every leave date is on or after the start of the previous month (no upper limit). */
export function isLeaveWithinCancellationWindow(
  leaveDates: Array<{ date: string | Date }> | undefined,
  timezone?: string
): boolean {
  if (!leaveDates?.length) return false;

  const zone = timezone && moment.tz.zone(timezone) ? timezone : moment.tz.guess();
  const minDay = moment.tz(zone).subtract(1, "month").startOf("month");

  return leaveDates.every(({ date }) => {
    const leaveDay = moment.tz(date, zone).startOf("day");
    return !leaveDay.isBefore(minDay, "day");
  });
}
