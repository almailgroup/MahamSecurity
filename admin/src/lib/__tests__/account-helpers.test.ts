import { describe, expect, it } from "vitest";

import { thumbnailKey, toSessionUser } from "@/server/session/user";

import { cleanCode, isCode } from "../codes";
import { toMenuCounts } from "../menu-counts";
import { checkPasswordRules, meetsPasswordRules } from "../password-rules";
import { changePasswordSchema, newPasswordSchema } from "../password-schema";
import { formatMobile, maskContact, splitMobile } from "../phone";

const issuesOf = (result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  Object.fromEntries((result.error?.issues ?? []).map((issue) => [issue.path.join("."), issue.message]));

describe("password rules (the backend's: 8–20 with lower, upper, digit, special)", () => {
  it.each([
    ["Secret@123", true],
    ["secret@123", false],
    ["SECRET@123", false],
    ["Secret@abc", false],
    ["Secret1234", false],
    ["Se@1", false],
    ["Secret@123456789012345", false],
  ])("%s → %s", (value, expected) => {
    expect(meetsPasswordRules(value)).toBe(expected);
  });

  it("reports each rule for the live checklist", () => {
    expect(checkPasswordRules("abc")).toEqual({ length: false, lower: true, upper: false, digit: false, special: false });
  });
});

describe("password forms", () => {
  it("asks for a matching confirmation", () => {
    const result = newPasswordSchema.safeParse({ newPassword: "Secret@456", confirmPassword: "Secret@457" });
    expect(issuesOf(result)).toEqual({ confirmPassword: "password.errors.mismatch" });
  });

  it("names every empty field", () => {
    const result = newPasswordSchema.safeParse({ newPassword: "", confirmPassword: "" });
    expect(issuesOf(result)).toMatchObject({
      newPassword: "password.errors.newRequired",
      confirmPassword: "password.errors.confirmRequired",
    });
  });

  it("refuses a new password equal to the current one", () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: "Secret@123",
      newPassword: "Secret@123",
      confirmPassword: "Secret@123",
    });
    expect(issuesOf(result)).toEqual({ newPassword: "password.errors.sameAsCurrent" });
  });

  it("accepts a good change", () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: "Secret@123",
      newPassword: "Secret@456",
      confirmPassword: "Secret@456",
    });
    expect(result.success).toBe(true);
  });
});

describe("codes", () => {
  it("keeps digits only, also Arabic-Indic and Persian ones", () => {
    expect(cleanCode("١٢٣ ۴۵۶", 6)).toBe("123456");
    expect(cleanCode("12-34-56-78", 4)).toBe("1234");
  });

  it("checks the exact length", () => {
    expect(isCode("1111", 4)).toBe(true);
    expect(isCode("111", 4)).toBe(false);
    expect(isCode("123456", 6)).toBe(true);
    expect(isCode(123456, 6)).toBe(false);
  });
});

describe("mobile numbers in the backend's format", () => {
  it("formats and splits `+965 50001234`", () => {
    expect(formatMobile("965", "5000 1234")).toBe("+965 50001234");
    expect(splitMobile("+965 50001234")).toEqual({ dial: "965", digits: "50001234" });
    expect(splitMobile("50001234")).toEqual({ dial: "965", digits: "50001234" });
  });

  it("masks contacts shown on the code step", () => {
    expect(maskContact("fahad.admin@example.com")).toBe("f•••@example.com");
    expect(maskContact("+965 50001234")).toBe("+965 •••• 1234");
  });
});

describe("backend data", () => {
  it("keeps the small session summary of a signed-in user", () => {
    expect(
      toSessionUser({
        _id: "65f0a1b2c3d4e5f607182902",
        name: "Noura Al-Sabah",
        email: "noura.subadmin@example.com",
        mobile: "+965 60004321",
        profileImage: "",
        userType: 2,
        roleId: "66a1b2c3d4e5f60718293a01",
        google2faStatus: 2,
      }),
    ).toEqual({
      id: "65f0a1b2c3d4e5f607182902",
      name: "Noura Al-Sabah",
      email: "noura.subadmin@example.com",
      mobile: "+965 60004321",
      photo: "",
      userType: 2,
      roleId: "66a1b2c3d4e5f60718293a01",
      twoFactor: false,
    });
  });

  it("finds the backend's thumbnail for a photo key", () => {
    expect(thumbnailKey("profile/1700_ab12.png")).toBe("profile/thumbnail/1700_ab12.webp");
    expect(thumbnailKey("https://cdn.example.com/x.png")).toBeNull();
    expect(thumbnailKey("")).toBeNull();
  });

  it("turns the summary into menu badges", () => {
    expect(toMenuCounts({ pendingAccountDeleteRequests: 6, pendingAdminSupportTickets: 3 })).toEqual({
      deleteRequests: 6,
      support: 3,
    });
    expect(toMenuCounts({ pendingAccountDeleteRequests: "7", pendingAdminSupportTickets: -1 })).toEqual({
      deleteRequests: 0,
      support: 0,
    });
    expect(toMenuCounts(null)).toEqual({ deleteRequests: 0, support: 0 });
  });
});
