import "server-only";

import { parsePanelOrigins, type PanelOrigins } from "@/config/panels";

/**
 * Settings the server needs, read from environment variables. Never sent to the browser.
 * `.env.example` says which backend setting each one must equal.
 */
export const REQUIRED_SETTING_NAMES = [
  "MAHAM_API_BASE_URL",
  "MAHAM_IMAGE_BASE_URL",
  "MAHAM_REQUEST_KEY",
  "MAHAM_REQUEST_IV",
  "MAHAM_RESPONSE_KEY",
  "MAHAM_RESPONSE_IV",
  "MAHAM_SESSION_SECRET",
] as const;

/**
 * May be empty: `MAHAM_SOCKET_URL` (no live updates), `MAHAM_API_ENCRYPTION` (defaults to on),
 * `MAHAM_PANEL_ORIGINS` (every panel on one host) and `MAHAM_APP_STORE_URL` (the App Store button
 * becomes "search for Maham Security in the App Store").
 */
export const OPTIONAL_SETTING_NAMES = [
  "MAHAM_SOCKET_URL",
  "MAHAM_API_ENCRYPTION",
  "MAHAM_PANEL_ORIGINS",
  "MAHAM_APP_STORE_URL",
] as const;

export const SERVER_SETTING_NAMES = [...REQUIRED_SETTING_NAMES, ...OPTIONAL_SETTING_NAMES] as const;

export type ServerSettingName = (typeof SERVER_SETTING_NAMES)[number];

export type ServerSettings = {
  apiBaseUrl: string;
  /** Empty when live updates are off. */
  socketUrl: string;
  imageBaseUrl: string;
  /** Encrypts requests: the backend's API_KEY_DEC / API_DECRYPT_VI_KEY. */
  requestKey: string;
  requestIv: string;
  /** Decrypts responses: the backend's API_KEY_ENC / API_ENCRYPT_VI_KEY. */
  responseKey: string;
  responseIv: string;
  /** False only when MAHAM_API_ENCRYPTION=off (plain bodies with the header `env: test`). */
  encryption: boolean;
  sessionSecret: string;
  /** Each panel's own address, or null when every panel works by its path on one host. */
  panelOrigins: PanelOrigins | null;
  /** The Maham app's App Store page; empty when not set. */
  appStoreUrl: string;
};

export class MissingServerSettingsError extends Error {
  readonly missing: ServerSettingName[];

  constructor(missing: ServerSettingName[], detail = "Missing server settings") {
    super(
      `${detail}: ${missing.join(", ")}. ` +
        "Add them to admin/.env.local for local work, or in Vercel under Project Settings → Environment Variables.",
    );
    this.name = "MissingServerSettingsError";
    this.missing = missing;
  }
}

const byteLength = (value: string) => Buffer.byteLength(value, "utf8");

/** The two settings of the panel addresses, also read by the proxy. Throws a clear error when one is malformed. */
export function getPanelSettings(env: Record<string, string | undefined> = process.env): {
  panelOrigins: PanelOrigins | null;
  appStoreUrl: string;
} {
  const parsed = parsePanelOrigins(env.MAHAM_PANEL_ORIGINS);
  if (parsed.problem !== undefined) {
    throw new MissingServerSettingsError(
      ["MAHAM_PANEL_ORIGINS"],
      `MAHAM_PANEL_ORIGINS is not valid (${parsed.problem}). Expected welcome=https://…,admin=https://…,company=https://…,site=https://… or nothing`,
    );
  }
  const appStoreUrl = env.MAHAM_APP_STORE_URL?.trim() ?? "";
  if (appStoreUrl) {
    let valid = false;
    try {
      valid = new URL(appStoreUrl).protocol === "https:";
    } catch {
      valid = false;
    }
    if (!valid) {
      throw new MissingServerSettingsError(
        ["MAHAM_APP_STORE_URL"],
        "MAHAM_APP_STORE_URL must be a full https:// address (the Maham app's App Store page) or nothing",
      );
    }
  }
  return { panelOrigins: parsed.origins, appStoreUrl };
}

/**
 * Reads every server setting. Throws one error that names all missing, empty or malformed settings
 * (never their values). Call it when a setting is needed (inside a request), not at import time.
 */
export function getServerSettings(env: Record<string, string | undefined> = process.env): ServerSettings {
  const value = (name: ServerSettingName) => env[name]?.trim() ?? "";
  const missing = REQUIRED_SETTING_NAMES.filter((name) => !value(name));
  if (missing.length > 0) throw new MissingServerSettingsError(missing);

  // AES-256-CBC needs a 32-byte key and a 16-byte IV; the session secret needs at least 32 bytes.
  const wrong: ServerSettingName[] = [];
  if (byteLength(value("MAHAM_REQUEST_KEY")) !== 32) wrong.push("MAHAM_REQUEST_KEY");
  if (byteLength(value("MAHAM_REQUEST_IV")) !== 16) wrong.push("MAHAM_REQUEST_IV");
  if (byteLength(value("MAHAM_RESPONSE_KEY")) !== 32) wrong.push("MAHAM_RESPONSE_KEY");
  if (byteLength(value("MAHAM_RESPONSE_IV")) !== 16) wrong.push("MAHAM_RESPONSE_IV");
  if (byteLength(value("MAHAM_SESSION_SECRET")) < 32) wrong.push("MAHAM_SESSION_SECRET");
  const encryptionSetting = value("MAHAM_API_ENCRYPTION").toLowerCase();
  if (encryptionSetting && encryptionSetting !== "on" && encryptionSetting !== "off") wrong.push("MAHAM_API_ENCRYPTION");
  if (wrong.length > 0) {
    throw new MissingServerSettingsError(
      wrong,
      "Server settings with the wrong length or value (keys 32 characters, IVs 16, session secret at least 32, encryption on or off)",
    );
  }

  return {
    apiBaseUrl: value("MAHAM_API_BASE_URL").replace(/\/+$/, ""),
    socketUrl: value("MAHAM_SOCKET_URL"),
    imageBaseUrl: value("MAHAM_IMAGE_BASE_URL").replace(/\/+$/, ""),
    requestKey: value("MAHAM_REQUEST_KEY"),
    requestIv: value("MAHAM_REQUEST_IV"),
    responseKey: value("MAHAM_RESPONSE_KEY"),
    responseIv: value("MAHAM_RESPONSE_IV"),
    encryption: encryptionSetting !== "off",
    sessionSecret: value("MAHAM_SESSION_SECRET"),
    ...getPanelSettings(env),
  };
}
