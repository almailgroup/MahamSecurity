import moment from "moment-timezone";
import mongoose, { PipelineStage } from "mongoose";
import { Guard } from "../../models/guardModel";
import { SiteSupervisor } from "../../models/siteSupervisorModel";
import { User } from "../../models/userModel";
import { UserType } from "../enum";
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

/**
 * Site Supervisor profile document _id (SiteSupervisor collection), not User id.
 */
export async function isSiteSupervisorProfileWeekoffOnDate(
  siteSupervisorProfileId: mongoose.Types.ObjectId,
  date: Date,
  timeZone?: string
): Promise<boolean> {
  const ssDoc = await SiteSupervisor.findById(siteSupervisorProfileId).select("weekOffDays").lean();
  if (!ssDoc) return false;
  return isWeekOffOnDate(ssDoc.weekOffDays, date, timeZone);
}

/**
 * Resolves User id → Guard or SiteSupervisor profile weekOffDays by userType.
 * Falls back to Guard then SiteSupervisor when userType is unknown.
 */
export async function isGuardUserWeekoffOnDate(
  guardUserId: mongoose.Types.ObjectId | mongoose.Schema.Types.ObjectId | string,
  date: Date,
  timeZone?: string
): Promise<boolean> {
  const userObjectId =
    typeof guardUserId === "string"
      ? new mongoose.Types.ObjectId(guardUserId)
      : new mongoose.Types.ObjectId(String(guardUserId));

  const user = await User.findById(userObjectId).select("userType").lean<{ userType?: number }>();
  const userType = user?.userType;

  if (userType === UserType.SITE_SUPERVISOR) {
    const ssDoc = await SiteSupervisor.findOne({ user: userObjectId }, { weekOffDays: 1 }).lean();
    if (!ssDoc) return false;
    return isWeekOffOnDate(ssDoc.weekOffDays, date, timeZone);
  }

  if (userType === UserType.GUARD) {
    const guardDoc = await Guard.findOne({ user: userObjectId }, { weekOffDays: 1 }).lean();
    if (!guardDoc) return false;
    return isWeekOffOnDate(guardDoc.weekOffDays, date, timeZone);
  }

  // Legacy / unknown: try Guard first, then Site Supervisor
  const guardDoc = await Guard.findOne({ user: userObjectId }, { weekOffDays: 1 }).lean();
  if (guardDoc) return isWeekOffOnDate(guardDoc.weekOffDays, date, timeZone);
  const ssDoc = await SiteSupervisor.findOne({ user: userObjectId }, { weekOffDays: 1 }).lean();
  if (!ssDoc) return false;
  return isWeekOffOnDate(ssDoc.weekOffDays, date, timeZone);
}

/** MongoDB $dayOfWeek is 1=Sun…7=Sat; weekOffDays uses 0=Sun…6=Sat (Guard or Site Supervisor profile). */
export function buildIsWeekOffDateFromGuardStage(timeZone: string): PipelineStage {
  return {
    $addFields: {
      isWeekoffDate: {
        $in: [
          { $subtract: [{ $dayOfWeek: { date: "$date", timezone: timeZone } }, 1] },
          {
            $ifNull: [
              "$guardUser.weekOffDays",
              { $ifNull: ["$siteSupervisorUser.weekOffDays", []] },
            ],
          },
        ],
      },
    },
  };
}
