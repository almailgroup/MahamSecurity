import { convertToArabicNumerals } from "@/utils/numeralUtils";

/** Matches backend `YearWiseWeekoffInput` / `normalizeYearWiseWeekoffPlans` (ISO date strings). */
export type YearWiseWeekoffPayload = {
  year: number;
  weekoffDates: string[];
};

const padIsoSegment = (value: number) => String(value).padStart(2, "0");

const localIsoDate = (date: Date) =>
  `${date.getFullYear()}-${padIsoSegment(date.getMonth() + 1)}-${padIsoSegment(date.getDate())}`;

export function flattenWeekoffFromApi(api: YearWiseWeekoffPayload[] | undefined | null): string[] {
  if (!api?.length) return [];
  const keys: string[] = [];
  for (const entry of api) {
    for (const d of entry.weekoffDates || []) {
      if (typeof d !== "string") continue;
      if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
        keys.push(d);
        continue;
      }
      const parsed = new Date(d);
      if (isNaN(parsed.getTime())) continue;
      keys.push(localIsoDate(parsed));
    }
  }
  keys.sort();
  const unique: string[] = [];
    for (let i = 0; i < keys.length; i++) {
      if (i === 0 || keys[i] !== keys[i - 1]) unique.push(keys[i]);
    }
  return unique;
}

/**
 * Build payload for create/update. For updates, pass `existing` so years that were cleared
 * are sent as `{ year, weekoffDates: [] }` and overwrite stored plans.
 */
export function buildWeekoffPayload(
  selectedIsoDates: string[],
  existing?: YearWiseWeekoffPayload[] | null
): YearWiseWeekoffPayload[] {
  const byYear = new Map<number, string[]>();
  for (const iso of selectedIsoDates) {
    const y = parseInt(iso.slice(0, 4), 10);
    if (Number.isNaN(y)) continue;
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y)!.push(iso);
  }
  byYear.forEach((arr) => {
    arr.sort();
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

/** Display ISO calendar date (YYYY-MM-DD) for UI; uses Arabic month names + Eastern Arabic numerals when lng is ar. */
export function formatIsoDateDisplay(iso: string, lng?: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const date = new Date(y, m - 1, d);
  if (lng === "ar") {
    const formatted = date.toLocaleDateString("ar-SA", {
      day: "numeric",
      month: "short",
      year: "numeric",
      numberingSystem: "arab",
    } as Intl.DateTimeFormatOptions);
    return convertToArabicNumerals(formatted, "ar");
  }
  return date.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
