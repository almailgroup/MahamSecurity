import moment from "moment-timezone";
// @ts-ignore — register locales on the same moment instance used for date formatting
import "moment/locale/ar";
// @ts-ignore
import "moment/locale/hi";
// @ts-ignore
import "moment/locale/ur";
// @ts-ignore
import "moment/locale/ne";
// @ts-ignore
import "moment/locale/ta";

import { normalizeAppLanguage } from "@/i18n/settings";
import { localizeFormattedDateDigits } from "@/utils/numeralUtils";

// defineLocale() sets the last loaded locale as global — keep English until UI syncs.
moment.locale("en");

export interface TimezoneOption {
  name: string;
  value: string;
  offset: number;
}

const REF_DATE = new Date();

/**
 * Legacy / alternate IANA ids → canonical id used by Flutter + portal.
 * Same zone: Asia/Calcutta === Asia/Kolkata (store Asia/Kolkata only).
 */
const TIMEZONE_ALIASES: Record<string, string> = {
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Asia/Rangoon": "Asia/Yangon",
  "Europe/Kiev": "Europe/Kyiv",
  "US/Eastern": "America/New_York",
  "US/Central": "America/Chicago",
  "US/Mountain": "America/Denver",
  "US/Pacific": "America/Los_Angeles",
  "US/Alaska": "America/Anchorage",
  "US/Hawaii": "Pacific/Honolulu",
};

/** Normalize timezone for storage, API, and comparisons with Flutter. */
export const canonicalizeTimezone = (timezone: string | null | undefined): string => {
  const raw = typeof timezone === "string" ? timezone.trim() : "";
  if (!raw) return "UTC";
  return TIMEZONE_ALIASES[raw] || raw;
};

/** e.g. `(UTC-10:00)` — matches common Windows-style timezone labels */
export const formatUtcOffsetWindowsStyle = (offsetMinutesFromUtc: number): string => {
  const sign = offsetMinutesFromUtc >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMinutesFromUtc);
  const hh = Math.floor(abs / 60);
  const mm = abs % 60;
  return `(UTC${sign}${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")})`;
};

const shortOffsetFormatter = (tz: string) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    timeZoneName: "shortOffset",
  });

/** Offset in minutes east of UTC (e.g. India +330, US Pacific -480 in winter). */
export const getZoneOffsetMinutesEastOfUtc = (tz: string, at: Date = REF_DATE): number => {
  const offsetStr =
    shortOffsetFormatter(tz).formatToParts(at).find((p) => p.type === "timeZoneName")?.value ?? "GMT+0";
  const match = offsetStr.match(/GMT([+-]\d+(?::\d+)?)?/);
  const raw = match?.[1] ?? "+0";
  const sign = raw.startsWith("-") ? -1 : 1;
  const stripped = raw.replace(/^[+-]/, "");
  const [hs, ms] = stripped.split(":");
  const h = Number(hs) || 0;
  const mPart = ms !== undefined ? Number(ms) : 0;
  const m = Number.isFinite(mPart) ? mPart : 0;
  return sign * (Math.abs(h) * 60 + m);
};

const prettifyIanaTail = (tz: string): string => {
  const tail = tz.split("/").pop() || tz;
  return tail.replace(/_/g, " ");
};

/**
 * Human-readable zone title (not including the UTC prefix), similar to Windows settings.
 */
export const getTimezoneDisplayTitle = (tz: string, at: Date = REF_DATE): string => {
  try {
    const DN = (Intl as any).DisplayNames;
    if (typeof DN === "function") {
      const dn = new DN("en-US", { type: "timeZone" });
      const label = dn.of(tz);
      if (typeof label === "string" && label.trim()) return label.trim();
    }
  } catch {
    /* ignore */
  }

  for (const timeZoneName of ["longGeneric", "long"] as const) {
    try {
      const formatter = new Intl.DateTimeFormat("en-US", {
        timeZone: tz,
        timeZoneName,
      });
      const part = formatter.formatToParts(at).find((p) => p.type === "timeZoneName")?.value?.trim();
      if (part && !/^gmt\b/i.test(part)) return part;
    } catch {
      /* ignore */
    }
  }

  return prettifyIanaTail(tz);
};

/**
 * Full list label: `(UTC-10:00) Hawaii` — `value` stays IANA for storage/APIs.
 */
export const formatTimezoneListLabel = (tz: string, at: Date = REF_DATE): string => {
  const offsetMinutes = getZoneOffsetMinutesEastOfUtc(tz, at);
  const utc = formatUtcOffsetWindowsStyle(offsetMinutes);
  const title = getTimezoneDisplayTitle(tz, at);
  return `${utc} ${title}`;
};

/**
 * Build timezone list with Windows-style names, sorted by offset then label.
 * Uses Intl.supportedValuesOf("timeZone") so the browser/runtime provides zones.
 */
