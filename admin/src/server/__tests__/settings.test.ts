import { describe, expect, it } from "vitest";

import { getServerSettings, MissingServerSettingsError, SERVER_SETTING_NAMES } from "../settings";

const complete = Object.fromEntries(SERVER_SETTING_NAMES.map((name) => [name, `test-${name.toLowerCase()}`]));

describe("getServerSettings", () => {
  it("reads every setting", () => {
    const settings = getServerSettings(complete);
    expect(settings.apiBaseUrl).toBe("test-maham_api_base_url");
    expect(settings.sessionSecret).toBe("test-maham_session_secret");
  });

  it("names every missing or empty setting in one clear error", () => {
    const env = { ...complete, MAHAM_API_KEY_ENC: undefined, MAHAM_SESSION_SECRET: "  " };
    expect(() => getServerSettings(env)).toThrowError(MissingServerSettingsError);
    expect(() => getServerSettings(env)).toThrowError(/MAHAM_API_KEY_ENC, MAHAM_SESSION_SECRET/);
  });
});
