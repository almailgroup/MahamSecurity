import { describe, expect, it } from "vitest";

import { getPanelSettings, getServerSettings, MissingServerSettingsError, SERVER_SETTING_NAMES } from "../settings";

/** FAKE test values in the right shape. */
const complete: Record<string, string | undefined> = {
  MAHAM_API_BASE_URL: "http://localhost:4010/",
  MAHAM_SOCKET_URL: "",
  MAHAM_IMAGE_BASE_URL: "http://localhost:4010/__s3",
  MAHAM_REQUEST_KEY: "FAKE-test-req-key-tQPdfawY3fd2V3",
  MAHAM_REQUEST_IV: "FAKEreqIV-WyPYYR",
  MAHAM_RESPONSE_KEY: "FAKE-test-res-key-2JryNPBWVfZQ3b",
  MAHAM_RESPONSE_IV: "FAKEresIV-JgChs2",
  MAHAM_API_ENCRYPTION: undefined,
  MAHAM_SESSION_SECRET: "FAKE-test-session-secret-BMVxG9XTnBRUYAEFprYAGXiAxecUhVLu2KvqDFCn",
  MAHAM_PANEL_ORIGINS: undefined,
  MAHAM_APP_STORE_URL: undefined,
};

describe("getServerSettings", () => {
  it("lists every setting the example file documents", () => {
    expect(Object.keys(complete).sort()).toEqual([...SERVER_SETTING_NAMES].sort());
  });

  it("reads every setting, trims trailing slashes and turns encryption on by default", () => {
    const settings = getServerSettings(complete);
    expect(settings.apiBaseUrl).toBe("http://localhost:4010");
    expect(settings.requestKey).toBe(complete.MAHAM_REQUEST_KEY);
    expect(settings.responseIv).toBe(complete.MAHAM_RESPONSE_IV);
    expect(settings.socketUrl).toBe("");
    expect(settings.encryption).toBe(true);
  });

  it("turns encryption off only with MAHAM_API_ENCRYPTION=off", () => {
    expect(getServerSettings({ ...complete, MAHAM_API_ENCRYPTION: "off" }).encryption).toBe(false);
    expect(getServerSettings({ ...complete, MAHAM_API_ENCRYPTION: "ON" }).encryption).toBe(true);
    expect(() => getServerSettings({ ...complete, MAHAM_API_ENCRYPTION: "maybe" })).toThrowError(
      /MAHAM_API_ENCRYPTION/,
    );
  });

  it("names every missing or empty setting in one clear error", () => {
    const env = { ...complete, MAHAM_REQUEST_KEY: undefined, MAHAM_SESSION_SECRET: "  " };
    expect(() => getServerSettings(env)).toThrowError(MissingServerSettingsError);
    expect(() => getServerSettings(env)).toThrowError(/MAHAM_REQUEST_KEY, MAHAM_SESSION_SECRET/);
  });

  it("refuses keys of the wrong length without printing them", () => {
    const env = { ...complete, MAHAM_RESPONSE_IV: "too-short", MAHAM_SESSION_SECRET: "short-secret" };
    try {
      getServerSettings(env);
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(MissingServerSettingsError);
      expect((error as MissingServerSettingsError).missing).toEqual(["MAHAM_RESPONSE_IV", "MAHAM_SESSION_SECRET"]);
      expect(String(error)).not.toContain("too-short");
      expect(String(error)).not.toContain("short-secret");
    }
  });
});

const ORIGINS =
  "welcome=https://maham-admin.vercel.app,admin=https://admin.example.com,company=https://company.example.com,site=https://site.example.com";

describe("getPanelSettings", () => {
  it("leaves both optional settings out when they are not set: one address serves every panel", () => {
    expect(getPanelSettings({})).toEqual({ panelOrigins: null, appStoreUrl: "" });
    expect(getServerSettings(complete).panelOrigins).toBeNull();
  });

  it("reads the four panel addresses", () => {
    const settings = getPanelSettings({ MAHAM_PANEL_ORIGINS: ORIGINS });
    expect(settings.panelOrigins).toEqual({
      welcome: "https://maham-admin.vercel.app",
      admin: "https://admin.example.com",
      company: "https://company.example.com",
      site: "https://site.example.com",
    });
  });

  it("explains what is wrong with the panel addresses", () => {
    expect(() => getPanelSettings({ MAHAM_PANEL_ORIGINS: "welcome=https://a.example.com" })).toThrowError(
      /MAHAM_PANEL_ORIGINS is not valid .*company/,
    );
    expect(() => getPanelSettings({ MAHAM_PANEL_ORIGINS: ORIGINS.replace("https://site", "http://site") })).toThrowError(
      /MAHAM_PANEL_ORIGINS/,
    );
    try {
      getPanelSettings({ MAHAM_PANEL_ORIGINS: "nonsense" });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(MissingServerSettingsError);
      expect((error as MissingServerSettingsError).missing).toEqual(["MAHAM_PANEL_ORIGINS"]);
    }
  });

  it("takes an https App Store address only", () => {
    expect(getPanelSettings({ MAHAM_APP_STORE_URL: "https://apps.apple.com/app/id1" }).appStoreUrl).toBe(
      "https://apps.apple.com/app/id1",
    );
    expect(() => getPanelSettings({ MAHAM_APP_STORE_URL: "apps.apple.com" })).toThrowError(/MAHAM_APP_STORE_URL/);
  });
});
