import type { ColumnDef } from "@tanstack/react-table";
import type { GuardAvailabilityRow } from "@/lib/dashboardGuardAvailability";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import { cn } from "@/lib/utils";

export type LabeledGuardAvailabilityRow = GuardAvailabilityRow & {
    timeLeftLabel: string;
};

type TranslationFn = (key: string, options?: Record<string, string | number>) => string;

export const formatGuardAvailabilityScheduleDate = (
    value: string | Date | null | undefined,
    companyTimezone?: string
) => {
    if (!value) return "—";
    const formatted = formatDateInTimezone(value, companyTimezone);
    return formatted === "-" ? "—" : formatted;
};

export const labelGuardAvailabilityRows = (
    rows: GuardAvailabilityRow[],
    t: TranslationFn
): LabeledGuardAvailabilityRow[] =>
    rows.map((row) => ({
        ...row,
        timeLeftLabel: row.isFreeGuard
            ? t("dashboard.free_guard")
            : row.daysRemaining === 1
              ? t("dashboard.days_remaining_one")
              : t("dashboard.days_remaining_other", {
                    count: row.daysRemaining ?? 0,
                }),
    }));

export const filterGuardAvailabilityRows = (
    rows: LabeledGuardAvailabilityRow[],
    searchName: string,
    daysFilter: string
) => {
    let filtered = rows;

    if (searchName.trim()) {
        const query = searchName.trim().toLowerCase();
        filtered = filtered.filter((row) => row.guardName.toLowerCase().includes(query));
    }

    if (daysFilter) {
        if (daysFilter === "free") {
            filtered = filtered.filter((row) => row.isFreeGuard);
        } else {
            const days = Number(daysFilter);
            filtered = filtered.filter((row) => !row.isFreeGuard && row.daysRemaining === days);
        }
    }

    return filtered;
};

export const buildGuardAvailabilityColumns = ({
    t,
    lng,
    companyTimezone,
    idOffset = 0,
}: {
    t: TranslationFn;
    lng: string;
    companyTimezone?: string;
    idOffset?: number;
}): ColumnDef<LabeledGuardAvailabilityRow>[] => [
    {
        accessorKey: "id",
        header: t("general_module.id"),
        cell: ({ row }) => (
            <div>{convertToArabicNumerals(String(row.index + 1 + idOffset), lng)}</div>
        ),
    },
    {
        accessorKey: "guardName",
        header: t("guard_module.guard_name"),
    },
    {
        accessorKey: "siteName",
        header: t("site.site_name"),
    },
    {
        accessorKey: "scheduleFrom",
        header: t("dashboard.schedule_from"),
        cell: ({ row }) => (
            <div>{formatGuardAvailabilityScheduleDate(row.original.scheduleFrom, companyTimezone)}</div>
        ),
    },
    {
        accessorKey: "scheduleTo",
        header: t("dashboard.schedule_to"),
        cell: ({ row }) => (
            <div>{formatGuardAvailabilityScheduleDate(row.original.scheduleTo, companyTimezone)}</div>
        ),
    },
    {
        accessorKey: "timeLeftLabel",
        header: t("dashboard.time_left"),
        cell: ({ row }) => {
            const { isFreeGuard, timeLeftLabel } = row.original;
            return (
                <span
                    className={cn(
                        "inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-medium",
                        isFreeGuard
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                            : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300"
                    )}
                >
                    {timeLeftLabel}
                </span>
            );
        },
    },
];
