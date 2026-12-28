import { describe, expect, it } from "vitest";

import { commonBody, commonGroupSchema, employeeSettingsSchema, shownValue, toCommonSettings } from "../common";
import { companyProfileBody, companyProfileSchema, LOGO_KEY, toCompanyProfile } from "../company-profile";
import { firstOpenDay, holidaySchema, readYear, toHolidays, yearChoices } from "../holidays";
import { durationParts, inRange, numberOf, wholeNumber } from "../numbers";
import { defaultsFrom, overrideFrom, selfieBody, selfieDefaultsSchema, selfieOverrideSchema, siteIsOn, toSelfieSettings } from "../selfie";

const KUWAIT = "67c270000000000000000001";
const SITE_A = "67b300000000000000000002";
const SITE_B = "67b300000000000000000003";

describe("numbers", () => {
  it("checks whole numbers against a range and names the range when out of it", () => {
    const box = wholeNumber({ min: 5, max: 120, rangeKey: "setup.ranges.m5to120" });
    expect(box.safeParse(" 30 ").success).toBe(true);
    expect(box.safeParse("").error?.issues[0]?.message).toBe("setup.errors.required");
    expect(box.safeParse("2.5").error?.issues[0]?.message).toBe("setup.errors.whole");
    expect(box.safeParse("-1").error?.issues[0]?.message).toBe("setup.errors.whole");
    expect(box.safeParse("121").error?.issues[0]?.message).toBe("setup.ranges.m5to120");
    expect(numberOf(" 7 ")).toBe(7);
    expect(numberOf("")).toBeNull();
    expect(inRange(3, { min: 5, max: 10 })).toBeNull();
    expect(inRange(5, { min: 5, max: 10 })).toBe(5);
  });

  it("reads minutes as days, hours and minutes", () => {
    expect(durationParts(2880)).toEqual({ days: 2, hours: 0, minutes: 0 });
    expect(durationParts(90)).toEqual({ days: 0, hours: 1, minutes: 30 });
    expect(durationParts(0)).toEqual({ days: 0, hours: 0, minutes: 0 });
  });
});

describe("company profile", () => {
  const stored = toCompanyProfile({
    companyName: "Al Bayan Security Services",
    address: { fullAddress: "Al Hamra Tower", street: "Abdullah Al Ahmad Street", city: "Sharq", zipCode: "15463" },
    countryId: KUWAIT,
    stateId: "not-an-id",
    clientNumberPrefix: "ABS",
    attendanceTimezone: "Asia/Kuwait",
  });

  it("reads the stored settings", () => {
    expect(stored).toMatchObject({ companyName: "Al Bayan Security Services", address: "Al Hamra Tower", street: "Abdullah Al Ahmad Street", zipcode: "15463", countryId: KUWAIT, stateId: "", zone: "Asia/Kuwait" });
  });

  it("checks the form like the server and sends the stored street and prefix back", () => {
    const values = { companyName: " Al Bayan ", address: "Tower 1", countryId: KUWAIT, stateId: "", cityId: "", zipcode: "15463", zone: "Asia/Kuwait" };
    expect(companyProfileSchema.safeParse(values).success).toBe(true);
    expect(companyProfileSchema.safeParse({ ...values, zipcode: "12" }).error?.issues[0]?.message).toBe("setup.profile.errors.zipLength");
    expect(companyProfileSchema.safeParse({ ...values, zipcode: "12#45" }).error?.issues[0]?.message).toBe("setup.profile.errors.zipCharacters");
    expect(companyProfileSchema.safeParse({ ...values, countryId: "" }).error?.issues[0]?.message).toBe("setup.profile.errors.country");
    const body = companyProfileBody(values, { country: "Kuwait", state: "", city: "" }, stored, "logo/1_abc.svg");
    expect(body).toMatchObject({ companyName: "Al Bayan", street: "Abdullah Al Ahmad Street", clientNumberPrefix: "ABS", logo: "logo/1_abc.svg", attendanceTimezone: "Asia/Kuwait", stateId: "" });
    expect(LOGO_KEY.test("logo/1_abc.svg")).toBe(true);
    expect(LOGO_KEY.test("../profile/x.svg")).toBe(false);
  });
});

describe("common settings", () => {
  const current = toCommonSettings([
    { type: 1, earlyCheckInTime: 30, supportTicketReminderInterval: 3000, supportTicketEscalationInterval: 2000, incidentReminderMinutes: 5, guardAssetReturnEnabled: true },
  ]);

  it("drops stored values the server would refuse and shows the defaults instead", () => {
    expect(current.values.earlyCheckInTime).toBe(30);
    expect(current.values.incidentReminderMinutes).toBeNull();
    expect(shownValue(current, "incidentReminderMinutes")).toBe(1440);
    expect(current.assetReturn).toBe(true);
    expect(current.leavePolicyVisible).toBe(false);
  });

  it("checks a group, including reminder before escalation", () => {
    const schema = commonGroupSchema("attendance");
    expect(schema.safeParse({ earlyCheckInTime: "30", autoCheckoutAfterShiftMinutes: "481" }).error?.issues[0]?.message).toBe("setup.ranges.m5to480");
    const reminders = commonGroupSchema("reminders");
    const values = { leavePendingReminderIntervalMinutes: "60", supportTicketReminderInterval: "100", supportTicketEscalationInterval: "100", complaintReminderMinutes: "10", complaintEscalationMinutes: "20", incidentReminderMinutes: "15", incidentAutoUnassignMinutes: "60" };
    expect(reminders.safeParse(values).error?.issues[0]).toMatchObject({ path: ["supportTicketReminderInterval"], message: "setup.common.errors.ticketOrder" });
    expect(reminders.safeParse({ ...values, supportTicketEscalationInterval: "200" }).success).toBe(true);
  });

  it("sends the stored values with the changes on top, leaving out a stored pair the server would refuse", () => {
    const body = commonBody(current, { earlyCheckInTime: 45 });
    expect(body).toMatchObject({ type: 1, earlyCheckInTime: 45, guardAssetReturnEnabled: true, guardLeavePolicyVisible: false });
    expect(body).not.toHaveProperty("supportTicketReminderInterval");
    expect(body).not.toHaveProperty("incidentReminderMinutes");
    expect(body).not.toHaveProperty("applyTo");
    expect(commonBody(current, { assetReturn: false, applyTo: 1 })).toMatchObject({ guardAssetReturnEnabled: false, applyTo: 1 });
    expect(employeeSettingsSchema.safeParse({ assetReturn: true, leavePolicyVisible: false, applyTo: "all" }).success).toBe(true);
  });
});