export const getTimezonesList = (): TimezoneOption[] => {
  if (typeof Intl === "undefined" || typeof (Intl as any).supportedValuesOf !== "function") {
    return [{ value: "UTC", name: "(UTC+00:00) Coordinated Universal Time", offset: 0 }];
  }

  // Canonicalize first so Asia/Calcutta collapses into Asia/Kolkata (Flutter-compatible).
  const byValue = new Map<string, TimezoneOption>();
  for (const rawTz of Intl.supportedValuesOf("timeZone")) {
    const tz = canonicalizeTimezone(rawTz);
    if (byValue.has(tz)) continue;
    const offset = getZoneOffsetMinutesEastOfUtc(tz);
    byValue.set(tz, { value: tz, name: formatTimezoneListLabel(tz), offset });
  }

  const baseOptions = Array.from(byValue.values()).sort(
    (a, b) => a.offset - b.offset || a.name.localeCompare(b.name)
  );

  // Different IANA zones can share the same human-readable label (e.g. multiple "Eastern Time").
  // Keep all zones, but disambiguate duplicate labels by appending the IANA id.
  const nameCounts = new Map<string, number>();
  for (const option of baseOptions) {
    nameCounts.set(option.name, (nameCounts.get(option.name) ?? 0) + 1);
  }

  return baseOptions.map((option) => {
    if ((nameCounts.get(option.name) ?? 0) <= 1) return option;
    return {
      ...option,
      name: `${option.name} (${option.value})`,
    };
  });
};

/**
 * Filter timezone options by IANA id or display label (case-insensitive substring).
 */
export const filterTimezoneOptions = (options: TimezoneOption[], query: string): TimezoneOption[] => {
  const q = query.trim().toLowerCase();
  if (!q) return options;
  return options.filter(
    (o) => o.value.toLowerCase().includes(q) || o.name.toLowerCase().includes(q)
  );
};

/** If the form value is not in the filtered list, prepend it so Radix Select can render the label. */
export const mergeTimezoneSelectedIfMissing = (
  filtered: TimezoneOption[],
  all: TimezoneOption[],
  selectedValue: string
): TimezoneOption[] => {
  const raw = (selectedValue ?? "").trim();
  if (!raw) return filtered;
  const v = canonicalizeTimezone(raw);
  if (filtered.some((t) => t.value === v)) return filtered;
  const selected = all.find((t) => t.value === v);
  if (selected) return [selected, ...filtered];
  // Legacy DB value like Asia/Calcutta → still show under canonical Asia/Kolkata label
  const offset = getZoneOffsetMinutesEastOfUtc(v);
  return [{ value: v, name: formatTimezoneListLabel(v), offset }, ...filtered];
};

/**
 * Get timezone metadata for a specific IANA name.
 */
export const getTimezoneInfo = (timezone: string) => {
  if (!timezone) {
    return null;
  }

  const at = new Date();
  const offsetMinutes = getZoneOffsetMinutesEastOfUtc(timezone, at);
  const utcLabel = formatUtcOffsetWindowsStyle(offsetMinutes);
  const title = getTimezoneDisplayTitle(timezone, at);

  return {
    name: formatTimezoneListLabel(timezone, at),
    displayTitle: title,
    offset: utcLabel,
    offsetMinutes,
    iana: timezone,
  };
};

/** Check-in / check-out display: `11/06/2026 04:23 PM` */
export const ATTENDANCE_CHECK_IN_OUT_DATETIME_FORMAT = "DD/MM/YYYY hh:mm A";

/** Keep moment global locale in sync with UI language (moment-timezone instance). */
export const syncMomentLocale = (lng: string | undefined | null): string => {
  if (!lng) return moment.locale();
  return moment.locale(normalizeAppLanguage(lng));
};

const MACHINE_READABLE_DATE_FORMATS = new Set(["YYYY-MM-DD"]);
const CALENDAR_YMD_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * A bare YYYY-MM-DD is a calendar day, not a UTC instant.
 * moment("2026-10-21") is UTC midnight, which becomes the previous day in timezones behind UTC.
 */
