/**
 * Dates as "8 Dec 2026" and times as "10:00 PM" (Latin digits in Arabic too). Pure, so the server
 * and the browser format the same way; only the time zone may differ.
 */

/** The platform runs in Kuwait: pages rendered on the server show Kuwait time until the browser takes over. */
export const PLATFORM_TIME_ZONE = "Asia/Kuwait";

function valid(value: string | number | Date | null | undefined): Date | null {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDay(value: string | number | Date | null | undefined, intlLocale: string, timeZone?: string): string {
  const date = valid(value);
  if (!date) return "";
  return new Intl.DateTimeFormat(intlLocale, { day: "numeric", month: "short", year: "numeric", timeZone }).format(date);
}

export function formatTime(value: string | number | Date | null | undefined, intlLocale: string, timeZone?: string): string {
  const date = valid(value);
  if (!date) return "";
  const parts = new Intl.DateTimeFormat(intlLocale, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone,
  }).formatToParts(date);
  // en-GB writes "10:00 pm"; the panel writes "10:00 PM" (Arabic keeps its own ص / م).
  return parts
    .map((part) => (part.type === "dayPeriod" ? part.value.toLocaleUpperCase(intlLocale) : part.value))
    .join("")
    .replace(/[\u202f\u00a0]/g, " ");
}

/** "8 Dec 2026, 10:00 PM" */
export function formatDayTime(
  value: string | number | Date | null | undefined,
  intlLocale: string,
  timeZone?: string,
): string {
  const day = formatDay(value, intlLocale, timeZone);
  return day ? `${day}, ${formatTime(value, intlLocale, timeZone)}` : "";
}

/** A `YYYY-MM-DD` value from a date field, or "" when it is not one. */
export function isoDay(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? "" : value;
}
