import { describe, expect, it } from "vitest";

import { HANDOFF_SECONDS, openHandoff, sealHandoff } from "../handoff";
import { sealValue } from "../seal";
import type { SessionData } from "../types";

const SECRET = "FAKE-test-session-secret-BMVxG9XTnBRUYAEFprYAGXiAxecUhVLu2KvqDFCn";
const DEVICE = "ADMIN-0f8fad5b-d9cb-469f-a165-70867728950e";

const session = (userType: number): SessionData => ({
  accessToken: "FAKE-access",
  refreshToken: "FAKE-refresh",
  user: { id: "u1", name: "Nawaf", email: "n@example.com", mobile: "", photo: "", userType, roleId: "", twoFactor: false },
  permissions: [],
});

describe("the sign-in handoff pass", () => {
  it("opens on the panel it was made for, within a minute", async () => {
    const now = Date.UTC(2026, 11, 28, 9, 0, 0);
    const pass = await sealHandoff({ session: session(3), deviceId: DEVICE, panel: "company", next: "/en/company/account" }, SECRET, now);
    expect(pass).not.toContain("FAKE-access");
    const opened = await openHandoff(pass, SECRET, "company", now + 30_000);
    expect(opened.ok).toBe(true);
    if (opened.ok) {
      expect(opened.pass.session.accessToken).toBe("FAKE-access");
      expect(opened.pass.deviceId).toBe(DEVICE);
      expect(opened.pass.next).toBe("/en/company/account");
      expect(opened.pass.nonce).toMatch(/^[0-9a-f-]{36}$/);
    }
  });

  it("opens a session only once", async () => {
    const pass = await sealHandoff({ session: session(6), deviceId: DEVICE, panel: "site", next: null }, SECRET);
    expect((await openHandoff(pass, SECRET, "site")).ok).toBe(true);
    expect(await openHandoff(pass, SECRET, "site")).toEqual({ ok: false, reason: "invalid" });
  });

  it("is not used up when it is refused for another reason", async () => {
    const pass = await sealHandoff({ session: session(3), deviceId: DEVICE, panel: "company", next: null }, SECRET);
    expect(await openHandoff(pass, SECRET, "site")).toEqual({ ok: false, reason: "wrong-panel" });
    expect((await openHandoff(pass, SECRET, "company")).ok).toBe(true);
  });

  it("is different every time (a nonce)", async () => {
    const one = await sealHandoff({ session: session(3), deviceId: DEVICE, panel: "company", next: null }, SECRET);
    const two = await sealHandoff({ session: session(3), deviceId: DEVICE, panel: "company", next: null }, SECRET);
    expect(one).not.toBe(two);
  });

  it("expires after a minute", async () => {
    const now = Date.UTC(2026, 11, 28, 9, 0, 0);
    const pass = await sealHandoff({ session: session(1), deviceId: DEVICE, panel: "admin", next: null }, SECRET, now);
    expect(await openHandoff(pass, SECRET, "admin", now + (HANDOFF_SECONDS + 5) * 1000)).toEqual({ ok: false, reason: "invalid" });
  });

  it("refuses another panel's address", async () => {
    const pass = await sealHandoff({ session: session(3), deviceId: DEVICE, panel: "company", next: null }, SECRET);
    expect(await openHandoff(pass, SECRET, "site", Date.now())).toEqual({ ok: false, reason: "wrong-panel" });
  });

  it("refuses an account of the wrong type for the panel", async () => {
    const pass = await sealHandoff({ session: session(6), deviceId: DEVICE, panel: "company", next: null }, SECRET);
    expect(await openHandoff(pass, SECRET, "company")).toEqual({ ok: false, reason: "wrong-type" });
  });

  it("refuses a changed pass, another secret, another purpose and junk", async () => {
    const pass = await sealHandoff({ session: session(1), deviceId: DEVICE, panel: "admin", next: null }, SECRET);
    expect(await openHandoff(`${pass.slice(0, -4)}AAAA`, SECRET, "admin")).toEqual({ ok: false, reason: "invalid" });
    expect(await openHandoff(pass, `${SECRET}-other`, "admin")).toEqual({ ok: false, reason: "invalid" });
    const session2 = await sealValue("session", { session: session(1), deviceId: DEVICE, panel: "admin", next: null, nonce: "x" }, SECRET, 60);
    expect(await openHandoff(session2, SECRET, "admin")).toEqual({ ok: false, reason: "invalid" });
    expect(await openHandoff(undefined, SECRET, "admin")).toEqual({ ok: false, reason: "invalid" });
    expect(await openHandoff("x".repeat(30_000), SECRET, "admin")).toEqual({ ok: false, reason: "invalid" });
  });

  it("keeps only a next page of the target panel", async () => {
    const pass = await sealHandoff({ session: session(3), deviceId: DEVICE, panel: "company", next: "/en/companies" }, SECRET);
    const opened = await openHandoff(pass, SECRET, "company");
    expect(opened.ok && opened.pass.next).toBeNull();
    const outside = await sealHandoff({ session: session(3), deviceId: DEVICE, panel: "company", next: "https://evil.example/en/company/x" }, SECRET);
    const opened2 = await openHandoff(outside, SECRET, "company");
    expect(opened2.ok && opened2.pass.next).toBeNull();
  });
});
