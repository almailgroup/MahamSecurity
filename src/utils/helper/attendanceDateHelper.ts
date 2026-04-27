import moment from "moment-timezone";
import mongoose from "mongoose";
import { getCompanyAttendanceTimezone } from "./userHelper";

export const resolveAttendanceZone = (tz?: string | null): string =>
  tz && String(tz).trim() && moment.tz.zone(String(tz).trim()) ? String(tz).trim() : "UTC";

/**
 * Calendar YYYY-MM-DD from the UTC date components of an API timestamp.
 * Use for joinDate / date-only fields so "2026-04-23T00:00:00.000Z" stays April 23.
 */
export function calendarDateKeyUtc(input: Date | string): string {
  return moment.utc(input).format("YYYY-MM-DD");
}

/** Calendar YYYY-MM-DD from an instant interpreted in a specific timezone. */
export function calendarDateKeyInZone(input: Date | string, zoneLike?: string | null): string {
  const zone = resolveAttendanceZone(zoneLike);
  return moment.tz(moment(input).valueOf(), zone).format("YYYY-MM-DD");
}

/**
 * Persist join date as UTC midnight of the selected calendar day:
 * - If `joinDateInput` is plain `YYYY-MM-DD`, keep that exact day.
 * - Otherwise derive the calendar day in `companyAttendanceZone` from the provided instant.
 *
 * This prevents "selected 27 but stored as 26Z" display confusion.
 */
export function normalizeJoinDateToStoredInstant(
  joinDateInput: Date | string,
  companyAttendanceZone?: string | null
): Date {
  const zone = resolveAttendanceZone(companyAttendanceZone);
  let ymd: string;
  if (typeof joinDateInput === "string") {
    const t = joinDateInput.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(t)) {
      ymd = t;
      return moment.utc(ymd, "YYYY-MM-DD", true).startOf("day").toDate();
    }
  }
  ymd = calendarDateKeyInZone(joinDateInput, zone);
  return moment.utc(ymd, "YYYY-MM-DD", true).startOf("day").toDate();
}

/** Start-of-day UTC instant in the company zone for the local calendar day containing `instant`. */
export function attendanceDayFromAnyInstant(
  instant: Date,
  companyAttendanceZone: string
): { dateUtcStart: Date } {
  const zone = resolveAttendanceZone(companyAttendanceZone);
  const m = moment.tz(moment(instant).valueOf(), zone).startOf("day");
  return {
    dateUtcStart: m.toDate(),
  };
}

/** YYYY-MM-DD in company attendance zone for the local day containing `instant`. */
export function companyLocalDateKey(instant: Date, companyAttendanceZone: string): string {
  const zone = resolveAttendanceZone(companyAttendanceZone);
  return moment.tz(moment(instant).valueOf(), zone).format("YYYY-MM-DD");
}

/**
 * `joinDate` is stored as UTC midnight for the join calendar day (see `normalizeJoinDateToStoredInstant`).
 * Each daily attendance `date` is the UTC instant of **start of that company-local calendar day**.
 * Those local days can start *before* that UTC midnight (e.g. join 26th 00:00Z and Honolulu still on the 25th),
 * which used to create an extra "previous local day" row. Omit local days whose start is still before that UTC floor.
 */
export function isLocalAttendanceDayOnOrAfterJoinUtcDay(
  joinUtcCalendarYmd: string,
  companyLocalDayStartUtc: Date
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(joinUtcCalendarYmd)) return true;
  const joinUtcMidnightMs = moment.utc(joinUtcCalendarYmd, "YYYY-MM-DD", true).startOf("day").valueOf();
  return companyLocalDayStartUtc.getTime() >= joinUtcMidnightMs;
}

/** Start/end of the company-local day containing `instant`. */
export async function companyLocalDayBoundsFromInstant(
  companyUserId: string | mongoose.Types.ObjectId | { toString(): string },
  instant: Date
): Promise<{ startOfDay: Date; endOfDay: Date }> {
  const tz = await getCompanyAttendanceTimezone(String(companyUserId));
  const zone = resolveAttendanceZone(tz);
  const start = moment.tz(moment(instant).valueOf(), zone).startOf("day");
  const end = moment.tz(moment(instant).valueOf(), zone).endOf("day");
  return {
    startOfDay: start.toDate(),
    endOfDay: end.toDate(),
  };
}
