import mongoose from "mongoose";
import { Shifting } from "../../models/shiftingModel";

/**
 * Same-site shift with identical start and end time.
 * Partial overlaps (e.g. 09:00–11:00 and 10:00–12:00) are allowed.
 * Same shift name on the same site is allowed.
 */
export async function findOverlappingShift(params: {
  siteManagementId: string | mongoose.Types.ObjectId;
  startTime: string;
  endTime: string;
  excludeId?: string | mongoose.Types.ObjectId;
}): Promise<{
  _id: mongoose.Types.ObjectId;
  shiftName?: string;
  startTime: string;
  endTime: string;
} | null> {
  const query: Record<string, unknown> = {
    siteManagementId: params.siteManagementId,
    startTime: params.startTime,
    endTime: params.endTime,
    isDeleted: 0,
  };
  if (params.excludeId) {
    query._id = { $ne: params.excludeId };
  }

  const match = await Shifting.findOne(query)
    .select("_id shiftName startTime endTime")
    .lean();

  return (match as any) || null;
}