describe("selfie reminders", () => {
  const settings = toSelfieSettings({
    companyDefaults: { selfieReminderEnabled: true, selfieReminderCount: 3, selfieActionTimeoutMinutes: 10, selfieWarningUploadMinutes: 15, selfieReminderResendCooldownMinutes: 30 },
    siteOverrides: [
      { siteId: SITE_B, siteName: "Jabriya Clinic Block C", selfieReminderEnabled: true, selfieReminderCount: 5, selfieActionTimeoutMinutes: 5, selfieWarningUploadMinutes: 20, selfieReminderResendCooldownMinutes: 60 },
      { siteId: SITE_A, siteName: "Salmiya Gate Offices", selfieReminderEnabled: false, selfieReminderCount: 0, selfieActionTimeoutMinutes: 15, selfieWarningUploadMinutes: 15, selfieReminderResendCooldownMinutes: 30 },
    ],
    sites: [{ _id: SITE_A, name: "Salmiya Gate Offices" }, { _id: SITE_B, name: "Jabriya Clinic Block C" }],
  });

  it("reads the company's numbers and the sites with their own, by name", () => {
    expect(settings.defaults).toEqual({ enabled: true, values: { count: 3, timeout: 10, warning: 15, cooldown: 30 } });
    expect(settings.overrides.map((entry) => entry.siteName)).toEqual(["Jabriya Clinic Block C", "Salmiya Gate Offices"]);
    expect(siteIsOn(settings.overrides[1]!, settings.defaults)).toBe(false);
    expect(siteIsOn({ enabled: null }, settings.defaults)).toBe(true);
  });

  it("needs every number in range only when reminders are on", () => {
    expect(selfieDefaultsSchema.safeParse({ enabled: true, count: "0", timeout: "10", warning: "15", cooldown: "30" }).error?.issues[0]).toMatchObject({ path: ["count"], message: "setup.ranges.count1to20" });
    expect(selfieDefaultsSchema.safeParse({ enabled: false }).success).toBe(true);
    expect(selfieOverrideSchema.safeParse({ siteId: "", enabled: false }).error?.issues[0]?.message).toBe("setup.selfie.errors.site");
  });

  it("sends everything with one change, and safe numbers for what is off", () => {
    const off = selfieBody(settings, { defaults: defaultsFrom({ enabled: false }, settings.defaults) });
    expect(off).toMatchObject({ selfieReminderEnabled: false, selfieReminderCount: 3, selfieActionTimeoutMinutes: 10 });
    expect((off.siteOverrides as unknown[]).length).toBe(2);
    const added = selfieBody(settings, { site: overrideFrom({ siteId: "67b300000000000000000001", enabled: true, count: "2", timeout: "5", warning: "5", cooldown: "15" }) });
    expect(added.siteOverrides).toHaveLength(3);
    const removed = selfieBody(settings, { removeSite: SITE_A });
    expect((removed.siteOverrides as { siteId: string }[]).map((entry) => entry.siteId)).toEqual([SITE_B]);
    expect(selfieBody(settings, { removeAll: true }).siteOverrides).toEqual([]);
  });
});

describe("holidays", () => {
  it("reads the days in the company's zone, earliest first", () => {
    const rows = toHolidays(
      [
        { _id: "67c720000000000000000002", title: "Liberation Day", date: "2026-02-25T21:00:00.000Z" },
        { _id: "67c720000000000000000001", title: "Kuwait National Day", date: "2026-02-24T21:00:00.000Z" },
      ],
      "Asia/Kuwait",
    );
    expect(rows.map((row) => row.day)).toEqual(["2026-02-25", "2026-02-26"]);
  });

  it("offers five years back and ten ahead, and accepts only those in the address", () => {
    expect(yearChoices(2026)).toHaveLength(16);
    expect(yearChoices(2026)[0]).toBe(2021);
    expect(readYear({ year: "2030" }, 2026)).toBe(2030);
    expect(readYear({ year: "1990" }, 2026)).toBe(2026);
  });

  it("refuses today and earlier, and titles with other characters", () => {
    const schema = holidaySchema("2026-12-28");
    expect(schema.safeParse({ title: "Isra and Miraj", day: "2026-12-29" }).success).toBe(true);
    expect(schema.safeParse({ title: "Isra and Miraj", day: "2026-12-28" }).error?.issues[0]?.message).toBe("setup.holidays.errors.future");
    expect(schema.safeParse({ title: "Year-end", day: "2026-12-29" }).error?.issues[0]?.message).toBe("setup.holidays.errors.titleCharacters");
    expect(schema.safeParse({ title: "عيد الفطر", day: "2026-12-29" }).success).toBe(true);
    expect(firstOpenDay("2026-12-31")).toBe("2027-01-01");
  });
});
