import moment from "moment";
import type { SchedulingPayload } from "@/actions/schedulingAction";
import {
    formatScheduleDateYmd,
    getCurrentDateInCompanyTimezone,
} from "@/lib/schedulingDateHelper";

export const FREE_GUARD_SORT = 0;

export type GuardAvailabilityRow = {
    guardId: string;
    guardName: string;
    siteName: string;
    scheduleFrom: string | Date | null;
    scheduleTo: string | Date | null;
    timeLeftLabel: string;
    timeLeftSort: number;
    isFreeGuard: boolean;
    daysRemaining: number | null;
};

type GuardRecord = {
    _id: string;
    name: string;
    isDeleted?: number;
    companyId?: string;
};

type ScheduleRecord = Pick<
    SchedulingPayload,
    "guardId" | "fromDate" | "toDate" | "isCancel" | "isDeleted" | "site" | "shift" | "guard"
>;

const isValidSchedule = (schedule: ScheduleRecord): boolean => {
    return schedule.isDeleted !== 1 && schedule.isCancel === 1;
};

const resolveGuardId = (schedule: ScheduleRecord): string => {
    return schedule.guardId || schedule.guard?._id || "";
};

const diffCalendarDays = (todayYmd: string, toYmd: string): number => {
    return moment(toYmd, "YYYY-MM-DD").diff(moment(todayYmd, "YYYY-MM-DD"), "days");
};

const formatDaysRemainingLabel = (
    days: number,
    t: (key: string, options?: Record<string, string | number>) => string
): string => {
    if (days === 1) {
        return t("dashboard.days_remaining_one");
    }
    return t("dashboard.days_remaining_other", { count: days });
};

export const buildGuardAvailabilityRows = (
    guards: GuardRecord[],
    schedules: ScheduleRecord[],
    timezone?: string | null,
    t?: (key: string, options?: Record<string, string | number>) => string
): GuardAvailabilityRow[] => {
    const today = getCurrentDateInCompanyTimezone(timezone);
    const todayPlus7 = moment(today, "YYYY-MM-DD").add(7, "days").format("YYYY-MM-DD");

    const schedulesByGuard = new Map<string, ScheduleRecord[]>();
    for (const schedule of schedules) {
        if (!isValidSchedule(schedule)) continue;
        const guardId = resolveGuardId(schedule);
        if (!guardId) continue;
        const existing = schedulesByGuard.get(guardId) ?? [];
        existing.push(schedule);
        schedulesByGuard.set(guardId, existing);
    }

    const rows: GuardAvailabilityRow[] = [];

    for (const guard of guards) {
        if (guard.isDeleted === 1) continue;

        const guardSchedules = schedulesByGuard.get(guard._id) ?? [];

        const hasUpcomingSchedule = guardSchedules.some((schedule) => {
            const fromDate = formatScheduleDateYmd(schedule.fromDate, timezone);
            return fromDate > today;
        });
        if (hasUpcomingSchedule) continue;

        const hasLongActiveSchedule = guardSchedules.some((schedule) => {
            const fromDate = formatScheduleDateYmd(schedule.fromDate, timezone);
            const toDate = formatScheduleDateYmd(schedule.toDate, timezone);
            return fromDate <= today && toDate >= today && toDate > todayPlus7;
        });
        if (hasLongActiveSchedule) continue;

        const endingSoonSchedule = guardSchedules
            .filter((schedule) => {
                const fromDate = formatScheduleDateYmd(schedule.fromDate, timezone);
                const toDate = formatScheduleDateYmd(schedule.toDate, timezone);
                return fromDate <= today && toDate >= today && toDate <= todayPlus7;
            })
            .sort((a, b) =>
                formatScheduleDateYmd(a.toDate, timezone).localeCompare(
                    formatScheduleDateYmd(b.toDate, timezone)
                )
            )[0];

        if (endingSoonSchedule) {
            const toDate = formatScheduleDateYmd(endingSoonSchedule.toDate, timezone);
            const rawDays = diffCalendarDays(today, toDate);
            const daysRemaining = Math.max(1, Math.min(7, rawDays));
            rows.push({
                guardId: guard._id,
                guardName: guard.name,
                siteName: endingSoonSchedule.site?.name ?? "—",
                scheduleFrom: endingSoonSchedule.fromDate ?? null,
                scheduleTo: endingSoonSchedule.toDate ?? null,
                timeLeftLabel: t
                    ? formatDaysRemainingLabel(daysRemaining, t)
                    : `${daysRemaining} days`,
                timeLeftSort: daysRemaining,
                isFreeGuard: false,
                daysRemaining,
            });
            continue;
        }

        const hasCurrentSchedule = guardSchedules.some((schedule) => {
            const fromDate = formatScheduleDateYmd(schedule.fromDate, timezone);
            const toDate = formatScheduleDateYmd(schedule.toDate, timezone);
            return fromDate <= today && toDate >= today;
        });

        if (!hasCurrentSchedule) {
            rows.push({
                guardId: guard._id,
                guardName: guard.name,
                siteName: "—",
                scheduleFrom: null,
                scheduleTo: null,
                timeLeftLabel: t ? t("dashboard.free_guard") : "Free Guard",
                timeLeftSort: FREE_GUARD_SORT,
                isFreeGuard: true,
                daysRemaining: null,
            });
        }
    }

    return rows.sort((a, b) => a.timeLeftSort - b.timeLeftSort);
};
