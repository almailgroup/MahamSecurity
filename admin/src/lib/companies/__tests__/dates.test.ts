import { describe, expect, it } from "vitest";

import {
  canRenew,
  daysBetween,
  isAfterToday,
  nextDay,
  packageState,
  safeZone,
  ymdInZone,
  zonedMidnightIso,
} from "../dates";

const KUWAIT = "Asia/Kuwait";

describe("package dates", () => {
  it("reads the day in the company's time zone", () => {
    // 22:30 UTC on 31 Dec is already 1 Jan in Kuwait.
    expect(ymdInZone("2026-12-31T22:30:00Z", KUWAIT)).toBe("2027-01-01");
    expect(ymdInZone("2026-12-31T22:30:00Z", "UTC")).toBe("2026-12-31");
    expect(ymdInZone("", KUWAIT)).toBe("");
    expect(ymdInZone("not a date", KUWAIT)).toBe("");
  });

  it("sends the chosen day as midnight in the company's zone", () => {
    expect(zonedMidnightIso("2027-01-01", KUWAIT)).toBe("2026-12-31T21:00:00.000Z");
    expect(zonedMidnightIso("2027-01-01", "UTC")).toBe("2027-01-01T00:00:00.000Z");
    // Daylight saving: New York is UTC-4 in July, UTC-5 in January.
    expect(zonedMidnightIso("2027-07-01", "America/New_York")).toBe("2027-07-01T04:00:00.000Z");
    expect(zonedMidnightIso("2027-01-15", "America/New_York")).toBe("2027-01-15T05:00:00.000Z");
    expect(zonedMidnightIso("2027-02-30", KUWAIT)).toBe("");
  });

  it("round-trips: the day sent is the day shown", () => {
    for (const zone of [KUWAIT, "Asia/Kolkata", "Europe/London", "America/Los_Angeles", "Pacific/Auckland"]) {
      expect(ymdInZone(zonedMidnightIso("2027-03-28", zone), zone)).toBe("2027-03-28");
    }
  });

  it("falls back to Kuwait for unknown zones", () => {
    expect(safeZone("Mars/Base")).toBe(KUWAIT);
    expect(safeZone(null)).toBe(KUWAIT);
    expect(safeZone("Asia/Dubai")).toBe("Asia/Dubai");
  });

  it("counts days and the next day", () => {
    expect(daysBetween("2026-12-16", "2027-01-01")).toBe(16);
    expect(nextDay("2026-12-31")).toBe("2027-01-01");
  });

  it("says where a package stands", () => {
    const now = new Date("2026-12-16T09:00:00Z"); // 12:00 in Kuwait
    expect(packageState(zonedMidnightIso("2027-03-01", KUWAIT), KUWAIT, now)).toEqual({
      kind: "ok",
      day: "2027-03-01",
      daysLeft: 75,
    });
    expect(packageState(zonedMidnightIso("2026-12-30", KUWAIT), KUWAIT, now)).toEqual({
      kind: "soon",
      day: "2026-12-30",
      daysLeft: 14,
    });
    expect(packageState(zonedMidnightIso("2026-12-16", KUWAIT), KUWAIT, now)).toEqual({
      kind: "today",
      day: "2026-12-16",
    });
    expect(packageState(zonedMidnightIso("2026-12-10", KUWAIT), KUWAIT, now)).toEqual({
      kind: "ended",
      day: "2026-12-10",
      daysAgo: 6,
    });
    expect(packageState(null, KUWAIT, now)).toEqual({ kind: "none" });
  });

  it("allows renewing only after the end instant, like the server", () => {
    const end = "2026-12-16T21:00:00.000Z";
    expect(canRenew(end, new Date("2026-12-16T20:59:59Z"))).toBe(false);
    expect(canRenew(end, new Date("2026-12-16T21:00:01Z"))).toBe(true);
    expect(canRenew(null)).toBe(true);
  });

  it("checks 'after today' in the zone", () => {
    const now = new Date("2026-12-16T22:00:00Z"); // already 17 Dec in Kuwait
    expect(isAfterToday("2026-12-17", KUWAIT, now)).toBe(false);
    expect(isAfterToday("2026-12-18", KUWAIT, now)).toBe(true);
    expect(isAfterToday("2026-12-17", "UTC", now)).toBe(true);
    expect(isAfterToday("nonsense", KUWAIT, now)).toBe(false);
  });
});
