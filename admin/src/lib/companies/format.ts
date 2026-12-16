/**
 * Money as "KWD 12.500" (the dinar has 3 decimals) and days as "8 Dec 2026", with Latin digits in
 * Arabic too. Pure, so the server and the browser format the same way.
 */

export function toAmount(value: unknown): number | null {
  const number = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
  return Number.isFinite(number) ? number : null;
}

export function formatKwd(value: unknown, intlLocale: string): string {
  const amount = toAmount(value) ?? 0;
  const number = new Intl.NumberFormat(intlLocale, {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  }).format(amount);
  return `KWD ${number}`;
}

export function formatCount(value: number, intlLocale: string): string {
  return new Intl.NumberFormat(intlLocale).format(value);
}

/** "8 Dec 2026" for an instant (in a zone, when given) or for a `YYYY-MM-DD` day. */
export function formatDay(value: Date | string | number | null | undefined, intlLocale: string, zone?: string): string {
  if (value === null || value === undefined || value === "") return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(`${value}T12:00:00Z`);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat(intlLocale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(date);
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(intlLocale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: zone,
  }).format(date);
}

/** "10:00 PM" (Arabic keeps its own ص / م). */
export function formatTime(
  value: Date | string | number | null | undefined,
  intlLocale: string,
  zone?: string,
): string {
  if (value === null || value === undefined || value === "") return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat(intlLocale, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: zone,
  }).formatToParts(date);
  return parts
    .map((part) => (part.type === "dayPeriod" ? part.value.toLocaleUpperCase(intlLocale) : part.value))
    .join("");
}

/** Month names by number (0 = January) in the page language: "Jan" … or "يناير" …. */
export function monthNames(intlLocale: string, width: "short" | "long" = "short"): string[] {
  const format = new Intl.DateTimeFormat(intlLocale, {
    month: width,
    timeZone: "UTC",
  });
  return Array.from({ length: 12 }, (_, month) => format.format(new Date(Date.UTC(2024, month, 15))));
}
