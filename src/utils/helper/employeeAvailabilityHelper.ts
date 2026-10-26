import moment, { Moment } from "moment-timezone";
import { Types } from "mongoose";
import { LeaveDurationType } from "../enum";

export type EmployeeAvailabilityStatus = "expiring" | "upcoming" | "free" | "gap";

export interface EmployeeAvailabilityRow {
  guardId: string;
  guardName: string;
  siteName: string;
  siteId: string;
  scheduleFrom: Date | null;
  scheduleTo: Date | null;
  /** Remaining working days through the schedule end. Week-offs and approved full-day leave are excluded. */
  daysLeft: number | null;
  /** Calendar days used to keep the ending-soon window. The badge uses daysLeft. */
  windowDaysLeft?: number | null;
  status: EmployeeAvailabilityStatus;
  /** True when the current/expiring schedule is followed by actual free days before the next schedule. */
  hasUpcomingScheduleGap?: boolean;
  /** Working free days in the gap (after week-offs and approved leave), 1–7. */
  gapFreeDays?: number | null;
}

/** Accepts ObjectId instances and Mongoose `.lean()` id fields (both support toString()). */
type ObjectIdLike = Types.ObjectId | { toString(): string };

interface GuardRecord {
  _id: ObjectIdLike;
  name: string;
}

interface LeaveDateEntry {
  date: Date;
  durationType: number;
}

interface LeaveRecord {
  userId: ObjectIdLike;
  leaveDate: LeaveDateEntry[];
}

