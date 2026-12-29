import { describe, expect, it } from "vitest";

import { textLangOf } from "../legal";
import { passCodeOf, passState, passZone, toPublicPass, zoneOffset, zonePlace } from "../visitor-pass";

const reply = {
  visitor: {
    _id: "67c8a0000000000000000001",
    visitorPassId: "VS-261229-A1B2C3",
    name: "Khalid Al-Mutairi",
    email: "khalid@example.com",
    mobile: "96550001111",
    purpose: 2,
    checkIn: "2026-12-29T06:00:00.000Z",
    checkOut: "2026-12-29T14:00:00.000Z",
    hasVehicle: true,
    vehicles: [{ vehicleNo: "12-34567", vehicleImage: { fileUrl: "practice/vehicle-1.svg" } }],
    site: { _id: "67c8a0000000000000000002", name: "Avenues Mall", email: "site@example.com", mobile: "96551112222" },
  },
};

describe("pass number", () => {
  it("takes a record id or a pass number, and nothing else", () => {
    expect(passCodeOf("67C8A0000000000000000001")).toBe("67c8a0000000000000000001");
    expect(passCodeOf("vs-261229-a1b2c3")).toBe("VS-261229-A1B2C3");
    expect(passCodeOf("VS-261229-A1B2C3")).toBe("VS-261229-A1B2C3");
    expect(passCodeOf("VS-2612%2029")).toBeNull();
    expect(passCodeOf("hello")).toBeNull();
    expect(passCodeOf("abcdefghijkl")).toBeNull();
    expect(passCodeOf("%E0%A4%A")).toBeNull();
    expect(passCodeOf("<script>")).toBeNull();
    expect(passCodeOf("")).toBeNull();
  });
});

describe("public pass", () => {
  it("keeps what the gate needs and drops the visitor's and the site's contact details", () => {
    const pass = toPublicPass(reply, "https://files.example.com");
    expect(pass).toMatchObject({
      code: "VS-261229-A1B2C3",
      passNumber: "VS-261229-A1B2C3",
      name: "Khalid Al-Mutairi",
      site: "Avenues Mall",
      purpose: "meeting",
      zone: "Asia/Kuwait",
    });
    expect(pass?.vehicles).toEqual([{ number: "12-34567", photo: "https://files.example.com/practice/vehicle-1.svg" }]);
    const text = JSON.stringify(pass);
    for (const secret of ["khalid@example.com", "96550001111", "site@example.com", "96551112222"]) expect(text).not.toContain(secret);
  });

  it("uses the record id when an old visitor has no pass number, and nothing when there is no visitor", () => {
    const old = { ...reply.visitor, visitorPassId: undefined };
    expect(toPublicPass({ visitor: old }, "")?.code).toBe("67c8a0000000000000000001");
    expect(toPublicPass({}, "")).toBeNull();
    expect(toPublicPass(null, "")).toBeNull();
  });

  it("is active until check-out has passed", () => {
    const now = Date.parse("2026-12-29T10:00:00.000Z");
    expect(passState({ checkOut: "" }, now)).toBe("active");
    expect(passState({ checkOut: "2026-12-29T14:00:00.000Z" }, now)).toBe("active");
    expect(passState({ checkOut: "2026-12-29T09:59:59.000Z" }, now)).toBe("expired");
  });

  it("shows the times in the reply's zone when it gives one, else Kuwait", () => {
    expect(passZone(reply.visitor)).toBe("Asia/Kuwait");
    expect(passZone({ site: { attendanceTimezone: "Asia/Dubai" } })).toBe("Asia/Dubai");
    expect(passZone({ timezone: "Not/AZone" })).toBe("Asia/Kuwait");
    expect(zoneOffset("Asia/Kuwait")).toBe("GMT+3");
    expect(zonePlace("America/New_York")).toBe("New York");
  });
});

describe("legal text language", () => {
  it("is Hindi in the English page or Urdu in the Arabic page only when the proxy says so", () => {
    expect(textLangOf("hi", "en")).toBe("hi");
    expect(textLangOf(["ur"], "ar")).toBe("ur");
    expect(textLangOf(undefined, "ar")).toBe("ar");
    expect(textLangOf("fr", "en")).toBe("en");
    expect(textLangOf("ur", "en")).toBe("en");
    expect(textLangOf("hi", "ar")).toBe("ar");
  });
});
