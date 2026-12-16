import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";

import { sealValue, unsealValue } from "../seal";
import { isDeviceId, newDeviceId, sealSession, sessionMaxAge, unsealSession } from "../session";
import type { SessionData } from "../types";

const SECRET = "FAKE-test-session-secret-BMVxG9XTnBRUYAEFprYAGXiAxecUhVLu2KvqDFCn";
const OTHER_SECRET = "FAKE-other-session-secret-0000000000000000000000";

const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
/** A token the size of the backend's: HS256 over {id, userType, deviceId, iat, exp}. */
function realisticToken(exp: number): string {
  const payload = {
    id: "6650f1c2a9b8c7d6e5f40312",
    userType: 2,
    deviceId: "ADMIN-4f1c2d3e-5a6b-4c7d-8e9f-0a1b2c3d4e5f",
    iat: exp - 86_400,
    exp,
  };
  return `${b64({ alg: "HS256", typ: "JWT" })}.${b64(payload)}.${randomBytes(32).toString("base64url")}`;
}

/** Every admin permission name the old portal uses (inventory-admin-core.md §6.3), about 62. */
const allAdminPermissions = [
  "admin_dashboard", "company_list", "company_add", "company_update", "company_delete", "company_status",
  "company_view", "company_changes_password", "package_list", "package_add", "package_update", "package_delete",
  "package_status", "admin_sos_list", "admin_sos_view", "sub_admin_list", "sub_admin_add", "sub_admin_update",
  "sub_admin_delete", "sub_admin_status", "subadmin_changes_password", "admin_role_list", "admin_role_add",
  "admin_role_update", "admin_role_delete", "admin_role_status", "admin_news_create_list", "admin_news_update",
  "admin_news_delete", "admin_announcement_create_list", "admin_announcement_update", "admin_announcement_delete",
  "admin_send_notification_list", "admin_send_notification_add", "admin_send_email_list", "admin_send_email_add",
  "admin_employee_list_notes", "admin_notes_add", "admin_notes_update", "admin_notes_delete",
  "admin_policy_create_list", "admin_policy_list", "admin_policy_List", "admin_policy_update", "admin_policy_delete",
  "admin_support_ticket_list", "admin_support_ticket_view_chat", "admin_support_ticket_assign",
  "admin_support_ticket_close", "feedback_list", "feedback_view", "admin_incident_type_list",
  "admin_incident_type_add", "admin_incident_type_update", "admin_incident_type_delete", "admin_cms_page_view",
  "admin_cms_page_update", "common_setting_view", "common_setting_update", "admin_profile_view",
  "admin_profile_update", "admin_changes_password",
];

const exp = Math.floor(Date.now() / 1000) + 7 * 86_400;
const session: SessionData = {
  accessToken: realisticToken(exp - 6 * 86_400),
  refreshToken: realisticToken(exp),
  user: {
    id: "6650f1c2a9b8c7d6e5f40312",
    name: "عبدالله بن خالد الراشدي المطيري",
    email: "abdullah.alrashidi.subadmin@maham-security-example.com",
    mobile: "+965 50001234",
    photo: "profile/1733740000000-6650f1c2a9b8c7d6e5f40312-avatar-photo.webp",
    userType: 2,
    roleId: "6650f1c2a9b8c7d6e5f40399",
    twoFactor: true,
  },
  permissions: allAdminPermissions,
};

describe("session cookie", () => {
  it("seals and unseals the session", async () => {
    const value = await sealSession(session, SECRET);
    expect(value).not.toContain(session.accessToken.split(".")[1]);
    expect(value).not.toContain("admin_profile_view");
    expect(await unsealSession(value, SECRET)).toEqual(session);
  });

  it("stays well under the 4 KB cookie limit with real token sizes and every permission", async () => {
    expect(allAdminPermissions.length).toBeGreaterThanOrEqual(60);
    const value = await sealSession(session, SECRET);
    const cookie = `__Host-maham-session=${value}`;
    expect(cookie.length).toBeLessThan(3500);
  });

  it("refuses a changed value, another secret and a broken value", async () => {
    const value = await sealSession(session, SECRET);
    const tampered = value.slice(0, -5) + (value.endsWith("A") ? "BBBBB" : "AAAAA");
    expect(await unsealSession(tampered, SECRET)).toBeNull();
    expect(await unsealSession(value, OTHER_SECRET)).toBeNull();
    expect(await unsealSession("not-a-session", SECRET)).toBeNull();
    expect(await unsealSession(undefined, SECRET)).toBeNull();
  });

  it("lasts as long as the refresh token", () => {
    const now = (exp - 7 * 86_400) * 1000;
    expect(sessionMaxAge(session, now)).toBe(7 * 86_400);
  });
});

describe("sealed values", () => {
  it("cannot be used for another purpose", async () => {
    const value = await sealValue("reset", { token: "abc" }, SECRET, 60);
    expect(await unsealValue("reset", value, SECRET)).toEqual({ token: "abc" });
    expect(await unsealValue("session", value, SECRET)).toBeNull();
  });

  it("expire", async () => {
    const now = Date.now();
    const value = await sealValue("reset", { token: "abc" }, SECRET, 60, now);
    expect(await unsealValue("reset", value, SECRET, now + 59_000)).toEqual({ token: "abc" });
    expect(await unsealValue("reset", value, SECRET, now + 61_000)).toBeNull();
  });
});

describe("device id", () => {
  it("is ADMIN- and a random UUID", () => {
    const id = newDeviceId();
    expect(isDeviceId(id)).toBe(true);
    expect(newDeviceId()).not.toBe(id);
    expect(isDeviceId("admin-fingerprint")).toBe(false);
  });
});