const formatCalendarYmdString = (value: string, format: string): string | null => {
  const match = CALENDAR_YMD_PATTERN.exec(value.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const calendar = moment.utc({ year, month: month - 1, date: day });
  if (
    !calendar.isValid() ||
    calendar.year() !== year ||
    calendar.month() !== month - 1 ||
    calendar.date() !== day
  ) {
    return null;
  }

  const locale = MACHINE_READABLE_DATE_FORMATS.has(format) ? "en" : moment.locale();
  const formatted = calendar.locale(locale).format(format);
  if (MACHINE_READABLE_DATE_FORMATS.has(format)) return formatted;
  return localizeFormattedDateDigits(formatted, locale);
};

/** Normalize a calendar picker Date to local midnight (wall date — no timezone shift). */
export const normalizePickerCalendarDate = (date: Date | null | undefined): Date | null => {
  if (!date || Number.isNaN(date.getTime())) return null;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
};

/** Format a picker-selected calendar date as YYYY-MM-DD (no timezone shift). */
export const formatPickerDateAsYmd = (date: Date | null | undefined): string | undefined => {
  const normalized = normalizePickerCalendarDate(date);
  if (!normalized) return undefined;
  const y = normalized.getFullYear();
  const m = String(normalized.getMonth() + 1).padStart(2, "0");
  const d = String(normalized.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

/** YYYY-MM-DD in a timezone — always Western digits (safe for Date parsing and APIs). */
export const formatYmdInTimezone = (
  dateString: string | Date | undefined,
  timezone?: string | null
): string => {
  if (!dateString) {
    return "-";
  }

  // Picker Date objects represent the clicked calendar day — do not shift through timezone.
  if (dateString instanceof Date) {
    return formatPickerDateAsYmd(dateString) ?? "-";
  }

  const calendarYmd = formatCalendarYmdString(dateString, "YYYY-MM-DD");
  if (calendarYmd) return calendarYmd;

  try {
    const momentDate = moment(dateString);
    if (!momentDate.isValid()) {
      return "-";
    }
    const tz = timezone && moment.tz.zone(timezone) ? timezone : moment.tz.guess();
    return momentDate.tz(tz).locale("en").format("YYYY-MM-DD");
  } catch {
    return "-";
  }
};

/**
 * Format a date string in a specific timezone.
 * @param dateString - ISO date string or any valid date string
 * @param timezone - IANA timezone (e.g., "Asia/Kolkata", "America/New_York")
 * @param format - moment.js format string (default: "DD-MM-YYYY")
 * @returns Formatted date string in the specified timezone, or "-" if no date provided
 */
export const formatDateInTimezone = (
  dateString: string | Date | undefined,
  timezone: string = moment.tz.guess(),
  format: string = "DD-MM-YYYY"
): string => {
  if (!dateString) {
    return "-";
  }

  if (MACHINE_READABLE_DATE_FORMATS.has(format)) {
    return formatYmdInTimezone(dateString, timezone);
  }

  if (typeof dateString === "string") {
    const calendarLabel = formatCalendarYmdString(dateString, format);
    if (calendarLabel) return calendarLabel;
  }

  try {
    const momentDate = moment(dateString);
    if (!momentDate.isValid()) {
      return "-";
    }
    const tz = timezone && moment.tz.zone(timezone) ? timezone : moment.tz.guess();
    const locale = moment.locale();
    const formatted = momentDate.tz(tz).locale(locale).format(format);
    return localizeFormattedDateDigits(formatted, locale);
  } catch {
    return "-";
  }
};

export const formatAttendanceCheckInOutDateTime = (
  dateString: string | Date | undefined,
  timezone?: string
): string => formatDateInTimezone(dateString, timezone, ATTENDANCE_CHECK_IN_OUT_DATETIME_FORMAT);

export const getTimezoneCurrentDate = (
  timezone?: string | null
): Date => {
  if (!timezone || timezone.trim() === "") {
    return new Date();
  }

  return moment.tz(timezone).toDate();
};

/** Returns null when the value is missing or not a valid Date (avoids react-datepicker RangeError). */
export const toValidDateOrNull = (value: Date | string | null | undefined): Date | null => {
  if (value == null || value === "") return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** Parse YYYY-MM-DD as local midnight; returns null if invalid. */
export const parseYmdToLocalDate = (ymd: string | undefined | null): Date | null => {
  if (!ymd || ymd === "-") return null;
  const d = new Date(`${ymd}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** Today as YYYY-MM-DD in the given IANA timezone (fallback: browser guess). */
export const getTimezoneTodayYmd = (timezone?: string | null): string => {
  const tz = timezone && moment.tz.zone(timezone) ? timezone : moment.tz.guess();
  return moment.tz(tz).locale("en").format("YYYY-MM-DD");
};

/** Today at local midnight in the given IANA timezone (fallback: browser today). */
export const getTimezoneTodayLocalDate = (timezone?: string | null): Date => {
  const ymd = getTimezoneTodayYmd(timezone);
  return parseYmdToLocalDate(ymd) ?? new Date();
};

/** Calendar date in company timezone as local-midnight Date (for date pickers). */
export const toCompanyTimezoneLocalDate = (
  value: Date | string | null | undefined,
  timezone?: string | null
): Date | null => {
  if (value == null || value === "") return null;

  if (value instanceof Date) {
    return normalizePickerCalendarDate(value);
  }

  const ymd = formatYmdInTimezone(value, timezone);
  if (!ymd || ymd === "-") return null;
  return parseYmdToLocalDate(ymd);
};

