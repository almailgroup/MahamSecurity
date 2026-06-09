import moment, { Moment } from "moment-timezone";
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

/** Accepts ObjectId instances and Mongoose `.lean()` id fields (both support toString()). */
type ObjectIdLike = Types.ObjectId | { toString(): string };

interface GuardRecord {
  _id: ObjectIdLike;
  name: string;
}

interface ScheduleRecord {
  guardId: ObjectIdLike;
  siteId: ObjectIdLike;
  fromDate: Date;
  toDate: Date;
}

interface ActiveScheduleInfo {
  schedule: ScheduleRecord;
  daysLeft: number;
}

const getTodayInTimezone = (timezone: string): Moment =>
  moment().tz(timezone).startOf("day");

const getScheduleFrom = (schedule: ScheduleRecord, timezone: string): Moment =>
  moment.utc(schedule.fromDate).tz(timezone).startOf("day");

const getScheduleTo = (schedule: ScheduleRecord, timezone: string): Moment =>
  moment.utc(schedule.toDate).tz(timezone).startOf("day");

const isScheduleCurrentlyActive = (
  schedule: ScheduleRecord,
  today: Moment,
  timezone: string
): boolean => {
  const fromDate = getScheduleFrom(schedule, timezone);
  const toDate = getScheduleTo(schedule, timezone);
  return fromDate.isSameOrBefore(today, "day") && toDate.isSameOrAfter(today, "day");
};

const getActiveDaysLeft = (
  schedule: ScheduleRecord,
  today: Moment,
  timezone: string
): number => getScheduleTo(schedule, timezone).diff(today, "days");

const getActiveScheduleInfos = (
  guardSchedules: ScheduleRecord[],
  today: Moment,
  timezone: string
): ActiveScheduleInfo[] => {
  const activeScheduleInfos: ActiveScheduleInfo[] = [];

  for (const schedule of guardSchedules) {
    if (!isScheduleCurrentlyActive(schedule, today, timezone)) {
      continue;
    }

    const daysLeft = getActiveDaysLeft(schedule, today, timezone);

    if (daysLeft > 7) {
      continue;
    }

    activeScheduleInfos.push({
      schedule,
      daysLeft,
    });
  }

  return activeScheduleInfos;
};

export const buildEmployeeAvailabilityRows = (
  guards: GuardRecord[],
  schedules: ScheduleRecord[],
  siteMap: Map<string, string>,
  timezone: string
): EmployeeAvailabilityRow[] => {
  const today = getTodayInTimezone(timezone);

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

    let hasActiveScheduleBeyondSevenDays = false;

    for (const schedule of guardSchedules) {
      if (!isScheduleCurrentlyActive(schedule, today, timezone)) {
        continue;
      }

      const daysLeft = getActiveDaysLeft(schedule, today, timezone);

      if (daysLeft > 7) {
        hasActiveScheduleBeyondSevenDays = true;
        break;
      }
    }

    if (hasActiveScheduleBeyondSevenDays) {
      continue;
    }

    const activeScheduleInfos = getActiveScheduleInfos(guardSchedules, today, timezone);

    const endingSoonInfo = activeScheduleInfos
      .filter((info) => info.daysLeft >= 0 && info.daysLeft <= 7)
      .sort((a, b) =>
        getScheduleTo(a.schedule, timezone).diff(getScheduleTo(b.schedule, timezone))
      )[0];

    if (endingSoonInfo) {
      const daysLeft = getActiveDaysLeft(endingSoonInfo.schedule, today, timezone);
      console.log(
        `[EmployeeAvailability] guard=${guard.name} status=expiring daysLeft=${daysLeft}`
      );

      if (daysLeft > 7) {
        continue;
      }

      const siteId = endingSoonInfo.schedule.siteId.toString();

      results.push({
        guardId,
        guardName: guard.name,
        siteName: siteMap.get(siteId) ?? "",
        siteId,
        scheduleFrom: endingSoonInfo.schedule.fromDate,
        scheduleTo: endingSoonInfo.schedule.toDate,
        daysLeft: Math.max(1, daysLeft),
        status: "expiring",
      });
      continue;
    }

    const hasAnyActiveSchedule = guardSchedules.some((schedule) =>
      isScheduleCurrentlyActive(schedule, today, timezone)
    );

    if (hasAnyActiveSchedule) {
      continue;
    }

    const upcomingSchedule = guardSchedules
      .filter((schedule) => getScheduleFrom(schedule, timezone).isAfter(today, "day"))
      .sort((a, b) =>
        getScheduleFrom(a, timezone).diff(getScheduleFrom(b, timezone))
      )[0];

    if (upcomingSchedule) {
      const daysUntilStart = Math.max(
        1,
        getScheduleFrom(upcomingSchedule, timezone).diff(today, "days")
      );

      if (daysUntilStart > 7) {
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
        continue;
      }

      const siteId = upcomingSchedule.siteId.toString();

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

  const sortedResults = sortEmployeeAvailabilityRows(results);

  return sortedResults.filter(
    (g) =>
      g.status === "free" ||
      (g.daysLeft !== null && g.daysLeft >= 1 && g.daysLeft <= 7)
  );
};

export const excludeInvalidExpiringRows = (
  rows: EmployeeAvailabilityRow[]
): EmployeeAvailabilityRow[] =>
  rows.filter(
    (row) => !(row.status === "expiring" && row.daysLeft !== null && row.daysLeft > 7)
  );

export const sortEmployeeAvailabilityRows = (
  rows: EmployeeAvailabilityRow[]
): EmployeeAvailabilityRow[] => {
  const getSortOrder = (row: EmployeeAvailabilityRow): number =>
    row.status === "free" ? 0 : (row.daysLeft ?? 8);

  return [...rows].sort((a, b) => {
    const orderDiff = getSortOrder(a) - getSortOrder(b);
    if (orderDiff !== 0) {
      return orderDiff;
    }

    return a.guardName.localeCompare(b.guardName);
  });
};

export const filterEmployeeAvailabilityRows = (
  rows: EmployeeAvailabilityRow[],
  search?: string,
  daysLeftFilter?: string
): EmployeeAvailabilityRow[] => {
  let filtered = excludeInvalidExpiringRows(rows);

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

  return filtered.filter(
    (g) =>
      g.status === "free" ||
      g.status === "upcoming" ||
      (g.daysLeft !== null && g.daysLeft <= 7)
  );
};
