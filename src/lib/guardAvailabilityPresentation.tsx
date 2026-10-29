import type { ColumnDef } from "@tanstack/react-table";
import type { GuardAvailabilityRow } from "@/lib/dashboardGuardAvailability";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { formatLocalizedNumber } from "@/utils/numeralUtils";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";

export type LabeledGuardAvailabilityRow = GuardAvailabilityRow & {
    timeLeftLabel: string;
};

type TranslationFn = (key: string, options?: Record<string, string | number>) => string;

const DETAIL_LINK_CLASS =
    "block w-full min-w-0 truncate text-sm text-foreground no-underline hover:underline hover:text-foreground visited:text-foreground visited:no-underline active:text-foreground active:no-underline focus:text-foreground focus:no-underline focus-visible:outline-none";

const buildDetailHref = (
    path: "guard/view" | "site-supervisor/view" | "site/view",
    id: string | undefined | null,
    lng: string,
    webUser: string,
    companyId?: string
) => {
    if (!id || !webUser) return null;
    return `/${lng}/${webUser}/${path}?id=${id}${companyId ? `&companyId=${companyId}` : ""}`;
};

export const formatGuardAvailabilityScheduleDate = (
    value: string | Date | null | undefined,
    companyTimezone?: string
) => {
    if (!value) return "—";
    const formatted = formatDateInTimezone(value, companyTimezone);
    return formatted === "-" ? "—" : formatted;
};

const formatExpiringTimeLeftLabel = (
    daysRemaining: number | null | undefined,
    t: TranslationFn
) => {
    const days = daysRemaining ?? 0;
    if (days <= 0) return t("dashboard.days_remaining_zero");
    if (days === 1) return t("dashboard.days_remaining_one");
    return t("dashboard.days_remaining_other", { count: days });
};

const formatGapTimeLeftLabel = (daysRemaining: number | null | undefined, t: TranslationFn) => {
    const days = daysRemaining ?? 0;
    if (days <= 0) return t("dashboard.days_gap_free_zero");
    if (days === 1) return t("dashboard.days_gap_free_one");
    return t("dashboard.days_gap_free_other", { count: days });
};

export const labelGuardAvailabilityRows = (
    rows: GuardAvailabilityRow[],
    t: TranslationFn
): LabeledGuardAvailabilityRow[] =>
    rows.map((row) => ({
        ...row,
        timeLeftLabel: row.isFreeGuard
            ? t("dashboard.free_guard")
            : row.isGapAlert
              ? formatGapTimeLeftLabel(row.daysRemaining, t)
              : formatExpiringTimeLeftLabel(row.daysRemaining, t),
    }));

export const buildGuardAvailabilityColumns = ({
    t,
    lng,
    webUser = "",
    companyId,
    companyTimezone,
    idOffset = 0,
    scheduleFromHeader,
    scheduleToHeader,
    timeLeftHeader,
    showTimeLeft = true,
    personViewPath = "guard/view",
}: {
    t: TranslationFn;
    lng: string;
    webUser?: string;
    companyId?: string;
    companyTimezone?: string;
    idOffset?: number;
    scheduleFromHeader?: string;
    scheduleToHeader?: string;
    timeLeftHeader?: string;
    showTimeLeft?: boolean;
    personViewPath?: "guard/view" | "site-supervisor/view";
}): ColumnDef<LabeledGuardAvailabilityRow>[] => {
    const columns: ColumnDef<LabeledGuardAvailabilityRow>[] = [
    {
        accessorKey: "id",
        header: t("general_module.id"),
        cell: ({ row }) => (
            <div>{formatLocalizedNumber(row.index + 1 + idOffset, lng)}</div>
        ),
    },
    {
        accessorKey: "guardName",
        header: t("guard_module.guard_name"),
        cell: ({ row }) => {
            const { guardName, guardId } = row.original;
            const href = buildDetailHref(personViewPath, guardId, lng, webUser, companyId);
            if (!href || !guardName) {
                return <TableTruncatedCell value={guardName} />;
            }
            return (
                <a
                    href={href}
                    data-table-truncate="true"
                    className={DETAIL_LINK_CLASS}
                    title={guardName}
                >
                    {guardName}
                </a>
            );
        },
    },
    {
        accessorKey: "siteName",
        header: t("site.site_management") || t("site.site_name"),
        cell: ({ row }) => {
            const { siteName, siteId } = row.original;
            const hasSite = Boolean(siteId) && siteName && siteName !== "—";
            const href = hasSite
                ? buildDetailHref("site/view", siteId, lng, webUser, companyId)
                : null;
            if (!href) {
                return <TableTruncatedCell value={siteName} />;
            }
            return (
                <a
                    href={href}
                    data-table-truncate="true"
                    className={DETAIL_LINK_CLASS}
                    title={siteName}
                >
                    {siteName}
                </a>
            );
        },
    },
    {
        accessorKey: "scheduleFrom",
        header: scheduleFromHeader ?? t("dashboard.schedule_from"),
        cell: ({ row }) => (
            <div>{formatGuardAvailabilityScheduleDate(row.original.scheduleFrom, companyTimezone)}</div>
        ),
    },
    {
        accessorKey: "scheduleTo",
        header: scheduleToHeader ?? t("dashboard.schedule_to"),
        cell: ({ row }) => (
            <div>{formatGuardAvailabilityScheduleDate(row.original.scheduleTo, companyTimezone)}</div>
        ),
    },
    {
        accessorKey: "timeLeftLabel",
        header: timeLeftHeader ?? t("dashboard.time_left"),
        cell: ({ row }) => {
            const {
                isFreeGuard,
                isGapAlert,
                hasUpcomingScheduleGap,
                gapFreeDays,
                timeLeftLabel,
            } = row.original;

            const gapTooltipLabel =
                hasUpcomingScheduleGap && gapFreeDays
                    ? gapFreeDays === 1
                        ? t("dashboard.days_gap_before_next_schedule_one")
                        : t("dashboard.days_gap_before_next_schedule_other", {
                              count: gapFreeDays,
                          })
                    : null;

            return (
                <div className="inline-flex items-center gap-1.5">
                    <span
                        className={cn(
                            "inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium",
                            isFreeGuard
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                : isGapAlert
                                  ? "border-yellow-300 bg-yellow-50 text-yellow-800 dark:border-yellow-700 dark:bg-yellow-950 dark:text-yellow-200"
                                  : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300"
                        )}
                    >
                        {isGapAlert ? <span aria-hidden="true">⚠</span> : null}
                        {timeLeftLabel}
                    </span>
                    {hasUpcomingScheduleGap && gapTooltipLabel ? (
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <span
                                        className="inline-flex h-6 w-6 cursor-default items-center justify-center rounded-full border border-yellow-300 bg-yellow-50 text-xs text-yellow-800 dark:border-yellow-700 dark:bg-yellow-950 dark:text-yellow-200"
                                        aria-label={gapTooltipLabel}
                                    >
                                        ⚠
                                    </span>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>{gapTooltipLabel}</p>
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                    ) : null}
                </div>
            );
        },
    },
    ];

    if (!showTimeLeft) {
        return columns.slice(0, -1);
    }

    return columns;
};
