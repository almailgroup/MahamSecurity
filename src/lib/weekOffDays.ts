export const WEEK_OFF_DAY_VALUES = [0, 1, 2, 3, 4, 5, 6] as const;

export type WeekOffDay = (typeof WEEK_OFF_DAY_VALUES)[number];

export const MAX_WEEK_OFF_DAYS = 5;

export const WEEK_OFF_DAYS: ReadonlyArray<{ value: WeekOffDay; labelKey: string }> = [
    { value: 0, labelKey: "guard_module.weekoff_day_sunday" },
    { value: 1, labelKey: "guard_module.weekoff_day_monday" },
    { value: 2, labelKey: "guard_module.weekoff_day_tuesday" },
    { value: 3, labelKey: "guard_module.weekoff_day_wednesday" },
    { value: 4, labelKey: "guard_module.weekoff_day_thursday" },
    { value: 5, labelKey: "guard_module.weekoff_day_friday" },
    { value: 6, labelKey: "guard_module.weekoff_day_saturday" },
];

/** Keep only unique integers 0–6, max 5 entries, sorted ascending. */
export function sanitizeWeekOffDays(days: number[]): number[] {
    const seen = new Set<number>();
    const result: number[] = [];

    for (const day of days) {
        if (!Number.isInteger(day) || day < 0 || day > 6 || seen.has(day)) {
            continue;
        }
        seen.add(day);
        result.push(day);
        if (result.length >= MAX_WEEK_OFF_DAYS) {
            break;
        }
    }

    return result.sort((a, b) => a - b);
}
