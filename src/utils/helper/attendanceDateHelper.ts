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
 * Persist join date as UTC instant of the selected company-local day start:
 * - If `joinDateInput` is plain `YYYY-MM-DD`, interpret it in `companyAttendanceZone`.
 * - Otherwise derive the calendar day in `companyAttendanceZone` from the provided instant.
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
      return moment.tz(t, "YYYY-MM-DD", true, zone).startOf("day").utc().toDate();
    }
  }
  return moment.tz(joinDateInput, zone).startOf("day").utc().toDate();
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
 * `joinDate` is stored as the UTC instant representing company-local start of the selected join day.
 * Daily attendance `date` is also stored as UTC instant of company-local day start.
 * Keep rows only for local days whose start instant is on/after the stored join instant.
 */
export function isLocalAttendanceDayOnOrAfterJoinUtcDay(
  joinStoredInstant: Date | string,
  companyLocalDayStartUtc: Date
): boolean {
  const joinInstantMs = new Date(joinStoredInstant).getTime();
  if (isNaN(joinInstantMs)) return true;
  return companyLocalDayStartUtc.getTime() >= joinInstantMs;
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
