import { describe, expect, it } from "vitest";

import { dayLabel, manualLabel, peerLabel, scheduleLabel } from "../labels";
import { formatClock, formatDays, formatDayTime, formatPenalty, hhmmInZone, htmlLang, mapHref, shiftHours, splitMinutes } from "../format";

describe("times and days", () => {
  it("shows clock times like 10:00 PM with Latin digits in Arabic too", () => {
    expect(formatClock("22:00", "en-GB").toLowerCase()).toMatch(/^10:00\s?pm$/);
    expect(formatClock("bad", "en-GB")).toBe("");
    expect(shiftHours("22:00", "06:00", "en-GB").toLowerCase()).toMatch(/10:00\s?pm – 6:00\s?am/);
    expect(formatClock("09:30", "ar-u-nu-latn")).toMatch(/9:30/);
  });

  it("shows instants in the company's zone", () => {
    // 19:00 UTC is 10:00 PM in Kuwait.
    expect(formatDayTime("2026-12-08T19:00:00.000Z", "en-GB", "Asia/Kuwait").toLowerCase()).toMatch(/^8\sdec\s2026, 10:00\s?pm$/);
    expect(hhmmInZone("2026-12-08T19:00:00.000Z", "Asia/Kuwait")).toBe("22:00");
    expect(formatDays("2026-12-08", "2026-12-08", "en-GB")).toBe("8 Dec 2026");
    expect(formatDays("2026-12-08", "2026-12-12", "en-GB")).toBe("8\u00a0Dec\u00a02026 – 12\u00a0Dec\u00a02026");
  });

  it("shows penalties with the dinar's 3 decimals", () => {
    expect(formatPenalty(5.25, "en-GB")).toBe("KWD 5.250");
    expect(formatPenalty(null, "en-GB")).toBe("");
    expect(splitMinutes(485)).toEqual({ hours: 8, minutes: 5 });
    expect(mapHref(29.3417, 47.9812)).toBe("https://www.openstreetmap.org/?mlat=29.341700&mlon=47.981200#map=18/29.341700/47.981200");
  });
});

describe("status words", () => {
  it("names each status with a colour", () => {
    expect(scheduleLabel("cancelled").tone).not.toBe(scheduleLabel("running").tone);
    expect(manualLabel(2).key).not.toBe(manualLabel(3).key);
    expect(peerLabel(1).key).not.toBe(peerLabel(2).key);
    expect(dayLabel(5, false).key).toBe(dayLabel(1, true).key);
  });
});

describe("Arabic ranges", () => {
  it("isolates each time so right-to-left ordering keeps them apart", () => {
    const text = shiftHours("22:00", "06:00", "ar-u-nu-latn");
    expect(text).toBe("\u206810:00\u00a0م\u2069 – \u20686:00\u00a0ص\u2069");
    expect(formatDays("2026-12-08", "2026-12-12", "ar-u-nu-latn")).toBe("\u20688\u00a0ديسمبر\u00a02026\u2069 – \u206812\u00a0ديسمبر\u00a02026\u2069");
    expect(formatDayTime("2026-12-08T19:00:00.000Z", "ar-u-nu-latn", "Asia/Kuwait")).toBe("\u20688\u00a0ديسمبر\u00a02026\u2069، \u206810:00\u00a0م\u2069");
  });
});

describe("htmlLang", () => {
  it("reads the direction from the first letter", () => {
    expect(htmlLang("<p>Badges are returned at the gate.</p>")).toBe("en");
    expect(htmlLang("<p>2. تسليم المفاتيح</p>")).toBe("ar");
    expect(htmlLang("")).toBe("en");
  });
});
