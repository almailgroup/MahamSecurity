import "server-only";

import { getServerSettings, MissingServerSettingsError, type ServerSettings } from "../settings";
import { EnvelopeError, isEnvelope, open, seal } from "./envelope";

/**
 * The one place that talks to the Maham backend. Server only: the keys and tokens never reach the
 * browser. Encrypts request bodies and decrypts responses (or, with MAHAM_API_ENCRYPTION=off, sends
 * plain bodies with `env: test` like the old portal's fallback). Never logs tokens, passwords,
 * codes or bodies: only the method, the path and the status.
 */

export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type BackendRequest = {
  method?: Method;
  query?: Record<string, string | number | boolean | null | undefined>;
  /** Sent as JSON (encrypted unless encryption is off). Not allowed for GET. */
  body?: unknown;
  /** The page language; the backend answers in it. */
  lang: string;
  /** Bearer token: the access token, or the refresh token for the refresh call. */
  token?: string | null;
  timeoutMs?: number;
  /**
   * Sign-in calls are made for a person in a browser: a browser-like User-Agent makes the backend
   * apply its browser rule (guards are told to use the app, before their password is checked).
   */
  browser?: boolean;
};

/** `status` is null when there was no usable answer (no connection, timeout, unreadable body). */
export type BackendResponse = { status: number | null; body: unknown };

/** The backend refuses admin sign-in for app user agents (okhttp, ReactNative, Dart). */
export const USER_AGENT = "MahamAdminWeb/1.0";
/** The backend's browser check looks for "Mozilla", "Chrome" or "Safari". */
export const BROWSER_USER_AGENT = "Mozilla/5.0 (compatible; MahamAdminWeb/1.0)";
const DEFAULT_TIMEOUT_MS = 15_000;

function buildUrl(settings: ServerSettings, path: string, query: BackendRequest["query"]): string {
  const url = new URL(`${settings.apiBaseUrl}${path.startsWith("/") ? path : `/${path}`}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
  }
  return url.toString();
}

function logFailure(method: Method, path: string, outcome: string) {
  // The path never holds secrets (codes and tokens travel in bodies and headers); the query is left out.
  console.warn(`[maham-api] ${method} ${path} → ${outcome}`);
}

function isEmptyBody(body: unknown): boolean {
  if (Array.isArray(body)) return body.length === 0;
  return typeof body === "object" && body !== null && Object.keys(body).length === 0;
}

export async function backendRequest(path: string, request: BackendRequest): Promise<BackendResponse> {
  const method = request.method ?? "GET";
  let settings: ServerSettings;
  try {
    settings = getServerSettings();
  } catch (error) {
    if (error instanceof MissingServerSettingsError) console.error(`[maham-api] ${error.message}`);
    return { status: null, body: null };
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
    "User-Agent": request.browser ? BROWSER_USER_AGENT : USER_AGENT,
    lang: request.lang,
  };
  if (request.token) headers.Authorization = `Bearer ${request.token}`;
  if (!settings.encryption) headers.env = "test";

  let payload: string | undefined;
  if (request.body !== undefined && method !== "GET") {
    // The backend lets an empty body through without decrypting it, so it is sent as it is.
    payload = JSON.stringify(
      settings.encryption && !isEmptyBody(request.body)
        ? seal(request.body, settings.requestKey, settings.requestIv)
        : request.body,
    );
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(settings, path, request.query), {
      method,
      headers,
      body: payload,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(request.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    });
  } catch (error) {
    logFailure(method, path, error instanceof Error && error.name === "TimeoutError" ? "timeout" : "no connection");
    return { status: null, body: null };
  }

  const text = await response.text().catch(() => "");
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      logFailure(method, path, `${response.status}, not JSON`);
      // A 404 page ("Cannot GET …") means this server version doesn't have the address yet.
      const kept = response.status >= 500 || response.status === 404;
      return { status: kept ? response.status : null, body: null };
    }
  }

  if (isEnvelope(body)) {
    try {
      body = open(body, settings.responseKey, settings.responseIv);
    } catch (error) {
      logFailure(method, path, error instanceof EnvelopeError ? error.message : "unreadable");
      return { status: null, body: null };
    }
  }

  if (!response.ok) logFailure(method, path, String(response.status));
  return { status: response.status, body };
}