interface ScheduleRecord {
  assigneeId: ObjectIdLike;
  siteManagementId: ObjectIdLike;
  fromDate: Date;
  toDate: Date;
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

/** Calendar days from today until the guard has no remaining assignment (day after last chained schedule ends). */
const getDaysUntilFullyFree = (
  terminalSchedule: ScheduleRecord,
  today: Moment,
  timezone: string
): number =>
  getScheduleTo(terminalSchedule, timezone).clone().add(1, "day").diff(today, "days");

const resolveScheduleChainEnd = (
  startSchedule: ScheduleRecord,
  guardSchedules: ScheduleRecord[],
  leaves: LeaveRecord[],
  weekOffDays: number[] | null | undefined,
  timezone: string
): ScheduleRecord => {
  const sortedSchedules = sortSchedulesByStart(guardSchedules, timezone);
  let currentIndex = sortedSchedules.findIndex((schedule) =>
    schedulesMatch(schedule, startSchedule, timezone)
  );

  if (currentIndex < 0) {
    return startSchedule;
  }

  let currentSchedule = sortedSchedules[currentIndex];

  while (currentIndex < sortedSchedules.length - 1) {
    const followingSchedule = sortedSchedules[currentIndex + 1];
    const gapDetails = calculateSchedulePairGap(
      currentSchedule,
      followingSchedule,
      guardSchedules,
      leaves,
      weekOffDays,
      timezone
    );

    if (gapDetails && gapDetails.freeDays > 0) {
      break;
    }

    currentIndex += 1;
    currentSchedule = followingSchedule;
  }

  return currentSchedule;
};

/**
 * Last schedule end before the guard has no further assignments.
 * Skips over gaps that have real free days but are followed by another schedule.
 */
const resolveLastAssignmentBeforeFreedom = (
  startSchedule: ScheduleRecord,
  guardSchedules: ScheduleRecord[],
  leaves: LeaveRecord[],
  weekOffDays: number[] | null | undefined,
  timezone: string
): ScheduleRecord => {
  const terminalChainEnd = resolveScheduleChainEnd(
    startSchedule,
    guardSchedules,
    leaves,
    weekOffDays,
    timezone
  );

  const followingSchedule = findFollowingSchedule(
    guardSchedules,
    terminalChainEnd,
    timezone
  );

  if (!followingSchedule) {
    return terminalChainEnd;
  }

  const gapDetails = calculateSchedulePairGap(
    terminalChainEnd,
    followingSchedule,
    guardSchedules,
    leaves,
    weekOffDays,
    timezone
  );

  if (gapDetails && gapDetails.freeDays > 0) {
    return resolveLastAssignmentBeforeFreedom(
      followingSchedule,
      guardSchedules,
      leaves,
      weekOffDays,
      timezone
    );
  }

  return terminalChainEnd;
};

const findPrimaryActiveSchedule = (
  guardSchedules: ScheduleRecord[],
  today: Moment,
  timezone: string
): ScheduleRecord | null => {
  const activeSchedules = guardSchedules.filter((schedule) =>
    isScheduleCurrentlyActive(schedule, today, timezone)
  );

  if (!activeSchedules.length) {
    return null;
  }

  return activeSchedules.sort((a, b) =>
    getScheduleTo(a, timezone).diff(getScheduleTo(b, timezone))
  )[0];
};

interface ScheduleGapInfo {
  gapStart: Moment;
  gapEnd: Moment;
  freeDays: number;
  precedingSchedule: ScheduleRecord;
  followingSchedule: ScheduleRecord;
}

const schedulesMatch = (
  a: ScheduleRecord,
  b: ScheduleRecord,
  timezone: string
): boolean =>
  getScheduleFrom(a, timezone).isSame(getScheduleFrom(b, timezone), "day") &&
  getScheduleTo(a, timezone).isSame(getScheduleTo(b, timezone), "day");

const sortSchedulesByStart = (
  guardSchedules: ScheduleRecord[],
  timezone: string
): ScheduleRecord[] =>
  [...guardSchedules].sort((a, b) =>
    getScheduleFrom(a, timezone).diff(getScheduleFrom(b, timezone))
  );

const findFollowingSchedule = (
  guardSchedules: ScheduleRecord[],
  precedingSchedule: ScheduleRecord,
  timezone: string
): ScheduleRecord | null => {
  const sortedSchedules = sortSchedulesByStart(guardSchedules, timezone);
  const precedingIndex = sortedSchedules.findIndex((schedule) =>
    schedulesMatch(schedule, precedingSchedule, timezone)
  );

  if (precedingIndex < 0 || precedingIndex >= sortedSchedules.length - 1) {
    return null;
  }

  return sortedSchedules[precedingIndex + 1];
};

const calculateSchedulePairGap = (
  precedingSchedule: ScheduleRecord,
  followingSchedule: ScheduleRecord,
  guardSchedules: ScheduleRecord[],
  leaves: LeaveRecord[],
  weekOffDays: number[] | null | undefined,
  timezone: string
): Omit<ScheduleGapInfo, "precedingSchedule" | "followingSchedule"> | null => {
  const scheduleEnd = getScheduleTo(precedingSchedule, timezone);
  const scheduleStart = getScheduleFrom(followingSchedule, timezone);
  const rawGap = scheduleStart.diff(scheduleEnd, "days") - 1;

  if (rawGap <= 0) {
    return null;
  }

  const gapStart = scheduleEnd.clone().add(1, "day");
  const gapEnd = scheduleStart.clone().subtract(1, "day");
  const unavailableDays = countUnavailableDaysInGap(
    leaves,
    weekOffDays,
    gapStart,
    gapEnd,
    timezone
  );
  const freeDaysExact = rawGap - unavailableDays;

  if (freeDaysExact <= 0) {
    return null;
  }

  if (isGapCoveredBySchedule(guardSchedules, gapStart, gapEnd, timezone)) {
    return null;
  }

  const freeDays = Math.floor(freeDaysExact) || 1;

  return {
    gapStart,
    gapEnd,
    freeDays,
  };
};

const isListableGapFreeDays = (freeDays: number): boolean =>
  freeDays >= 1 && freeDays <= 7;

/** Free days still ahead inside a gap window (from today through gap end). */
const countRemainingFreeDaysInGap = (
  leaves: LeaveRecord[],
  weekOffDays: number[] | null | undefined,
  gapStart: Moment,
  gapEnd: Moment,
  today: Moment,
  timezone: string
): number => {
  if (today.isAfter(gapEnd, "day")) {
    return 0;
  }

  const rangeStart = today.isBefore(gapStart, "day") ? gapStart : today;
  const normalizedWeekOffDays = normalizeWeekOffDays(weekOffDays);
  let freeDays = 0;
  const cursor = rangeStart.clone();

  while (cursor.isSameOrBefore(gapEnd, "day")) {
    const leaveFraction = getLeaveFractionForDay(leaves, cursor, timezone);
    const isWeekOff = normalizedWeekOffDays.includes(cursor.day());
    const isUnavailable = isWeekOff || leaveFraction >= 1;

    if (!isUnavailable) {
      freeDays += leaveFraction > 0 ? 1 - leaveFraction : 1;
    } else if (leaveFraction > 0 && leaveFraction < 1 && !isWeekOff) {
      freeDays += 1 - leaveFraction;
    }

    cursor.add(1, "day");
  }

  return Math.floor(freeDays) || (freeDays > 0 ? 1 : 0);
};

/**
 * Working days from today through scheduleEnd, inclusive.
 * A week-off or an approved full-day leave does not count. A half-day leave counts as half.
 */
const countRemainingWorkingDays = (
  today: Moment,
  scheduleEnd: Moment,
  leaves: LeaveRecord[],
  weekOffDays: number[] | null | undefined,
  timezone: string
): number => {
  if (scheduleEnd.isBefore(today, "day")) {
    return 0;
  }

  const normalizedWeekOffDays = normalizeWeekOffDays(weekOffDays);
  let workingDays = 0;
  const cursor = today.clone();

  while (cursor.isSameOrBefore(scheduleEnd, "day")) {
    const leaveFraction = getLeaveFractionForDay(leaves, cursor, timezone);
    const isWeekOff = normalizedWeekOffDays.includes(cursor.day());

    if (!isWeekOff && leaveFraction < 1) {
      workingDays += leaveFraction > 0 ? 1 - leaveFraction : 1;
    }

    cursor.add(1, "day");
  }

  return Math.floor(workingDays) || (workingDays > 0 ? 1 : 0);
};

const normalizeWeekOffDays = (weekOffDays: number[] | null | undefined): number[] => {
  if (!Array.isArray(weekOffDays)) {
    return [];
  }

  return weekOffDays.filter(
    (day) => Number.isInteger(day) && day >= 0 && day <= 6
  );
};

const getLeaveFractionForDay = (
  leaves: LeaveRecord[],
  day: Moment,
  timezone: string
): number => {
  let fraction = 0;
  const dayKey = day.format("YYYY-MM-DD");

  for (const leave of leaves) {
    for (const entry of leave.leaveDate ?? []) {
      if (!entry?.date) {
        continue;
      }

      const leaveDay = moment.utc(entry.date).tz(timezone).startOf("day");

      if (leaveDay.format("YYYY-MM-DD") !== dayKey) {
        continue;
      }

      const entryFraction =
        entry.durationType === LeaveDurationType.FULL_DAY
          ? 1
          : entry.durationType === LeaveDurationType.FIRST_HALF ||
              entry.durationType === LeaveDurationType.SECOND_HALF
            ? 0.5
            : null;

      if (entryFraction === null) {
        continue;
      }

      fraction = Math.max(fraction, entryFraction);
    }
  }

  return fraction;
};

/**
 * Counts unavailable days inside a gap. Each calendar day counts at most once.
 * A day is fully unavailable when it is a week-off OR covered by approved full-day leave.
 * Half-day leave counts as 0.5 unavailable when the day is not already fully unavailable.
 */
const countUnavailableDaysInGap = (
  leaves: LeaveRecord[],
  weekOffDays: number[] | null | undefined,
  gapStart: Moment,
  gapEnd: Moment,
  timezone: string
): number => {
  const normalizedWeekOffDays = normalizeWeekOffDays(weekOffDays);
  let unavailable = 0;
  const cursor = gapStart.clone();

  while (cursor.isSameOrBefore(gapEnd, "day")) {
    const leaveFraction = getLeaveFractionForDay(leaves, cursor, timezone);
    const isWeekOff = normalizedWeekOffDays.includes(cursor.day());

    if (isWeekOff || leaveFraction >= 1) {
      unavailable += 1;
    } else if (leaveFraction > 0) {
      unavailable += leaveFraction;
    }

    cursor.add(1, "day");
  }

  return unavailable;
};

const isGapCoveredBySchedule = (
  guardSchedules: ScheduleRecord[],
  gapStart: Moment,
  gapEnd: Moment,
  timezone: string
): boolean =>
  guardSchedules.some((schedule) => {
    const fromDate = getScheduleFrom(schedule, timezone);
    const toDate = getScheduleTo(schedule, timezone);
    return (
      fromDate.isSameOrBefore(gapEnd, "day") && toDate.isSameOrAfter(gapStart, "day")
    );
  });

const findBestScheduleGap = (
  guardSchedules: ScheduleRecord[],
  leaves: LeaveRecord[],
  weekOffDays: number[] | null | undefined,
  today: Moment,
  timezone: string
): ScheduleGapInfo | null => {
  if (guardSchedules.length < 2) {
    return null;
  }

  const sortedSchedules = sortSchedulesByStart(guardSchedules, timezone);
  const validGaps: ScheduleGapInfo[] = [];

  for (let index = 0; index < sortedSchedules.length - 1; index += 1) {
    const precedingSchedule = sortedSchedules[index];
    const followingSchedule = sortedSchedules[index + 1];
    const gapDetails = calculateSchedulePairGap(
      precedingSchedule,
      followingSchedule,
      guardSchedules,
      leaves,
      weekOffDays,
      timezone
    );

    if (!gapDetails) {
      continue;
    }

    if (gapDetails.gapEnd.isBefore(today, "day")) {
      continue;
    }

    validGaps.push({
      ...gapDetails,
      precedingSchedule,
      followingSchedule,
    });
  }

  if (!validGaps.length) {
    return null;
  }

  const currentGap = validGaps.find(
    (gap) =>
      today.isSameOrAfter(gap.gapStart, "day") && today.isSameOrBefore(gap.gapEnd, "day")
  );

  if (currentGap) {
    return currentGap;
  }

  const futureGaps = validGaps
    .filter((gap) => gap.gapStart.isAfter(today, "day"))
    .sort((a, b) => a.gapStart.diff(b.gapStart));

  if (futureGaps.length) {
    return futureGaps[0];
  }

  return validGaps.sort((a, b) => a.gapStart.diff(b.gapStart))[0];
};

const detectUpcomingGapAfterSchedule = (
  currentSchedule: ScheduleRecord,
  guardSchedules: ScheduleRecord[],
  leaves: LeaveRecord[],
  weekOffDays: number[] | null | undefined,
  timezone: string
): { freeDays: number } | null => {
  const followingSchedule = findFollowingSchedule(guardSchedules, currentSchedule, timezone);

  if (!followingSchedule) {
    return null;
  }

  const gapDetails = calculateSchedulePairGap(
    currentSchedule,
    followingSchedule,
    guardSchedules,
    leaves,
    weekOffDays,
    timezone
  );

  if (!gapDetails || !isListableGapFreeDays(gapDetails.freeDays)) {
    return null;
  }

  return { freeDays: gapDetails.freeDays };
};

export const buildEmployeeAvailabilityRows = (
  guards: GuardRecord[],
  schedules: ScheduleRecord[],
  siteMap: Map<string, string>,
  timezone: string,
  leavesByGuard: Map<string, LeaveRecord[]> = new Map(),
  weekOffDaysByGuard: Map<string, number[]> = new Map()
): EmployeeAvailabilityRow[] => {
  const today = getTodayInTimezone(timezone);

  const schedulesByGuard = new Map<string, ScheduleRecord[]>();
  for (const schedule of schedules) {
    const guardId = schedule.assigneeId.toString();
    const existing = schedulesByGuard.get(guardId) ?? [];
    existing.push(schedule);
    schedulesByGuard.set(guardId, existing);
  }

  const results: EmployeeAvailabilityRow[] = [];

  for (const guard of guards) {
    const guardId = guard._id.toString();
    const guardSchedules = schedulesByGuard.get(guardId) ?? [];
    const guardLeaves = (leavesByGuard.get(guardId) ?? []).filter(
      (leave) => Array.isArray(leave.leaveDate) && leave.leaveDate.length > 0
    );
    const guardWeekOffDays = normalizeWeekOffDays(weekOffDaysByGuard.get(guardId));

    const primaryActiveSchedule = findPrimaryActiveSchedule(
      guardSchedules,
      today,
      timezone
    );

    if (primaryActiveSchedule) {
      const chainEnd = resolveScheduleChainEnd(
        primaryActiveSchedule,
        guardSchedules,
        guardLeaves,
        guardWeekOffDays,
        timezone
      );
      const lastAssignment = resolveLastAssignmentBeforeFreedom(
        primaryActiveSchedule,
        guardSchedules,
        guardLeaves,
        guardWeekOffDays,
        timezone
      );
      const daysUntilFullyFree = getDaysUntilFullyFree(lastAssignment, today, timezone);
      const daysUntilBlockEnds = getScheduleTo(chainEnd, timezone).diff(today, "days");
      const upcomingGap = detectUpcomingGapAfterSchedule(
        chainEnd,
        guardSchedules,
        guardLeaves,
        guardWeekOffDays,
        timezone
      );

      const showBecauseFullyFreeSoon =
        daysUntilFullyFree >= 1 && daysUntilFullyFree <= 7;
      const showBecauseBlockEndingSoon =
        daysUntilBlockEnds >= 1 && daysUntilBlockEnds <= 7;
      const showBecauseUpcomingGap = Boolean(upcomingGap);

      // Show when fully unassigned within 7 days, current assignment block ends
      // within 7 days, OR when a real 1–7 day free gap exists before the next assignment.
      if (
        showBecauseFullyFreeSoon ||
        showBecauseBlockEndingSoon ||
        showBecauseUpcomingGap
      ) {
        const displaySchedule = showBecauseUpcomingGap
          ? chainEnd
          : showBecauseBlockEndingSoon && !showBecauseFullyFreeSoon
            ? chainEnd
            : lastAssignment;
        const siteId = displaySchedule.siteManagementId.toString();
        const windowDaysLeft = showBecauseUpcomingGap
          ? Math.max(1, daysUntilBlockEnds)
          : showBecauseFullyFreeSoon
            ? daysUntilFullyFree
            : daysUntilBlockEnds;
        const daysLeft = countRemainingWorkingDays(
          today,
          getScheduleTo(displaySchedule, timezone),
          guardLeaves,
          guardWeekOffDays,
          timezone
        );

        results.push({
          guardId,
          guardName: guard.name,
          siteName: siteMap.get(siteId) ?? "",
          siteId,
          scheduleFrom: displaySchedule.fromDate,
          scheduleTo: displaySchedule.toDate,
          daysLeft,
          windowDaysLeft,
          status: "expiring",
          hasUpcomingScheduleGap: showBecauseUpcomingGap,
          gapFreeDays: upcomingGap?.freeDays ?? null,
        });
      }

      continue;
    }

    const hasAnyActiveSchedule = guardSchedules.some((schedule) =>
      isScheduleCurrentlyActive(schedule, today, timezone)
    );

    if (hasAnyActiveSchedule) {
      continue;
    }

    const scheduleGap = findBestScheduleGap(
      guardSchedules,
      guardLeaves,
      guardWeekOffDays,
      today,
      timezone
    );

    if (scheduleGap && isListableGapFreeDays(scheduleGap.freeDays)) {
      const remainingFreeDays = countRemainingFreeDaysInGap(
        guardLeaves,
        guardWeekOffDays,
        scheduleGap.gapStart,
        scheduleGap.gapEnd,
        today,
        timezone
      );

      if (isListableGapFreeDays(remainingFreeDays)) {
        const followingSiteId = scheduleGap.followingSchedule.siteManagementId.toString();

        results.push({
          guardId,
          guardName: guard.name,
          siteName: siteMap.get(followingSiteId) ?? "",
          siteId: followingSiteId,
          scheduleFrom: scheduleGap.gapStart.toDate(),
          scheduleTo: scheduleGap.gapEnd.toDate(),
          daysLeft: remainingFreeDays,
          status: "gap",
        });
        continue;
      }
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

      const siteId = upcomingSchedule.siteManagementId.toString();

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

  return sortedResults.filter((g) => {
    if (g.status === "free" || g.status === "gap" || g.status === "upcoming") {
      return true;
    }

    const windowDays = g.windowDaysLeft ?? g.daysLeft;
    return windowDays !== null && windowDays >= 1 && windowDays <= 7;
  });
};

export const excludeInvalidExpiringRows = (
  rows: EmployeeAvailabilityRow[]
): EmployeeAvailabilityRow[] =>
  rows.filter((row) => {
    if (row.status !== "expiring") return true;
    const windowDays = row.windowDaysLeft ?? row.daysLeft;
    return windowDays === null || windowDays <= 7;
  });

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

export const sortEmployeeAvailabilityRowsByDaysLeft = (
  rows: EmployeeAvailabilityRow[]
): EmployeeAvailabilityRow[] =>
  [...rows].sort((a, b) => {
    const orderDiff = (a.daysLeft ?? 999) - (b.daysLeft ?? 999);
    if (orderDiff !== 0) {
      return orderDiff;
    }

    return a.guardName.localeCompare(b.guardName);
  });

const matchesExpiringOrGapDaysLeft = (
  row: EmployeeAvailabilityRow,
  days: number,
  exactMatch: boolean
): boolean => {
  if (row.status !== "expiring" && row.status !== "gap"  && row.status !== "upcoming") {
    return false;
  }

  const daysValue = exactMatch ? row.daysLeft : (row.windowDaysLeft ?? row.daysLeft);
  if (daysValue === null || daysValue === undefined) {
    return false;
  }

  return exactMatch ? daysValue === days : daysValue <= days;
};

export const filterEmployeeAvailabilityRows = (
  rows: EmployeeAvailabilityRow[],
  search?: string,
  daysLeftFilter?: string,
  exactDaysMatch = false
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
        filtered = filtered.filter((row) =>
          matchesExpiringOrGapDaysLeft(row, days, exactDaysMatch)
        );
      }
    }
  }

  return filtered.filter(
    (g) =>
      g.status === "free" ||
      g.status === "upcoming" ||
      g.status === "gap" ||
      g.status === "expiring" ||
      (g.daysLeft !== null && g.daysLeft <= 7)
  );
};
