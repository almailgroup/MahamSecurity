import "server-only";

import { fail, mapApiError, ok, type ActionResult } from "@/lib/action-result";

import { refreshTokens, withTokens } from "../session/refresh";
import { deleteSession, readSessionUncached, writeSession } from "../session/store";
import type { SessionData } from "../session/types";
import { getServerSettings, MissingServerSettingsError } from "../settings";
import { USER_AGENT } from "./backend";
import { isEnvelope, open } from "./envelope";

/** A file from the backend (Excel or PDF export), ready to hand to the browser. */
export type DownloadedFile = { name: string; type: string; base64: string };

const MAX_BYTES = 20 * 1024 * 1024;
const TIMEOUT_MS = 60_000;

type Query = Record<string, string | number | boolean | null | undefined>;

/** `attachment; filename="tickets.xlsx"` (or filename*=UTF-8''…) → the name, cleaned. */
export function fileNameFrom(disposition: string | null, fallback: string): string {
  if (!disposition) return fallback;
  const star = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(disposition);
  const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(disposition);
  let name = "";
  try {
    name = star?.[1] ? decodeURIComponent(star[1].trim().replace(/^"|"$/g, "")) : (plain?.[1] ?? "");
  } catch {
    name = plain?.[1] ?? "";
  }
  name = name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").trim();
  return name || fallback;
}

async function fetchOnce(path: string, query: Query, lang: string, token: string) {
  const settings = getServerSettings();
  const url = new URL(`${settings.apiBaseUrl}${path}`);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
  }
  const headers: Record<string, string> = {
    Accept: "*/*",
    "User-Agent": USER_AGENT,
    lang,
    Authorization: `Bearer ${token}`,
  };
  if (!settings.encryption) headers.env = "test";
  return { response: await fetch(url, { headers, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS) }), settings };
}

/**
 * GET a file export (binary, not the JSON envelope) for a Server Action. Same 401 handling as
 * `actionApi`: one refresh, then signed out. Errors come back as the backend's JSON message.
 */
export async function downloadFromBackend(
  path: string,
  { query = {}, lang, fallbackName }: { query?: Query; lang: string; fallbackName: string },
  given?: SessionData | null,
): Promise<ActionResult<DownloadedFile>> {
  let session = given ?? (await readSessionUncached());
  if (!session) return fail({ kind: "signedOut" });
  try {
    let { response, settings } = await fetchOnce(path, query, lang, session.accessToken);
    if (response.status === 401) {
      const refreshed = await refreshTokens(session.refreshToken, lang);
      if (!refreshed.ok) {
        if (refreshed.outcome === "try-later") return fail({ kind: "network" });
        await deleteSession();
        return fail({ kind: "signedOut" });
      }
      session = withTokens(session, refreshed);
      await writeSession(session);
      ({ response, settings } = await fetchOnce(path, query, lang, session.accessToken));
      if (response.status === 401) {
        await deleteSession();
        return fail({ kind: "signedOut" });
      }
    }
    const type = response.headers.get("content-type") ?? "application/octet-stream";
    if (!response.ok || type.includes("application/json")) {
      let body: unknown = null;
      try {
        body = JSON.parse(await response.text());
        if (isEnvelope(body)) body = open(body, settings.responseKey, settings.responseIv);
      } catch {
        body = null;
      }
      if (response.ok) return fail({ kind: "network" });
      console.warn(`[maham-api] GET ${path} → ${response.status}`);
      return fail(mapApiError(response.status, body));
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_BYTES) return fail({ kind: "network" });
    return ok({
      name: fileNameFrom(response.headers.get("content-disposition"), fallbackName),
      type: type.split(";")[0]!.trim(),
      base64: buffer.toString("base64"),
    });
  } catch (error) {
    if (error instanceof MissingServerSettingsError) console.error(`[maham-api] ${error.message}`);
    else console.warn(`[maham-api] GET ${path} → ${error instanceof Error && error.name === "TimeoutError" ? "timeout" : "no connection"}`);
    return fail({ kind: "network" });
  }
}
