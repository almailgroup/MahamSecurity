/**
 * Map legacy / alternate IANA ids to the canonical name both web and Flutter should store.
 * Asia/Calcutta and Asia/Kolkata are the same zone; Flutter packages use Asia/Kolkata.
 */
const TIMEZONE_ALIASES: Record<string, string> = {
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Asia/Rangoon": "Asia/Yangon",
  "Europe/Kiev": "Europe/Kyiv",
  "US/Eastern": "America/New_York",
  "US/Central": "America/Chicago",
  "US/Mountain": "America/Denver",
  "US/Pacific": "America/Los_Angeles",
  "US/Alaska": "America/Anchorage",
  "US/Hawaii": "Pacific/Honolulu",
};

/**
 * Normalize a timezone string for storage and API responses.
 * Invalid / empty values fall back to UTC when `fallbackUtc` is true (default).
 */
export function canonicalizeTimezone(
  timezone: string | null | undefined,
  options?: { fallbackUtc?: boolean }
): string {
  const fallbackUtc = options?.fallbackUtc !== false;
  const raw = typeof timezone === "string" ? timezone.trim() : "";
  if (!raw) return fallbackUtc ? "UTC" : "";

  const mapped = TIMEZONE_ALIASES[raw] || raw;
  return mapped;
}
