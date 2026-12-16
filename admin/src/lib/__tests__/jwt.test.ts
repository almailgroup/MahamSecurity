import { describe, expect, it } from "vitest";

import { expiresAt, isFreshToken, needsRefresh, readClaims, refreshFailure } from "../jwt";
import { safeNextPath } from "../next-path";

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
const token = (claims: object) => `${encode({ alg: "HS256", typ: "JWT" })}.${encode(claims)}.c2lnbmF0dXJl`;

const now = Date.UTC(2026, 11, 9, 10, 0, 0);
const seconds = (ms: number) => Math.floor(ms / 1000);

describe("reading tokens", () => {
  it("reads the claims without verifying", () => {
    expect(readClaims(token({ id: "u1", exp: 100, iat: 50 }))).toEqual({ id: "u1", exp: 100, iat: 50 });
    expect(expiresAt(token({ exp: 100 }))).toBe(100_000);
  });

  it("gives null for things that are not tokens", () => {
    expect(readClaims("")).toBeNull();
    expect(readClaims("abc")).toBeNull();
    expect(readClaims("a.%%%.c")).toBeNull();
    expect(expiresAt(token({ id: "u1" }))).toBeNull();
  });
});

describe("refresh decision", () => {
  it("refreshes when the access token expires within two minutes", () => {
    expect(needsRefresh(token({ exp: seconds(now + 10 * 60_000) }), now)).toBe(false);
    expect(needsRefresh(token({ exp: seconds(now + 121_000) }), now)).toBe(false);
    expect(needsRefresh(token({ exp: seconds(now + 119_000) }), now)).toBe(true);
    expect(needsRefresh(token({ exp: seconds(now - 5_000) }), now)).toBe(true);
  });

  it("leaves tokens without an expiry to the retry after a 401", () => {
    expect(needsRefresh(token({ id: "u1" }), now)).toBe(false);
    expect(needsRefresh("not-a-token", now)).toBe(false);
  });

  it("knows a token that was issued a moment ago", () => {
    expect(isFreshToken(token({ iat: seconds(now - 5_000) }), now)).toBe(true);
    expect(isFreshToken(token({ iat: seconds(now - 60_000) }), now)).toBe(false);
    expect(isFreshToken(token({}), now)).toBe(false);
  });

  it("ends the session only when the server refuses the refresh", () => {
    expect(refreshFailure(401)).toBe("ended");
    expect(refreshFailure(404)).toBe("ended");
    expect(refreshFailure(null)).toBe("try-later");
    expect(refreshFailure(502)).toBe("try-later");
    expect(refreshFailure(429)).toBe("try-later");
  });
});

describe("safeNextPath", () => {
  it.each([
    ["/en/companies", "/en/companies"],
    ["/ar/companies/12?page=2#top", "/ar/companies/12?page=2#top"],
    ["/en/dashboard", "/en/dashboard"],
  ])("keeps %s", (value, expected) => {
    expect(safeNextPath(value)).toBe(expected);
  });

  it.each([
    null,
    "",
    "https://evil.example/en/companies",
    "//evil.example/en",
    "/\\evil.example",
    "javascript:alert(1)",
    "/fr/companies",
    "/companies",
    "/en/login",
    "/en/forgot-password/code",
    "/en/\u0000x",
  ])("refuses %s", (value) => {
    expect(safeNextPath(value)).toBeNull();
  });
});
