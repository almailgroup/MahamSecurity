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
