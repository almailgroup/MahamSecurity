import moment from "moment-timezone";
import { sanitizeWeekOffDays } from "@/lib/weekOffDays";
import { formatDateInTimezone, formatPickerDateAsYmd, formatYmdInTimezone } from "@/helpers/timezoneHelper";
import type { LeaveDate } from "@/components/common/leave/DateItem";

export const normalizeLeaveDateToYmd = (date: string | Date, timezone: string): string =>
    formatDateInTimezone(date, timezone, "YYYY-MM-DD") ||
    (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date.trim()) ? date.trim() : "");

export const normalizeLeaveEntriesToYmd = (
    entries: LeaveDate[],
    timezone: string
): LeaveDate[] =>
    entries
        .map((entry) => ({
            ...entry,
            date: normalizeLeaveDateToYmd(entry.date, timezone),
        }))
        .filter((entry) => Boolean(entry.date));

export const isWeekOffDate = (
    dateInput: string | Date,
    weekOffDays: number[] | undefined,
    timezone: string
): boolean => {
    const normalized = sanitizeWeekOffDays(weekOffDays ?? []);
    if (!normalized.length) return false;

    const zone = timezone && moment.tz.zone(timezone) ? timezone : moment.tz.guess();
    const ymd = normalizeLeaveDateToYmd(dateInput, zone);
    if (!ymd) return false;

    const dayOfWeek = moment.tz(ymd, "YYYY-MM-DD", zone).day();
    return normalized.includes(dayOfWeek);
};

export const filterWeekOffDates = (
    dateYmdList: string[],
    weekOffDays: number[] | undefined,
    timezone: string
): string[] => dateYmdList.filter((date) => !isWeekOffDate(date, weekOffDays, timezone));

export const filterWeekOffLeaveEntries = (
    entries: LeaveDate[],
    weekOffDays: number[] | undefined,
    timezone: string
): LeaveDate[] => entries.filter((entry) => !isWeekOffDate(entry.date, weekOffDays, timezone));

export const getWeekOffDatesFromList = (
    dateYmdList: string[],
    weekOffDays: number[] | undefined,
    timezone: string
): string[] => dateYmdList.filter((date) => isWeekOffDate(date, weekOffDays, timezone));

export const getWeekOffDatesFromLeaveEntries = (
    entries: LeaveDate[],
    weekOffDays: number[] | undefined,
    timezone: string
): string[] =>
    normalizeLeaveEntriesToYmd(entries, timezone)
        .map((entry) => entry.date)
        .filter((date) => isWeekOffDate(date, weekOffDays, timezone));

const dedupeStrings = (values: string[]): string[] =>
    values.filter((value, index) => values.indexOf(value) === index);

export const formatLeaveDatesForMessage = (
    dates: string[],
    timezone: string,
    displayFormat: string = "DD-MM-YYYY"
): string =>
    dedupeStrings(dates)
        .sort()
        .map((date) => formatDateInTimezone(date, timezone, displayFormat))
        .filter((date) => date !== "-")
        .join(", ");

export type LeaveDateRejectReason = "weekoff" | "schedule" | "no_schedule" | "none";

export const resolveLeaveDateRejectReason = (
    dateYmdList: string[],
    weekOffDays: number[] | undefined,
    timezone: string,
    options?: {
        isSiteActor?: boolean;
        schedules?: GuardScheduleWindow[];
        schedulesLoaded?: boolean;
    }
): { reason: LeaveDateRejectReason; dates: string[] } => {
    if (!dateYmdList.length) {
        return { reason: "none", dates: [] };
    }

    const weekOffDates = getWeekOffDatesFromList(dateYmdList, weekOffDays, timezone);
    const workingDates = filterWeekOffDates(dateYmdList, weekOffDays, timezone);

    if (workingDates.length === 0 && weekOffDates.length > 0) {
        return { reason: "weekoff", dates: weekOffDates };
    }

    if (options?.isSiteActor && options.schedulesLoaded) {
        const scheduleCheckDates = workingDates.length ? workingDates : dateYmdList;

        if (!options.schedules?.length) {
            return { reason: "no_schedule", dates: scheduleCheckDates };
        }

        const scheduledDates = filterScheduleDates(scheduleCheckDates, options.schedules, timezone);
        if (scheduledDates.length === 0) {
            return { reason: "schedule", dates: scheduleCheckDates };
        }
    }

    return { reason: "none", dates: [] };
};

