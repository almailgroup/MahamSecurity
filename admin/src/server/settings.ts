import "server-only";

/** Settings the server needs, read from environment variables. Never sent to the browser. */
export const SERVER_SETTING_NAMES = [
  "MAHAM_API_BASE_URL",
  "MAHAM_SOCKET_URL",
  "MAHAM_IMAGE_BASE_URL",
  "MAHAM_API_KEY_ENC",
  "MAHAM_API_KEY_DEC",
  "MAHAM_API_ENC_IV",
  "MAHAM_API_DEC_IV",
  "MAHAM_SESSION_SECRET",
] as const;

export type ServerSettingName = (typeof SERVER_SETTING_NAMES)[number];

export type ServerSettings = {
  apiBaseUrl: string;
  socketUrl: string;
  imageBaseUrl: string;
  apiKeyEnc: string;
  apiKeyDec: string;
  apiEncIv: string;
  apiDecIv: string;
  sessionSecret: string;
};

export class MissingServerSettingsError extends Error {
  readonly missing: ServerSettingName[];

  constructor(missing: ServerSettingName[]) {
    super(
      `Missing server settings: ${missing.join(", ")}. ` +
        "Add them to admin/.env.local for local work, or in Vercel under Project Settings → Environment Variables.",
    );
    this.name = "MissingServerSettingsError";
    this.missing = missing;
  }
}

/**
 * Reads every server setting. Throws one error that names all missing (or empty) settings.
 * Call it when a setting is needed (inside a request), not at import time, so pages that do not
 * talk to the backend still build without settings.
 */
export function getServerSettings(env: Record<string, string | undefined> = process.env): ServerSettings {
  const missing = SERVER_SETTING_NAMES.filter((name) => !env[name]?.trim());
  if (missing.length > 0) throw new MissingServerSettingsError(missing);
  const value = (name: ServerSettingName) => (env[name] as string).trim();
  return {
    apiBaseUrl: value("MAHAM_API_BASE_URL"),
    socketUrl: value("MAHAM_SOCKET_URL"),
    imageBaseUrl: value("MAHAM_IMAGE_BASE_URL"),
    apiKeyEnc: value("MAHAM_API_KEY_ENC"),
    apiKeyDec: value("MAHAM_API_KEY_DEC"),
    apiEncIv: value("MAHAM_API_ENC_IV"),
    apiDecIv: value("MAHAM_API_DEC_IV"),
    sessionSecret: value("MAHAM_SESSION_SECRET"),
  };
}
