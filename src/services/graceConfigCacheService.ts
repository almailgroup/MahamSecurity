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

export async function getCompanyGraceVersion(companyId: string): Promise<string> {
  try {
    const versionKey = `grace:ver:${companyId}`;
    let version = await redisClient.get(versionKey);
    if (!version) {
      version = "1";
      await redisClient.set(versionKey, version);
    }
    return version;
  } catch (error) {
    console.warn("Redis error getting company grace version:", error);
    return "1";
  }
}

export async function invalidateCompanyGraceCache(companyId: string): Promise<void> {
  try {
    const versionKey = `grace:ver:${companyId}`;
    await redisClient.incr(versionKey);
  } catch (error) {
    console.warn("Redis error invalidating company grace cache:", error);
  }
}

export async function getCachedGraceConfig(
  companyId: string,
  guardId?: string | null,
  siteManagmentId?: string | null
): Promise<EffectiveGracePolicy | null> {
  try {
    const version = await getCompanyGraceVersion(companyId);
    const key = `grace:c:${companyId}:v:${version}:g:${guardId || "all"}:s:${siteManagmentId || "all"}`;
    const raw = await redisClient.get(key);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.lateCheckInTime === "number") {
      parsed.resolvedAt = new Date(parsed.resolvedAt);
      return parsed;
    }
    return null;
  } catch (error) {
    console.warn("Redis error getting cached grace config:", error);
    return null;
  }
}

export async function setCachedGraceConfig(
  companyId: string,
  guardId: string | null | undefined,
  siteManagmentId: string | null | undefined,
  data: EffectiveGracePolicy
): Promise<void> {
  try {
    const version = await getCompanyGraceVersion(companyId);
    const key = `grace:c:${companyId}:v:${version}:g:${guardId || "all"}:s:${siteManagmentId || "all"}`;
    await redisClient.set(key, JSON.stringify(data), "EX", CACHE_TTL_SECONDS);
  } catch (error) {
    console.warn("Redis error setting cached grace config:", error);
  }
}
