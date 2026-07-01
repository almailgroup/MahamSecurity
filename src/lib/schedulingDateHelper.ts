import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import moment from "moment-timezone";

export type SchedulingDateRecord = {
    fromDate: string | Date;
    toDate: string | Date;
    isDeleted?: number;
    isCancel?: number;
    siteId?: string;
    site?: { _id?: string };
};

export const getCurrentDateInCompanyTimezone = (attendanceTimezone?: string | null): string => {
    const tz =
        attendanceTimezone && moment.tz.zone(attendanceTimezone)
            ? attendanceTimezone
            : moment.tz.guess();
    return moment.tz(tz).locale("en").format("YYYY-MM-DD");
};

export const formatScheduleDateYmd = (date: string | Date, timezone?: string | null): string => {
    return formatDateInTimezone(date, timezone as any, "YYYY-MM-DD");
};

export const isCompanyDateToday = (date: string | Date, timezone?: string | null): boolean => {
    return formatScheduleDateYmd(date, timezone) === getCurrentDateInCompanyTimezone(timezone);
};

export const isValidSchedulingRecord = (schedule: SchedulingDateRecord): boolean => {
    return schedule.isDeleted !== 1 && schedule.isCancel !== 2;
};

export const isScheduleCurrentlyActive = (
    schedule: SchedulingDateRecord,
    timezone?: string | null
): boolean => {
    if (!isValidSchedulingRecord(schedule)) return false;
    const today = getCurrentDateInCompanyTimezone(timezone);
    const from = formatScheduleDateYmd(schedule.fromDate, timezone);
    const to = formatScheduleDateYmd(schedule.toDate, timezone);
    return from <= today && to >= today;
};

export const isScheduleUpcoming = (schedule: SchedulingDateRecord, timezone?: string | null): boolean => {
    if (!isValidSchedulingRecord(schedule)) return false;
    const today = getCurrentDateInCompanyTimezone(timezone);
    const from = formatScheduleDateYmd(schedule.fromDate, timezone);
    return from > today;
};

export const isScheduleActiveOrUpcoming = (
    schedule: SchedulingDateRecord,
    timezone?: string | null
): boolean => {
    if (!isValidSchedulingRecord(schedule)) return false;
    const today = getCurrentDateInCompanyTimezone(timezone);
    const to = formatScheduleDateYmd(schedule.toDate, timezone);
    return to >= today;
};

export const findMostRecentActiveOrUpcomingSchedule = (
    schedules: SchedulingDateRecord[],
    timezone?: string | null
): SchedulingDateRecord | undefined => {
    return [...schedules]
        .filter((schedule) => isScheduleActiveOrUpcoming(schedule, timezone))
        .sort((a, b) => {
            const aFrom = formatScheduleDateYmd(a.fromDate, timezone);
            const bFrom = formatScheduleDateYmd(b.fromDate, timezone);
            return bFrom.localeCompare(aFrom);
        })[0];
};

export const hasActiveRunningSchedule = (
    schedules: SchedulingDateRecord[],
    timezone?: string | null
): boolean => {
    return schedules.some((schedule) => isScheduleCurrentlyActive(schedule, timezone));
};

export const resolveScheduleSiteId = (schedule: SchedulingDateRecord): string => {
    if (schedule.site?._id) return schedule.site._id;
    if (schedule.siteId) return schedule.siteId;
    return "";
};
