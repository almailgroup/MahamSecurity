import moment from "moment-timezone";
import mongoose from "mongoose";
import { Guard } from "../../models/guardModel";
import { WeekoffPlan } from "../../models/weekoffPlanModel";
import { resolveAttendanceZone } from "./attendanceDateHelper";

export type YearWiseWeekoffInput = {
  year: number;
  weekoffDates: string[];
};

/**
 * Parses request body `weekoffDates: [{ year, weekoffDates[] }, ...]`
 * into normalized per-year date arrays (deduped, UTC start-of-day).
 */
export function normalizeYearWiseWeekoffPlans(
  entries: YearWiseWeekoffInput[],
  companyAttendanceZone?: string | null
): Array<{ year: number; weekoffDates: Date[] }> {

  const zone = resolveAttendanceZone(companyAttendanceZone);

  return entries.map((entry) => {
    if (!entry.year || !Array.isArray(entry.weekoffDates)) {
      throw new Error("Invalid weekoffDates format");
    }

    const normalizedDates = [...new Set(entry.weekoffDates)].map((date: string) => {
      const t = date.trim();

      let d: Date;

      if (/^\d{4}-\d{2}-\d{2}$/.test(t)) {
        // ✅ SAME as joinDate logic
        d = moment.tz(t, "YYYY-MM-DD", true, zone).startOf("day").utc().toDate();
      } else {
        d = moment.tz(date, zone).startOf("day").utc().toDate();
      }

      if (isNaN(d.getTime())) {
        throw new Error(`Invalid date format: ${date}`);
      }
      // if (d.getUTCFullYear() !== entry.year) {
      //   throw new Error("Each weekoff date must belong to its year");
      // }
      return d;
    });

    return { year: entry.year, weekoffDates: normalizedDates };
  });
}

/**
 * One document per (guard, year). Idempotent upserts — safe for create/update.
 */
export async function upsertYearWiseWeekoffPlans(
  guardObjectId: mongoose.Types.ObjectId,
  weekoffPlanBody: unknown,
  companyAttendanceZone?: string | null,
  session?: mongoose.ClientSession
): Promise<void> {
  if (!Array.isArray(weekoffPlanBody) || weekoffPlanBody.length === 0) {
    return;
  }

  const plans = normalizeYearWiseWeekoffPlans(
    weekoffPlanBody as YearWiseWeekoffInput[],
    companyAttendanceZone
  );

  for (const plan of plans) {
    await WeekoffPlan.findOneAndUpdate(
      { guard: guardObjectId, year: plan.year },
      { $set: { weekoffDates: plan.weekoffDates } },
      { upsert: true, new: true, runValidators: true, session }
    );
  }
}

const utcCalendarDayKey = (d: Date): string => moment.utc(d).format("YYYY-MM-DD");

const calendarDayKeyInZone = (d: Date, timeZone: string): string =>
  moment.tz(moment(d).valueOf(), timeZone).format("YYYY-MM-DD");

/**
 * Guard profile document _id (Guard collection), not User id.
 * With `timeZone`, compares calendar day in that zone (matches company local attendance dates).
 * Without it, uses UTC calendar day (legacy).
 */
export async function isGuardProfileWeekoffOnDate(
  guardProfileId: mongoose.Types.ObjectId,
  date: Date,
  timeZone?: string,
  session?: mongoose.ClientSession
): Promise<boolean> {
  const zone = timeZone && moment.tz.zone(timeZone) ? timeZone : undefined;
  const dayKey = zone ? calendarDayKeyInZone(date, zone) : utcCalendarDayKey(date);
  const year = zone
    ? moment.tz(moment(date).valueOf(), zone).year()
    : moment.utc(date).year();

  const plan = await WeekoffPlan.findOne({ guard: guardProfileId, year })
    .select("weekoffDates")
    .session(session || null)
    .lean();

  if (!plan?.weekoffDates?.length) return false;

  return plan.weekoffDates.some((wd) => {
    const wdKey = zone
      ? calendarDayKeyInZone(new Date(wd), zone)
      : utcCalendarDayKey(new Date(wd));
    return wdKey === dayKey;
  });
}

/** Resolves User id → Guard profile, then weekoff plan. */
export async function isGuardUserWeekoffOnDate(
  guardUserId: mongoose.Types.ObjectId | mongoose.Schema.Types.ObjectId | string,
  date: Date,
  timeZone?: string,
  session?: mongoose.ClientSession
): Promise<boolean> {
  const userObjectId =
    typeof guardUserId === "string"
      ? new mongoose.Types.ObjectId(guardUserId)
      : new mongoose.Types.ObjectId(String(guardUserId));
  const guardDoc = await Guard.findOne({ user: userObjectId }, { _id: 1 })
    .session(session || null)
    .lean();
  if (!guardDoc?._id) return false;
  return isGuardProfileWeekoffOnDate(guardDoc._id, date, timeZone, session);
}
