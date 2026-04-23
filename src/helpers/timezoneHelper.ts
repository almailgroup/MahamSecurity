export interface TimezoneOption {
  name: string;
  value: string;
  offset: number;
}

/**
 * Build timezone list with GMT offset labels and sort by offset.
 * Uses Intl.supportedValuesOf("timeZone") so the browser/runtime provides zones.
 */
export const getTimezonesList = (): TimezoneOption[] => {
  if (typeof Intl === "undefined" || typeof (Intl as any).supportedValuesOf !== "function") {
    return [{ value: "UTC", name: "UTC (GMT+0)", offset: 0 }];
  }

  return Intl.supportedValuesOf("timeZone")
    .map((tz) => {
      const formatter = new Intl.DateTimeFormat("en", {
        timeZone: tz,
        timeZoneName: "shortOffset",
      });
      const offsetStr =
        formatter.formatToParts(new Date()).find((p) => p.type === "timeZoneName")?.value ?? "GMT+0";

      const match = offsetStr.match(/GMT([+-]\d+(?::\d+)?)?/);
      const [h, m] = (match?.[1] ?? "+0")
        .replace("+", "")
        .split(":")
        .map((part) => Number(part));
      const totalMinutes = (h || 0) * 60 + (m || 0);

      return { value: tz, name: `${tz} (${offsetStr})`, offset: totalMinutes };
    })
    .sort((a, b) => a.offset - b.offset);
};

/**
 * Get timezone metadata for a specific IANA name.
 */
export const getTimezoneInfo = (timezone: string) => {
  if (!timezone) {
    return null;
  }

  const formatter = new Intl.DateTimeFormat("en", {
    timeZone: timezone,
    timeZoneName: "shortOffset",
  });
  const offsetStr =
    formatter.formatToParts(new Date()).find((p) => p.type === "timeZoneName")?.value ?? "GMT+0";
  const match = offsetStr.match(/GMT([+-]\d+(?::\d+)?)?/);
  const [h, m] = (match?.[1] ?? "+0")
    .replace("+", "")
    .split(":")
    .map((part) => Number(part));
  const offsetMinutes = (h || 0) * 60 + (m || 0);

  return {
    name: timezone,
    offset: offsetStr,
    offsetMinutes,
  };
};
