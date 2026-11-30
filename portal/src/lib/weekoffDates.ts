import moment from "moment-timezone";
import { localizeDigitString } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";

/** Matches backend `YearWiseWeekoffInput` / `normalizeYearWiseWeekoffPlans`. */
export type YearWiseWeekoffPayload = {
  year: number;
  weekoffDates: string[];
};

/** API may return year-grouped plans or a flat list of date strings. */
export type WeekoffDatesApiInput = YearWiseWeekoffPayload[] | string[] | null | undefined;

function resolveTimezone(timezone?: string): string {
  return timezone && moment.tz.zone(timezone) ? timezone : moment.tz.guess();
}

function parseWeekoffMoment(dateStr: string): moment.Moment | null {
  const trimmed = dateStr.trim();
  if (!trimmed) return null;

  const m =
    /Z$/i.test(trimmed) || /[+-]\d{2}:?\d{2}$/.test(trimmed)
      ? moment.utc(trimmed)
      : moment.parseZone(trimmed);

  return m.isValid() ? m : null;
}

/**
 * Calendar day `YYYY-MM-DD` in the company attendance timezone.
 * API values stay full ISO in form state; this key is only for picker matching.
 */
export function normalizeWeekoffDateKey(dateStr: string, timezone?: string): string | null {
  const trimmed = typeof dateStr === "string" ? dateStr.trim() : "";
  if (!trimmed) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }

  const m = parseWeekoffMoment(trimmed);
  if (!m) return null;

  return m.tz(resolveTimezone(timezone)).locale("en").format("YYYY-MM-DD");
}

/** Start of calendar day in company TZ → UTC ISO for API (reuses existing entry for that day when present). */
export function calendarKeyToWeekoffApiIso(
  calendarKey: string,
  timezone?: string,
  existingValues?: string[]
): string {
  const tz = resolveTimezone(timezone);
  const existing = existingValues?.find(
    (v) => /^\d{4}-\d{2}-\d{2}T/.test(v) && normalizeWeekoffDateKey(v, tz) === calendarKey
  );
  if (existing) return existing;

  return moment.tz(calendarKey, "YYYY-MM-DD", tz).startOf("day").utc().format("YYYY-MM-DDTHH:mm:ss.SSS[Z]");
}

/** Keep API ISO as returned; expand legacy `YYYY-MM-DD` to company-day start in UTC. */
export function preserveWeekoffDateFromApi(
  dateStr: string,
  timezone?: string,
  existingValues?: string[]
): string | null {
  const trimmed = typeof dateStr === "string" ? dateStr.trim() : "";
  if (!trimmed) return null;

  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    return parseWeekoffMoment(trimmed) ? trimmed : null;
  }

  const key = normalizeWeekoffDateKey(trimmed, timezone);
  if (!key) return null;

  return calendarKeyToWeekoffApiIso(key, timezone, existingValues);
}

/** Calendar click → full ISO UTC for API. */
export function toWeekoffApiDateString(
  calendarKeyOrIso: string,
  existingValues?: string[],
  timezone?: string
): string {
  const trimmed = calendarKeyOrIso.trim();
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    return parseWeekoffMoment(trimmed) ? trimmed : trimmed;
  }
  const key = normalizeWeekoffDateKey(trimmed, timezone);
  if (!key) return trimmed;
  return calendarKeyToWeekoffApiIso(key, timezone, existingValues);
}

export function isWeekoffCalendarDaySelected(
  calendarKey: string,
  storedValues: string[],
  timezone?: string
): boolean {
  return storedValues.some((v) => normalizeWeekoffDateKey(v, timezone) === calendarKey);
}

export function sortWeekoffDateValues(values: string[], timezone?: string): string[] {
  return [...values].sort((a, b) => {
    const ka = normalizeWeekoffDateKey(a, timezone) ?? a;
    const kb = normalizeWeekoffDateKey(b, timezone) ?? b;
    return ka.localeCompare(kb);
  });
}

