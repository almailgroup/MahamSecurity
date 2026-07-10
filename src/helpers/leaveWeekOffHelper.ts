import moment from "moment-timezone";
import { sanitizeWeekOffDays } from "@/lib/weekOffDays";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import type { LeaveDate } from "@/pages/DateItem";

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

export const calculateLeaveDaysFromEntries = (entries: LeaveDate[]): number =>
    entries.reduce((total, item) => {
        if (item.durationType === 3) return total + 1;
        if (item.durationType === 1 || item.durationType === 2) return total + 0.5;
        return total;
    }, 0);

export const buildLeaveEntriesFromDateStrings = (
    dateStrings: string[],
    weekOffDays: number[] | undefined,
    timezone: string,
    mode: "Fullday" | "Custom",
    existingLeaveData: LeaveDate[] = []
): { dateRange: string[]; leaveEntries: LeaveDate[]; totalDays: number } => {
    const dateRange = filterWeekOffDates(dateStrings, weekOffDays, timezone);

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