export const getLeaveDateRejectMessage = (
    rejectInfo: { reason: LeaveDateRejectReason; dates: string[] },
    timezone: string,
    t: (key: string, options?: Record<string, unknown>) => string
): string => {
    switch (rejectInfo.reason) {
        case "weekoff":
            return rejectInfo.dates.length > 1
                ? t("leave.cannot_apply_on_weekoff_dates", {
                      dates: formatLeaveDatesForMessage(rejectInfo.dates, timezone),
                  })
                : t("leave.cannot_apply_leave_on_weekoff");
        case "schedule":
            return t("leave.cannot_apply_on_unscheduled_dates", {
                dates: formatLeaveDatesForMessage(rejectInfo.dates, timezone),
            });
        case "no_schedule":
            return t("leave.employee_not_scheduled_at_site", {
                dates: formatLeaveDatesForMessage(rejectInfo.dates, timezone),
            });
        default:
            return t("leave.no_available_leaves");
    }
};

export const filterScheduleDates = (
    dateYmdList: string[],
    schedules: GuardScheduleWindow[] | undefined,
    timezone: string
): string[] => dateYmdList.filter((date) => isDateWithinGuardSchedules(date, schedules, timezone));

export const filterScheduleLeaveEntries = (
    entries: LeaveDate[],
    schedules: GuardScheduleWindow[] | undefined,
    timezone: string
): LeaveDate[] => entries.filter((entry) => isDateWithinGuardSchedules(entry.date, schedules, timezone));

export type GuardScheduleWindow = {
    fromDate: string | Date;
    toDate: string | Date;
};

export const isDateWithinGuardSchedules = (
    dateInput: string | Date,
    schedules: GuardScheduleWindow[] | undefined,
    timezone: string
): boolean => {
    if (!schedules?.length) return false;

    const zone = timezone && moment.tz.zone(timezone) ? timezone : moment.tz.guess();
    const leaveDayKey =
        typeof dateInput === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())
            ? dateInput.trim()
            : dateInput instanceof Date
              ? formatPickerDateAsYmd(dateInput) ?? ""
              : normalizeLeaveDateToYmd(dateInput, zone);
    if (!leaveDayKey) return false;

    const leaveDay = moment.tz(leaveDayKey, "YYYY-MM-DD", zone).startOf("day");

    return schedules.some((schedule) => {
        const scheduleStartKey = formatYmdInTimezone(schedule.fromDate, zone);
        const scheduleEndKey = formatYmdInTimezone(schedule.toDate, zone);
        if (!scheduleStartKey || scheduleStartKey === "-" || !scheduleEndKey || scheduleEndKey === "-") {
            return false;
        }

        const scheduleStart = moment.tz(scheduleStartKey, "YYYY-MM-DD", zone).startOf("day");
        const scheduleEnd = moment.tz(scheduleEndKey, "YYYY-MM-DD", zone).startOf("day");
        return leaveDay.isSameOrAfter(scheduleStart, "day") && leaveDay.isSameOrBefore(scheduleEnd, "day");
    });
};

export const calculateLeaveDaysFromEntries = (entries: LeaveDate[]): number =>
    entries.reduce((total, item) => {
        if (item.durationType === 3) return total + 1;
        if (item.durationType === 1 || item.durationType === 2) return total + 0.5;
        return total;
    }, 0);

export type LeaveDateDisplayRow =
    | { type: "leave"; date: string }
    | { type: "weekoff"; startDate: string; endDate: string };

