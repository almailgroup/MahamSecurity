import moment from "moment-timezone";
import mongoose, { PipelineStage } from "mongoose";
import { Guard } from "../../models/guardModel";
import { normalizeWeekOffDays } from "./weekOffDaysHelper";

/** 0=Sun … 6=Sat — same convention as guard.weekOffDays and leave apply validation. */
export function isWeekOffOnDate(
  weekOffDays: number[] | null | undefined,
  date: Date,
  timeZone?: string
): boolean {
  const normalized = normalizeWeekOffDays(weekOffDays);
  if (!normalized.length) return false;

  const zone = timeZone && moment.tz.zone(timeZone) ? timeZone : "UTC";
  const dayOfWeek = moment.tz(moment(date).valueOf(), zone).day();
  return normalized.includes(dayOfWeek);
}

/**
 * Guard profile document _id (Guard collection), not User id.
 * Uses guard.weekOffDays (0=Sun … 6=Sat) in company attendance timezone when provided.
 */
export async function isGuardProfileWeekoffOnDate(
  guardProfileId: mongoose.Types.ObjectId,
  date: Date,
  timeZone?: string
): Promise<boolean> {
  const guardDoc = await Guard.findById(guardProfileId).select("weekOffDays").lean();
  if (!guardDoc) return false;
  return isWeekOffOnDate(guardDoc.weekOffDays, date, timeZone);
}

/** Resolves User id → Guard profile weekOffDays. */
export async function isGuardUserWeekoffOnDate(
  guardUserId: mongoose.Types.ObjectId | mongoose.Schema.Types.ObjectId | string,
  date: Date,
  timeZone?: string
): Promise<boolean> {
  const userObjectId =
    typeof guardUserId === "string"
      ? new mongoose.Types.ObjectId(guardUserId)
      : new mongoose.Types.ObjectId(String(guardUserId));
  const guardDoc = await Guard.findOne({ user: userObjectId }, { weekOffDays: 1 }).lean();
  if (!guardDoc) return false;
  return isWeekOffOnDate(guardDoc.weekOffDays, date, timeZone);
}

/** MongoDB $dayOfWeek is 1=Sun…7=Sat; guard.weekOffDays uses 0=Sun…6=Sat. */
export function buildIsWeekOffDateFromGuardStage(timeZone: string): PipelineStage {
  return {
    $addFields: {
      isWeekoffDate: {
        $in: [
          { $subtract: [{ $dayOfWeek: { date: "$date", timezone: timeZone } }, 1] },
          { $ifNull: ["$guardUser.weekOffDays", []] },
        ],
      },
    },
  };
}
