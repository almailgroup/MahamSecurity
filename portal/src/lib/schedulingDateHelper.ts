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

/** True once the schedule's shift start for today has passed in the company timezone. */
export const hasScheduleShiftStarted = (
    fromDateYmd: string | null | undefined,
    shiftStartTime: string | null | undefined,
    todayYmd: string,
    timezone?: string | null
): boolean => {
    if (!fromDateYmd) return true;
    if (fromDateYmd > todayYmd) return false;
    const startMatch = String(shiftStartTime ?? "").trim().match(/^(\d{1,2}):(\d{2})/);
    if (!startMatch) return true;
    const tz =
        timezone && moment.tz.zone(timezone) ? timezone : moment.tz.guess();
    const startHm = `${startMatch[1].padStart(2, "0")}:${startMatch[2]}`;
    const shiftStart = moment.tz(`${todayYmd} ${startHm}`, "YYYY-MM-DD HH:mm", tz);
    if (!shiftStart.isValid()) return true;
    return moment.tz(tz).isSameOrAfter(shiftStart);
};

/**
 * First date a period change may use.
 * After today's shift has started, today stays locked and the next day is the earliest.
 */
export const getChangePeriodMinYmd = (params: {
    todayYmd: string;
    scheduleFromYmd?: string | null;
    shiftStartTime?: string | null;
    timezone?: string | null;
}): string => {
    const tz =
        params.timezone && moment.tz.zone(params.timezone)
            ? params.timezone
            : moment.tz.guess();
    let earliest = params.todayYmd;
    if (
        params.scheduleFromYmd &&
        hasScheduleShiftStarted(
            params.scheduleFromYmd,
            params.shiftStartTime,
            params.todayYmd,
            tz
        )
    ) {
        earliest = moment
            .tz(params.todayYmd, "YYYY-MM-DD", tz)
            .add(1, "day")
            .format("YYYY-MM-DD");
    }
    if (params.scheduleFromYmd && params.scheduleFromYmd > earliest) {
        earliest = params.scheduleFromYmd;
    }
    return earliest;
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
