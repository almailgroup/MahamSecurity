import moment from "moment";
import mongoose from "mongoose";
import { Guard } from "../../models/guardModel";
import { WeekoffPlan } from "../../models/weekoffPlanModel";

export type YearWiseWeekoffInput = {
  year: number;
  weekoffDates: string[];
};

/**
 * Parses request body `weekoffDates: [{ year, weekoffDates[] }, ...]`
 * into normalized per-year date arrays (deduped, UTC start-of-day).
 */
export function normalizeYearWiseWeekoffPlans(
  entries: YearWiseWeekoffInput[]
): Array<{ year: number; weekoffDates: Date[] }> {
  return entries.map((entry) => {
    if (!entry.year || !Array.isArray(entry.weekoffDates)) {
      throw new Error("Invalid weekoffDates format");
    }

    const normalizedDates = [...new Set(entry.weekoffDates)].map((date: string) => {
      const d = moment(date).startOf("day").toDate()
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
  weekoffPlanBody: unknown
): Promise<void> {
  if (!Array.isArray(weekoffPlanBody) || weekoffPlanBody.length === 0) {
    return;
  }

  const plans = normalizeYearWiseWeekoffPlans(weekoffPlanBody as YearWiseWeekoffInput[]);

  await Promise.all(
    plans.map((plan) =>
      WeekoffPlan.findOneAndUpdate(
        { guard: guardObjectId, year: plan.year },
        { $set: { weekoffDates: plan.weekoffDates } },
        { upsert: true, new: true, runValidators: true }
      )
    )
  );
}

const utcCalendarDayKey = (d: Date): string => moment.utc(d).format("YYYY-MM-DD");

/**
 * Guard profile document _id (Guard collection), not User id.
 * Compares UTC calendar day to stored weekoffDates (UTC).
 */
export async function isGuardProfileWeekoffOnDate(
  guardProfileId: mongoose.Types.ObjectId,
  date: Date
): Promise<boolean> {
  const year = moment.utc(date).year();
  const dayKey = utcCalendarDayKey(date);

  const plan = await WeekoffPlan.findOne({ guard: guardProfileId, year })
    .select("weekoffDates")
    .lean();

  if (!plan?.weekoffDates?.length) return false;

  return plan.weekoffDates.some((wd) => utcCalendarDayKey(new Date(wd)) === dayKey);
}

/** Resolves User id → Guard profile, then weekoff plan. */
export async function isGuardUserWeekoffOnDate(
  guardUserId: mongoose.Types.ObjectId | mongoose.Schema.Types.ObjectId | string,
  date: Date
): Promise<boolean> {
  const userObjectId =
    typeof guardUserId === "string"
      ? new mongoose.Types.ObjectId(guardUserId)
      : new mongoose.Types.ObjectId(String(guardUserId));
  const guardDoc = await Guard.findOne({ user: userObjectId }, { _id: 1 }).lean();
  if (!guardDoc?._id) return false;
  return isGuardProfileWeekoffOnDate(guardDoc._id, date);
}
