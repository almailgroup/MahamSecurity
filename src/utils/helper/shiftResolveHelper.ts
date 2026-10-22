import { Types } from "mongoose";
import { Shifting } from "../../models/shiftingModel";

const normalizeTime = (time: string): string => {
  const trimmed = String(time || "").trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return trimmed;
  const hours = match[1].padStart(2, "0");
  const minutes = match[2];
  return `${hours}:${minutes}`;
};

/**
 * Find an active shift for the site with exact times, or create Custom HH:mm-HH:mm.
 * Never mutates existing Morning/Afternoon/Evening rows.
 */
export async function resolveShiftForTimes(params: {
  companyId: string | Types.ObjectId;
  siteManagementId: string | Types.ObjectId;
  createdBy: string | Types.ObjectId;
  startTime: string;
  endTime: string;
}): Promise<Types.ObjectId> {
  const startTime = normalizeTime(params.startTime);
  const endTime = normalizeTime(params.endTime);
  const siteManagementId = new Types.ObjectId(String(params.siteManagementId));
  const companyId = new Types.ObjectId(String(params.companyId));
  const createdBy = new Types.ObjectId(String(params.createdBy));

  const existing = await Shifting.findOne({
    siteManagementId,
    startTime,
    endTime,
    isDeleted: 0,
    isActive: 1,
  }).select("_id");

  if (existing?._id) {
    return existing._id as Types.ObjectId;
  }

  let shiftName = `Custom ${startTime}-${endTime}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    const nameTaken = await Shifting.findOne({
      siteManagementId,
      shiftName,
      isDeleted: 0,
    }).select("_id");

    if (!nameTaken) {
      const created = await Shifting.create({
        companyId,
        siteManagementId,
        createdBy,
        shiftName,
        startTime,
        endTime,
        isActive: 1,
        isDeleted: 0,
      });
      return created._id as Types.ObjectId;
    }

    shiftName = `Custom ${startTime}-${endTime} (${attempt + 2})`;
  }

  const created = await Shifting.create({
    companyId,
    siteManagementId,
    createdBy,
    shiftName: `Custom ${startTime}-${endTime} ${Date.now()}`,
    startTime,
    endTime,
    isActive: 1,
    isDeleted: 0,
  });
  return created._id as Types.ObjectId;
}
