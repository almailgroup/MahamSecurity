import { Types } from "mongoose";
import { Shifting } from "../../models/shiftingModel";

const STANDARD_SHIFT_NAMES = ["Morning", "Afternoon", "Evening"] as const;

const normalizeTime = (time: string): string => {
  const trimmed = String(time || "").trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return trimmed;
  const hours = match[1].padStart(2, "0");
  const minutes = match[2];
  return `${hours}:${minutes}`;
};

const normalizePreferredShiftName = (name?: string | null): string => {
  const trimmed = String(name || "").trim();
  if (!trimmed) return "";
  const standard = STANDARD_SHIFT_NAMES.find(
    (n) => n.toLowerCase() === trimmed.toLowerCase()
  );
  if (standard) return standard;
  // Never persist a new row as "Custom …" when a theme was intended
  if (/^Custom\b/i.test(trimmed)) return "";
  return trimmed.slice(0, 55);
};

/**
 * Find an active shift for the site with exact times, or create one.
 * Uses preferredShiftName (Morning/Afternoon/Evening) instead of Custom when provided.
 * Never mutates existing Morning/Afternoon/Evening rows.
 */
export async function resolveShiftForTimes(params: {
  companyId: string | Types.ObjectId;
  siteManagementId: string | Types.ObjectId;
  createdBy: string | Types.ObjectId;
  startTime: string;
  endTime: string;
  /** When set (e.g. Morning), new shifts use this name instead of Custom HH:mm-HH:mm */
  preferredShiftName?: string | null;
}): Promise<Types.ObjectId> {
  const startTime = normalizeTime(params.startTime);
  const endTime = normalizeTime(params.endTime);
  const siteManagementId = new Types.ObjectId(String(params.siteManagementId));
  const companyId = new Types.ObjectId(String(params.companyId));
  const createdBy = new Types.ObjectId(String(params.createdBy));
  const preferredName = normalizePreferredShiftName(params.preferredShiftName);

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

  // Prefer selected theme (Morning/Afternoon/Evening); only fall back to Custom when none given
  const shiftName = preferredName || `Custom ${startTime}-${endTime}`;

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
