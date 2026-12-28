import { describe, expect, it } from "vitest";

import { identityBody, needsCountryCode, parseIdentity } from "../identity";

describe("parseIdentity: the one Email or mobile number field", () => {
  it("reads an email address", () => {
    expect(parseIdentity("  Owner@Example.com ")).toEqual({ ok: true, identity: { type: 2, email: "Owner@Example.com" } });
    expect(parseIdentity("owner@")).toEqual({ ok: false, problem: "email" });
  });

  it("reads a Kuwaiti number without a code as +965", () => {
    expect(parseIdentity("50001234")).toEqual({ ok: true, identity: { type: 1, mobile: "+965 50001234" } });
    expect(parseIdentity("5000 1234")).toEqual({ ok: true, identity: { type: 1, mobile: "+965 50001234" } });
    expect(parseIdentity("٥٠٠٠١٢٣٤")).toEqual({ ok: true, identity: { type: 1, mobile: "+965 50001234" } });
  });

  it("uses the chosen country for a number without a code", () => {
    expect(parseIdentity("501234567", "971")).toEqual({ ok: true, identity: { type: 1, mobile: "+971 501234567" } });
  });

  it("reads +965 and 00965 written in the number", () => {
    expect(parseIdentity("+965 5000 1234")).toEqual({ ok: true, identity: { type: 1, mobile: "+965 50001234" } });
    expect(parseIdentity("+96550001234")).toEqual({ ok: true, identity: { type: 1, mobile: "+965 50001234" } });
    expect(parseIdentity("0096550001234")).toEqual({ ok: true, identity: { type: 1, mobile: "+965 50001234" } });
    expect(parseIdentity("00965 5000-1234")).toEqual({ ok: true, identity: { type: 1, mobile: "+965 50001234" } });
  });

  it("reads other dial codes, longest match first, or as written with a space", () => {
    expect(parseIdentity("+971501234567")).toEqual({ ok: true, identity: { type: 1, mobile: "+971 501234567" } });
    expect(parseIdentity("+919876543210")).toEqual({ ok: true, identity: { type: 1, mobile: "+91 9876543210" } });
    expect(parseIdentity("+44 7911 123456")).toEqual({ ok: true, identity: { type: 1, mobile: "+44 7911123456" } });
    expect(parseIdentity("+999123456789")).toEqual({ ok: false, problem: "country" });
  });

  it("refuses junk with a reason", () => {
    expect(parseIdentity("")).toEqual({ ok: false, problem: "required" });
    expect(parseIdentity("   ")).toEqual({ ok: false, problem: "required" });
    expect(parseIdentity(undefined)).toEqual({ ok: false, problem: "required" });
    expect(parseIdentity("owner")).toEqual({ ok: false, problem: "unreadable" });
    expect(parseIdentity("12")).toEqual({ ok: false, problem: "mobile" });
    expect(parseIdentity("+965 12")).toEqual({ ok: false, problem: "mobile" });
    expect(parseIdentity("5000abcd")).toEqual({ ok: false, problem: "unreadable" });
    expect(parseIdentity("50001234", "")).toEqual({ ok: false, problem: "country" });
  });

  it("asks for the country only for digits without a code", () => {
    expect(needsCountryCode("5000")).toBe(true);
    expect(needsCountryCode("+965 5000")).toBe(false);
    expect(needsCountryCode("00965")).toBe(false);
    expect(needsCountryCode("owner@example.com")).toBe(false);
    expect(needsCountryCode("")).toBe(false);
  });

  it("builds the request body fields", () => {
    expect(identityBody({ type: 2, email: "a@b.co" })).toEqual({ type: 2, email: "a@b.co" });
    expect(identityBody({ type: 1, mobile: "+965 50001234" })).toEqual({ type: 1, mobile: "+965 50001234" });
  });
});
