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
 * Wall-calendar YYYY-MM-DD from a date-only string, ISO/RFC string with offset (parseZone),
 * or Date#toString() output. Returns null if parseZone cannot read the input.
 */
/* export function extractWallCalendarYmd(input: Date | string): string | null {
  if (typeof input === "string") {
    const t = input.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
    const pz = moment.parseZone(t);
    if (pz.isValid()) return pz.format("YYYY-MM-DD");
    return null;
  }
  if (input instanceof Date && !isNaN(input.getTime())) {
    const pz = moment.parseZone(input.toString());
    if (pz.isValid()) return pz.format("YYYY-MM-DD");
  }
  return null;
} */
export function extractWallCalendarYmd(input: Date | string): string | null {
  if (typeof input !== "string") return null;
  const t = input.trim();
  if (!t) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  const pz = moment.parseZone(t, moment.ISO_8601, true);
  if (pz.isValid()) return pz.format("YYYY-MM-DD");
  return null;
}

/**
 * Persist join date as UTC instant of company-local start of the selected day:
 * - If a wall date can be extracted, preserve that date.
 * - Otherwise derive day from the instant in company zone (fallback).
 */
export function normalizeJoinDateToStoredInstant(
  joinDateInput: Date | string,
  companyAttendanceZone?: string | null
): Date {
  const zone = resolveAttendanceZone(companyAttendanceZone);

  if (typeof joinDateInput === "string") {
    const trimmed = joinDateInput.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return moment.tz(trimmed, "YYYY-MM-DD", true, zone).startOf("day").utc().toDate();
    }
  }

  return moment.tz(moment(joinDateInput).valueOf(), zone).startOf("day").utc().toDate();
}

/** UTC instant of company-local end of selected day (same wall-date rules as above). */
export function normalizeCompanyLocalDayEndToStoredInstant(
  dateInput: Date | string,
  companyAttendanceZone?: string | null
): Date {
  const zone = resolveAttendanceZone(companyAttendanceZone);
  const ymd = extractWallCalendarYmd(dateInput);
  if (ymd) {
    return moment.tz(ymd, "YYYY-MM-DD", true, zone).endOf("day").utc().toDate();
  }
  return moment.tz(moment(dateInput).valueOf(), zone).endOf("day").utc().toDate();
}

/** End of company-local day containing this instant. */
export function companyLocalDayEndContainingInstant(
  instant: Date | string,
  companyAttendanceZone?: string | null
): Date {
  const zone = resolveAttendanceZone(companyAttendanceZone);
  return moment.tz(moment(instant).valueOf(), zone).endOf("day").utc().toDate();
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

export type CompanyLocalMonthBounds = {
  zone: string;
  /** Company-local midnight at the start of the month, as a UTC instant. */
  start: Date;
  /** Company-local end of the last day of the month, as a UTC instant. */
  end: Date;
  startYmd: string;
  endYmd: string;
  totalDays: number;
};

/**
 * Inclusive calendar month in the company attendance timezone.
 * `month` is 1–12. Pacific/Pago_Pago October starts at 11:00 UTC on 1 Oct,
 * not at 00:00 UTC, so the 31st evening stays in October.
 */
export function companyLocalMonthBounds(
  year: number,
  month: number,
  zoneLike?: string | null
): CompanyLocalMonthBounds {
  const zone = resolveAttendanceZone(zoneLike);
  const start = moment.tz({ year, month: month - 1, day: 1 }, zone).startOf("day");
  const end = start.clone().endOf("month");
  return {
    zone,
    start: start.toDate(),
    end: end.toDate(),
    startYmd: start.format("YYYY-MM-DD"),
    endYmd: end.format("YYYY-MM-DD"),
    totalDays: start.daysInMonth(),
  };
}

export async function companyLocalMonthBoundsForCompany(
  companyUserId: string | mongoose.Types.ObjectId | { toString(): string },
  year: number,
  month: number
): Promise<CompanyLocalMonthBounds> {
  const tz = await getCompanyAttendanceTimezone(String(companyUserId));
  return companyLocalMonthBounds(year, month, tz);
}

/** Inclusive company-local calendar days from `from` through `to`. */
export function inclusiveCompanyLocalDays(
  from: Date,
  to: Date,
  zoneLike?: string | null
): number {
  const zone = resolveAttendanceZone(zoneLike);
  const startDay = moment.tz(from, zone).startOf("day");
  const endDay = moment.tz(to, zone).startOf("day");
  const days = endDay.diff(startDay, "days") + 1;
  return days > 0 ? days : 0;
}

/** Inclusive YYYY-MM-DD keys from `fromKey` through `toKey`. Empty when `toKey` is earlier. */
export function inclusiveCalendarDateKeys(fromKey: string, toKey: string): string[] {
  if (!fromKey || !toKey || toKey < fromKey) return [];
  const cursor = moment.utc(fromKey, "YYYY-MM-DD", true);
  const end = moment.utc(toKey, "YYYY-MM-DD", true);
  if (!cursor.isValid() || !end.isValid()) return [];
  const keys: string[] = [];
  while (cursor.isSameOrBefore(end, "day")) {
    keys.push(cursor.format("YYYY-MM-DD"));
    cursor.add(1, "day");
  }
  return keys;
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
