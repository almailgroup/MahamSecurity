/** Attendance time zones: the Gulf first, then every zone the browser knows, then UTC. */

export const GULF_ZONES = [
  "Asia/Kuwait",
  "Asia/Riyadh",
  "Asia/Dubai",
  "Asia/Qatar",
  "Asia/Bahrain",
  "Asia/Muscat",
] as const;

function allZones(): string[] {
  try {
    return Intl.supportedValuesOf("timeZone");
  } catch {
    return [];
  }
}

/** "GMT+3" for a zone, or "" when the runtime cannot say. */
export function zoneOffsetLabel(zone: string, intlLocale = "en-GB", at: Date = new Date()): string {
  try {
    const part = new Intl.DateTimeFormat(intlLocale, {
      timeZone: zone,
      timeZoneName: "shortOffset",
    })
      .formatToParts(at)
      .find((entry) => entry.type === "timeZoneName");
    return part?.value ?? "";
  } catch {
    return "";
  }
}

export function zoneLabel(zone: string, intlLocale = "en-GB"): string {
  const offset = zoneOffsetLabel(zone, intlLocale);
  return offset ? `${zone} (${offset})` : zone;
}

export function timezoneOptions(intlLocale = "en-GB", current?: string): { value: string; label: string }[] {
  const rest = allZones().filter((zone) => !(GULF_ZONES as readonly string[]).includes(zone) && zone !== "UTC");
  const zones = [...GULF_ZONES, ...rest, "UTC"];
  if (current && !zones.includes(current)) zones.unshift(current);
  return zones.map((zone) => ({
    value: zone,
    label: zoneLabel(zone, intlLocale),
  }));
}
