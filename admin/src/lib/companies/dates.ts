/**
 * Package end dates. The old portal sends the chosen day as midnight in the browser's time zone
 * (the admins work in Kuwait); here the day is midnight in the company's attendance time zone, so
 * the result is the same for Kuwait companies wherever the admin is. Pure, so it is easy to test.
 */

export const DEFAULT_ZONE = "Asia/Kuwait";
const DAY_MS = 86_400_000;

/** The zone if the browser or server knows it, else Kuwait. */
export function safeZone(zone: string | null | undefined): string {
  if (!zone) return DEFAULT_ZONE;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return zone;
  } catch {
    return DEFAULT_ZONE;
  }
}

function toDate(value: Date | string | number | null | undefined): Date | null {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function partsIn(date: Date, zone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

/** `YYYY-MM-DD` of an instant in a time zone, or "" for no date. */
export function ymdInZone(value: Date | string | number | null | undefined, zone: string): string {
  const date = toDate(value);
  if (!date) return "";
  const { year, month, day } = partsIn(date, safeZone(zone));
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** A valid `YYYY-MM-DD` (a real calendar day), or "". */
export function isoDay(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? "" : value;
}

/** Offset of the zone from UTC at an instant, in milliseconds (Kuwait: +3 hours). */
function offsetAt(instant: number, zone: string): number {
  const p = partsIn(new Date(instant), zone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(instant / 1000) * 1000;
}

/** Midnight at the start of `ymd` in the zone, as an ISO instant: "2027-01-01" in Kuwait → "2026-12-31T21:00:00.000Z". */
export function zonedMidnightIso(ymd: string, zone: string): string {
  const day = isoDay(ymd);
  if (!day) return "";
  const safe = safeZone(zone);
  const [year, month, date] = day.split("-").map(Number) as [number, number, number];
  const guess = Date.UTC(year, month - 1, date);
  let instant = guess - offsetAt(guess, safe);
  // Daylight saving can move the offset between the guess and the answer: check once more.
  const second = guess - offsetAt(instant, safe);
  if (second !== instant) instant = second;
  return new Date(instant).toISOString();
}

/** Whole days from `from` to `to` (both `YYYY-MM-DD`). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/** The day after `ymd`. */
export function nextDay(ymd: string): string {
  const day = isoDay(ymd);
  if (!day) return "";
  return new Date(Date.parse(`${day}T00:00:00Z`) + DAY_MS).toISOString().slice(0, 10);
}

export type PackageState =
  | { kind: "none" }
  | { kind: "ok" | "soon"; day: string; daysLeft: number }
  | { kind: "today"; day: string }
  | { kind: "ended"; day: string; daysAgo: number };

/** Warn from this many days before the end. */
export const SOON_DAYS = 14;

/**
 * Where a package stands, by days in the company's zone. The server lets the company in until the
 * end of its end day (middlewares/checkCompanyPackage.ts), so the end day itself still counts.
 */
export function packageState(
  expiry: Date | string | number | null | undefined,
  zone: string,
  now: Date = new Date(),
): PackageState {
  const day = ymdInZone(expiry, zone);
  if (!day) return { kind: "none" };
  const days = daysBetween(ymdInZone(now, zone), day);
  if (days < 0) return { kind: "ended", day, daysAgo: -days };
  if (days === 0) return { kind: "today", day };
  return { kind: days <= SOON_DAYS ? "soon" : "ok", day, daysLeft: days };
}

/**
 * The server changes the package only when `new Date() > company.expiryDate`
 * (controllers/company/companyController.ts, updateCompany). Before that it keeps the old one.
 */
export function canRenew(expiry: Date | string | number | null | undefined, now: Date = new Date()): boolean {
  const date = toDate(expiry);
  return date === null || now.getTime() > date.getTime();
}

/** "after today" in the zone, for a `YYYY-MM-DD` from a date field. */
export function isAfterToday(ymd: string, zone: string, now: Date = new Date()): boolean {
  const day = isoDay(ymd);
  return Boolean(day) && daysBetween(ymdInZone(now, zone), day) > 0;
}
