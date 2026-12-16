import { describe, expect, it } from "vitest";

import { checkValues } from "@/lib/form-check";

import { zonedMidnightIso, ymdInZone } from "../dates";
import { companySchema, packageSchema, renewSchema } from "../schemas";

const tomorrow = () => {
  const today = ymdInZone(new Date(), "Asia/Kuwait");
  return new Date(Date.parse(`${today}T00:00:00Z`) + 86_400_000 * 2).toISOString().slice(0, 10);
};

const valid = {
  cmpName: "Al Noor Security (Kuwait) & Co.",
  name: "فهد المطيري",
  email: "owner@alnoor.example",
  dial: "965",
  mobile: "5000 1234",
  password: "Secret@123",
  packageId: "66b000000000000000000001",
  attendanceTimezone: "Asia/Kuwait",
  expiryDate: tomorrow(),
};

describe("company form", () => {
  const add = companySchema({ mode: "add" });

  it("accepts Arabic names and the server's company name characters", () => {
    const result = checkValues(add, valid);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.mobile).toBe("50001234");
  });

  it("shows every problem at once with the server's limits", () => {
    const result = checkValues(add, {
      cmpName: "1",
      name: "A1",
      email: "x".repeat(95) + "@a.com",
      dial: "965",
      mobile: "12",
      password: "short",
      packageId: "",
      attendanceTimezone: "",
      expiryDate: "",
    });
    expect(result.errors).toEqual({
      cmpName: "companies.form.errors.cmpNameLength",
      name: "companies.form.errors.nameChars",
      email: "companies.form.errors.emailLength",
      mobile: "companies.form.errors.mobileInvalid",
      password: "password.errors.rules",
      packageId: "companies.form.errors.packageRequired",
      attendanceTimezone: "companies.form.errors.timezoneRequired",
      expiryDate: "companies.form.errors.expiryRequired",
    });
  });

  it("rejects a company name without letters and an end day that is not after today", () => {
    const today = ymdInZone(new Date(), "Asia/Kuwait");
    const result = checkValues(add, {
      ...valid,
      cmpName: "1234",
      expiryDate: today,
    });
    expect(result.errors).toMatchObject({
      cmpName: "companies.form.errors.cmpNameChars",
      expiryDate: "companies.form.errors.expiryFuture",
    });
  });

  it("keeps the whole number within 20 characters", () => {
    const result = checkValues(add, {
      ...valid,
      dial: "1264",
      mobile: "123456789012345",
    });
    expect(result.errors).toEqual({
      mobile: "companies.form.errors.mobileLength",
    });
  });

  it("does not ask for the package while it is locked", () => {
    const edit = companySchema({
      mode: "edit",
      packageEditable: false,
      zone: "Asia/Kuwait",
    });
    const { cmpName, name, email, dial, mobile } = valid;
    expect(checkValues(edit, { cmpName, name, email, dial, mobile }).ok).toBe(true);
    const open = companySchema({
      mode: "edit",
      packageEditable: true,
      zone: "Asia/Kuwait",
    });
    expect(checkValues(open, { cmpName, name, email, dial, mobile }).errors).toMatchObject({
      packageId: "companies.form.errors.packageRequired",
      expiryDate: "companies.form.errors.expiryRequired",
    });
  });

  it("renews with a package and a later day", () => {
    const schema = renewSchema("Asia/Kuwait");
    expect(
      checkValues(schema, {
        packageId: valid.packageId,
        expiryDate: valid.expiryDate,
      }).ok,
    ).toBe(true);
    expect(checkValues(schema, { packageId: "", expiryDate: "2020-01-01" }).errors).toEqual({
      packageId: "companies.form.errors.packageRequired",
      expiryDate: "companies.form.errors.expiryFuture",
    });
    expect(zonedMidnightIso(valid.expiryDate, "Asia/Kuwait")).toMatch(/T21:00:00.000Z$/);
  });
});

describe("package form", () => {
  it("accepts dinars with up to 3 decimals and whole limits", () => {
    const result = checkValues(packageSchema, {
      title: " Gold ",
      amount: "25.500",
      guardLimit: "50",
      siteLimit: "5",
    });
    expect(result).toEqual({
      ok: true,
      data: { title: "Gold", amount: 25.5, guardLimit: 50, siteLimit: 5 },
      errors: {},
    });
  });

  it("uses the server's limits", () => {
    expect(
      checkValues(packageSchema, {
        title: "G",
        amount: "0",
        guardLimit: "1.5",
        siteLimit: "0",
      }).errors,
    ).toEqual({
      title: "packages.form.errors.titleLength",
      amount: "packages.form.errors.amountInvalid",
      guardLimit: "packages.form.errors.limitInvalid",
      siteLimit: "packages.form.errors.limitInvalid",
    });
    expect(
      checkValues(packageSchema, {
        title: "x".repeat(51),
        amount: "100000",
        guardLimit: "100000",
        siteLimit: "",
      }).errors,
    ).toEqual({
      title: "packages.form.errors.titleLength",
      amount: "packages.form.errors.amountMax",
      guardLimit: "packages.form.errors.limitInvalid",
      siteLimit: "packages.form.errors.limitRequired",
    });
    expect(
      checkValues(packageSchema, {
        title: "Gold",
        amount: "1.2345",
        guardLimit: "1",
        siteLimit: "1",
      }).errors,
    ).toEqual({
      amount: "packages.form.errors.amountInvalid",
    });
  });
});