function mergeWeekoffValues(dates: string[], timezone?: string): string[] {
  const byCalendarKey = new Map<string, string>();
  for (const d of dates) {
    const preserved = preserveWeekoffDateFromApi(d, timezone, dates);
    if (!preserved) continue;
    const key = normalizeWeekoffDateKey(preserved, timezone);
    if (!key) continue;
    const existing = byCalendarKey.get(key);
    if (!existing) {
      byCalendarKey.set(key, preserved);
      continue;
    }
    if (preserved.includes("T") && !existing.includes("T")) {
      byCalendarKey.set(key, preserved);
    }
  }
  return sortWeekoffDateValues(Array.from(byCalendarKey.values()), timezone);
}

/** Load from API: keep full ISO strings; company TZ used only for display / calendar matching. */
export function flattenWeekoffFromApi(api: WeekoffDatesApiInput, timezone?: string): string[] {
  if (!api?.length) return [];

  if (isFlatWeekoffDateList(api)) {
    return mergeWeekoffValues(api, timezone);
  }

  const allDates: string[] = [];
  for (const entry of api) {
    for (const d of entry.weekoffDates || []) {
      if (typeof d === "string") allDates.push(d);
    }
  }
  return mergeWeekoffValues(allDates, timezone);
}

function isFlatWeekoffDateList(api: NonNullable<WeekoffDatesApiInput>): api is string[] {
  return typeof api[0] === "string";
}

function isYearWiseWeekoffPlans(api: NonNullable<WeekoffDatesApiInput>): api is YearWiseWeekoffPayload[] {
  return !isFlatWeekoffDateList(api);
}

export function toYearWiseWeekoffPlans(api: WeekoffDatesApiInput): YearWiseWeekoffPayload[] | undefined {
  if (api == null || api.length === 0) {
    return undefined;
  }
  if (isYearWiseWeekoffPlans(api)) {
    return api;
  }
  return undefined;
}

export function buildWeekoffPayload(
  selectedDates: string[],
  existing?: YearWiseWeekoffPayload[] | null,
  timezone?: string
): YearWiseWeekoffPayload[] {
  const byYear = new Map<number, string[]>();
  for (const raw of selectedDates) {
    const preserved = preserveWeekoffDateFromApi(raw, timezone, selectedDates);
    if (!preserved) continue;
    const key = normalizeWeekoffDateKey(preserved, timezone);
    if (!key) continue;
    const y = parseInt(key.slice(0, 4), 10);
    if (Number.isNaN(y)) continue;
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y)!.push(preserved);
  }
  byYear.forEach((arr) => {
    arr.sort((a, b) => {
      const ka = normalizeWeekoffDateKey(a, timezone) ?? a;
      const kb = normalizeWeekoffDateKey(b, timezone) ?? b;
      return ka.localeCompare(kb);
    });
  });

  const allYears = new Set<number>();
  const ex = existing || [];
  for (let i = 0; i < ex.length; i++) {
    allYears.add(ex[i].year);
  }
  byYear.forEach((_dates, y) => {
    allYears.add(y);
  });

  const sortedYears: number[] = [];
  allYears.forEach((y) => {
    sortedYears.push(y);
  });
  sortedYears.sort((a, b) => a - b);

  const result: YearWiseWeekoffPayload[] = [];
  for (let i = 0; i < sortedYears.length; i++) {
    const y = sortedYears[i];
    result.push({ year: y, weekoffDates: byYear.get(y) || [] });
  }
  return result;
}

/** Display label in company attendance timezone. */
export function formatIsoDateDisplay(iso: string, lng?: string, timezone?: string): string {
  const formatted = formatDateInTimezone(iso, timezone, "DD MMM YYYY");
  if (!formatted || formatted === "-") return iso;
  if (lng === "ar") {
    return localizeDigitString(formatted, "ar");
  }
  return formatted;
}
