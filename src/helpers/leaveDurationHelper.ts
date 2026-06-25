import { formatDateInTimezone } from "@/helpers/timezoneHelper";

export enum LeaveDurationType {
    FIRST_HALF = 1,
    SECOND_HALF = 2,
    FULL_DAY = 3,
}

type LeaveDateEntry = { date?: string; durationType?: number };

export function getLeaveDurationLabel(
    durationType: number | undefined,
    t: (key: string, options?: Record<string, unknown>) => string
): string {
    if (!durationType) return "-";
    return t(`leave.duration_types.${durationType}`, { defaultValue: "-" });
}

export function getLeaveDurationSummary(
    leaveDates: LeaveDateEntry[] | undefined,
    t: (key: string, options?: Record<string, unknown>) => string
): string {
    if (!leaveDates?.length) return "-";

    const mappedLabels = leaveDates
        .map((entry) => getLeaveDurationLabel(entry.durationType, t))
        .filter((label) => label !== "-");
    const labels = mappedLabels.filter((label, index) => mappedLabels.indexOf(label) === index);

    return labels.length ? labels.join(", ") : "-";
}

export function formatLeaveDateWithDuration(
    date: string | undefined,
    durationType: number | undefined,
    timezone: string,
    t: (key: string, options?: Record<string, unknown>) => string
): string {
    if (!date) return "-";

    const formattedDate = formatDateInTimezone(date, timezone, "DD MMM YYYY");
    const durationLabel = getLeaveDurationLabel(durationType, t);

    if (durationLabel === "-") return formattedDate;
    return `${formattedDate} (${durationLabel})`;
}

export function formatLeaveDatesList(
    leaveDates: LeaveDateEntry[] | undefined,
    timezone: string,
    t: (key: string, options?: Record<string, unknown>) => string
): string {
    if (!leaveDates?.length) return "-";

    return leaveDates
        .map((entry) => formatLeaveDateWithDuration(entry.date, entry.durationType, timezone, t))
        .join(", ");
}