const isSelectableLeaveDate = (
    date: string,
    weekOffDays: number[] | undefined,
    timezone: string,
    schedules?: GuardScheduleWindow[] | null
): boolean => {
    if (isWeekOffDate(date, weekOffDays, timezone)) return false;
    if (schedules === undefined) return true;
    if (schedules === null || schedules.length === 0) return false;
    return isDateWithinGuardSchedules(date, schedules, timezone);
};

export const buildLeaveDateDisplayRows = (
    dateStrings: string[],
    weekOffDays: number[] | undefined,
    timezone: string,
    schedules?: GuardScheduleWindow[] | null
): LeaveDateDisplayRow[] => {
    const sorted = dedupeStrings(dateStrings).sort();
    const rows: LeaveDateDisplayRow[] = [];
    let weekOffBuffer: string[] = [];

    const flushWeekOffBuffer = () => {
        if (!weekOffBuffer.length) return;
        rows.push({
            type: "weekoff",
            startDate: weekOffBuffer[0],
            endDate: weekOffBuffer[weekOffBuffer.length - 1],
        });
        weekOffBuffer = [];
    };

    for (const date of sorted) {
        if (isWeekOffDate(date, weekOffDays, timezone)) {
            weekOffBuffer.push(date);
            continue;
        }

        flushWeekOffBuffer();

        if (!isSelectableLeaveDate(date, weekOffDays, timezone, schedules)) {
            continue;
        }

        rows.push({ type: "leave", date });
    }

    flushWeekOffBuffer();
    return rows;
};

export const formatWeekOffRangeLabel = (
    startDate: string,
    endDate: string,
    timezone: string,
    weekOffLabel: string
): string => {
    const startDisplay = formatDateInTimezone(startDate, timezone, "DD-MM-YYYY");
    const endDisplay = formatDateInTimezone(endDate, timezone, "DD-MM-YYYY");
    if (!startDisplay || startDisplay === "-" || !endDisplay || endDisplay === "-") {
        return weekOffLabel;
    }

    if (startDisplay === endDisplay) {
        const dayOnly = formatDateInTimezone(startDate, timezone, "DD");
        return `${dayOnly} ${weekOffLabel}`;
    }

    const startDay = formatDateInTimezone(startDate, timezone, "DD");
    const endDay = formatDateInTimezone(endDate, timezone, "DD");
    const startMonth = formatDateInTimezone(startDate, timezone, "MM");
    const endMonth = formatDateInTimezone(endDate, timezone, "MM");

    if (startMonth === endMonth && startDay && endDay) {
        return `${startDay}-${endDay} ${weekOffLabel}`;
    }

    return `${startDisplay} - ${endDisplay} ${weekOffLabel}`;
};

export const buildLeaveEntriesFromDateStrings = (
    dateStrings: string[],
    weekOffDays: number[] | undefined,
    timezone: string,
    mode: "Fullday" | "Custom",
    existingLeaveData: LeaveDate[] = [],
    schedules?: GuardScheduleWindow[] | null
): { dateRange: string[]; leaveEntries: LeaveDate[]; totalDays: number } => {
    const afterWeekOff = filterWeekOffDates(dateStrings, weekOffDays, timezone);
    const dateRange =
        schedules === undefined
            ? afterWeekOff
            : schedules === null
              ? []
              : schedules.length === 0
                ? []
                : filterScheduleDates(afterWeekOff, schedules, timezone);

    if (mode === "Fullday") {
        const leaveEntries = dateRange.map((date) => ({ date, durationType: 3 }));
        return {
            dateRange,
            leaveEntries,
            totalDays: leaveEntries.length,
        };
    }

    const leaveEntries = dateRange.map((date) => {
        const existingData = existingLeaveData.find((item) => item.date === date);
        return existingData || { date, durationType: 3 };
    });

    return {
        dateRange,
        leaveEntries,
        totalDays: calculateLeaveDaysFromEntries(leaveEntries),
    };
};
