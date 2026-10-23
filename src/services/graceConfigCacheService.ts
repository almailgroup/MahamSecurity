import mongoose, { Model, Schema } from "mongoose";
import redisClient from "../utils/helper/redisHelper";

export interface EffectiveGracePolicy {
  lateCheckInTime: number;
  earlyCheckOutTime: number;
  sourceType: "GUARD" | "GROUP" | "SITE" | "COMPANY" | "DEFAULT";
  sourceId: string | null;
  inherited: boolean;
  policyVersion: number;
  resolvedAt: Date;
}

const CACHE_TTL_SECONDS = 900; // 15 minutes

interface IGraceCacheVersion {
  companyId: mongoose.Types.ObjectId;
  version: number;
}

const graceCacheVersionSchema = new Schema<IGraceCacheVersion>(
  {
    companyId: {
      type: Schema.Types.ObjectId,
      required: true,
      unique: true,
    },
    version: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

const GraceCacheVersion: Model<IGraceCacheVersion> =
  (mongoose.models.GraceCacheVersion as Model<IGraceCacheVersion> | undefined) ||
  mongoose.model<IGraceCacheVersion>("GraceCacheVersion", graceCacheVersionSchema);

/** Companies whose cache must not be trusted until the database version bump succeeds. */
const cacheBypass = new Set<string>();

export async function getCompanyGraceVersion(companyId: string): Promise<string> {
  if (cacheBypass.has(companyId)) {
    throw new Error("Grace cache bypassed until version bump succeeds");
  }
  const doc = await GraceCacheVersion.findOne({ companyId }).select("version").lean();
  return String(doc?.version ?? 0);
}

export async function invalidateCompanyGraceCache(companyId: string): Promise<void> {
  try {
    const updated = await GraceCacheVersion.findOneAndUpdate(
      { companyId },
      { $inc: { version: 1 } },
      { upsert: true, new: true }
    );
    if (!updated) {
      throw new Error("Grace cache version was not updated");
    }
    cacheBypass.delete(companyId);
  } catch (error) {
    cacheBypass.add(companyId);
    console.warn("Failed to bump grace cache version; check-in will read the database:", error);
  }
}

export async function getCachedGraceConfig(
  companyId: string,
  guardId?: string | null,
  siteManagmentId?: string | null,
  assigneeUserType?: number | null
): Promise<EffectiveGracePolicy | null> {
  try {
    const version = await getCompanyGraceVersion(companyId);
    const key = `grace:c:${companyId}:v:${version}:u:${assigneeUserType ?? "all"}:g:${guardId || "all"}:s:${siteManagmentId || "all"}`;
    const raw = await redisClient.get(key);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.lateCheckInTime === "number") {
      parsed.resolvedAt = new Date(parsed.resolvedAt);
      return parsed;
    }
    return null;
  } catch (error) {
    console.warn("Grace cache read skipped:", error);
    return null;
  }
}

export async function setCachedGraceConfig(
  companyId: string,
  guardId: string | null | undefined,
  siteManagmentId: string | null | undefined,
  data: EffectiveGracePolicy,
  assigneeUserType?: number | null
): Promise<void> {
  try {
    const version = await getCompanyGraceVersion(companyId);
    const key = `grace:c:${companyId}:v:${version}:u:${assigneeUserType ?? "all"}:g:${guardId || "all"}:s:${siteManagmentId || "all"}`;
    await redisClient.set(key, JSON.stringify(data), "EX", CACHE_TTL_SECONDS);
  } catch (error) {
    console.warn("Grace cache write skipped:", error);
  }
}
