import moment from "moment-timezone";
import { Types } from "mongoose";

export type EmployeeAvailabilityStatus = "expiring" | "upcoming" | "free";

export interface EmployeeAvailabilityRow {
  guardId: string;
  guardName: string;
  siteName: string;
  siteId: string;
  scheduleFrom: Date | null;
  scheduleTo: Date | null;
  daysLeft: number | null;
  status: EmployeeAvailabilityStatus;
}

interface GuardRecord {
  _id: Types.ObjectId;
  name: string;
}

interface ScheduleRecord {
  guardId: Types.ObjectId;
  siteId: Types.ObjectId;
  fromDate: Date;
  toDate: Date;
}

const formatYmd = (date: Date, timezone: string): string =>
  moment(date).tz(timezone).format("YYYY-MM-DD");

const diffCalendarDays = (fromYmd: string, toYmd: string): number =>
  moment(toYmd, "YYYY-MM-DD").diff(moment(fromYmd, "YYYY-MM-DD"), "days");

export const buildEmployeeAvailabilityRows = (
  guards: GuardRecord[],
  schedules: ScheduleRecord[],
  siteMap: Map<string, string>,
  timezone: string
): EmployeeAvailabilityRow[] => {
  const today = moment().tz(timezone).format("YYYY-MM-DD");
  const todayPlus7 = moment(today, "YYYY-MM-DD").add(7, "days").format("YYYY-MM-DD");

  const schedulesByGuard = new Map<string, ScheduleRecord[]>();
  for (const schedule of schedules) {
    const guardId = schedule.guardId.toString();
    const existing = schedulesByGuard.get(guardId) ?? [];
    existing.push(schedule);
    schedulesByGuard.set(guardId, existing);
  }

  const results: EmployeeAvailabilityRow[] = [];

  for (const guard of guards) {
    const guardId = guard._id.toString();
    const guardSchedules = schedulesByGuard.get(guardId) ?? [];

    const hasLongActiveSchedule = guardSchedules.some((schedule) => {
      const fromDate = formatYmd(schedule.fromDate, timezone);
      const toDate = formatYmd(schedule.toDate, timezone);
      return fromDate <= today && toDate >= today && toDate > todayPlus7;
    });

    if (hasLongActiveSchedule) {
      continue;
    }

    const endingSoonSchedule = guardSchedules
      .filter((schedule) => {
        const fromDate = formatYmd(schedule.fromDate, timezone);
        const toDate = formatYmd(schedule.toDate, timezone);
        return fromDate <= today && toDate >= today && toDate <= todayPlus7;
      })
      .sort((a, b) =>
        formatYmd(a.toDate, timezone).localeCompare(formatYmd(b.toDate, timezone))
      )[0];

    if (endingSoonSchedule) {
      const toDate = formatYmd(endingSoonSchedule.toDate, timezone);
      const rawDaysLeft = diffCalendarDays(today, toDate);
      const daysLeft = Math.max(1, Math.min(7, rawDaysLeft));
      const siteId = endingSoonSchedule.siteId.toString();

      results.push({
        guardId,
        guardName: guard.name,
        siteName: siteMap.get(siteId) ?? "",
        siteId,
        scheduleFrom: endingSoonSchedule.fromDate,
        scheduleTo: endingSoonSchedule.toDate,
        daysLeft,
        status: "expiring",
      });
      continue;
    }

    const upcomingSchedule = guardSchedules
      .filter((schedule) => formatYmd(schedule.fromDate, timezone) > today)
      .sort((a, b) =>
        formatYmd(a.fromDate, timezone).localeCompare(formatYmd(b.fromDate, timezone))
      )[0];

    if (upcomingSchedule) {
      const siteId = upcomingSchedule.siteId.toString();
      const fromDate = formatYmd(upcomingSchedule.fromDate, timezone);
      const daysUntilStart = Math.max(1, diffCalendarDays(today, fromDate));

      results.push({
        guardId,
        guardName: guard.name,
        siteName: siteMap.get(siteId) ?? "",
        siteId,
        scheduleFrom: upcomingSchedule.fromDate,
        scheduleTo: upcomingSchedule.toDate,
        daysLeft: daysUntilStart,
        status: "upcoming",
      });
      continue;
    }

    const hasCurrentSchedule = guardSchedules.some((schedule) => {
      const fromDate = formatYmd(schedule.fromDate, timezone);
      const toDate = formatYmd(schedule.toDate, timezone);
      return fromDate <= today && toDate >= today;
    });

    if (!hasCurrentSchedule) {
      results.push({
        guardId,
        guardName: guard.name,
        siteName: "",
        siteId: "",
        scheduleFrom: null,
        scheduleTo: null,
        daysLeft: 0,
        status: "free",
      });
    }
  }

  return sortEmployeeAvailabilityRows(results);
};

export const sortEmployeeAvailabilityRows = (
  rows: EmployeeAvailabilityRow[]
): EmployeeAvailabilityRow[] => {
  const statusOrder: Record<EmployeeAvailabilityStatus, number> = {
    expiring: 0,
    upcoming: 1,
    free: 2,
  };

  return [...rows].sort((a, b) => {
    const statusDiff = statusOrder[a.status] - statusOrder[b.status];
    if (statusDiff !== 0) {
      return statusDiff;
    }

    if (a.status === "expiring") {
      return (b.daysLeft ?? 0) - (a.daysLeft ?? 0);
    }

    if (a.status === "upcoming") {
      return (a.daysLeft ?? 0) - (b.daysLeft ?? 0);
    }

    return a.guardName.localeCompare(b.guardName);
  });
};

export const filterEmployeeAvailabilityRows = (
  rows: EmployeeAvailabilityRow[],
  search?: string,
  daysLeftFilter?: string
): EmployeeAvailabilityRow[] => {
  let filtered = rows;

  if (search?.trim()) {
    const query = search.trim().toLowerCase();
    filtered = filtered.filter((row) => row.guardName.toLowerCase().includes(query));
  }

  if (daysLeftFilter) {
    if (daysLeftFilter === "free") {
      filtered = filtered.filter((row) => row.status === "free");
    } else {
      const days = parseInt(daysLeftFilter, 10);
      if (!isNaN(days)) {
        filtered = filtered.filter((row) => row.status === "expiring" && row.daysLeft === days);
      }
    }
  }

  return filtered;
};
