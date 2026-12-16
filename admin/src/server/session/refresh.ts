import "server-only";

import { refreshFailure } from "@/lib/jwt";

import { backendRequest } from "../api/backend";
import type { SessionData } from "./types";

export type RefreshResult =
  | { ok: true; accessToken: string; refreshToken: string }
  | { ok: false; outcome: "ended" | "try-later" };

type Entry = { at: number; promise: Promise<RefreshResult> };

/**
 * The backend's refresh tokens work once. Parallel requests that carry the same old token share one
 * refresh call and its result, kept for a minute, so they do not race each other into a sign-out.
 * The memory is per server process (see the owner notes in the README for several instances).
 */
const KEEP_MS = 60_000;
const globalStore = globalThis as typeof globalThis & { __mahamRefreshes?: Map<string, Entry> };
const recent = (globalStore.__mahamRefreshes ??= new Map<string, Entry>());

async function callRefresh(refreshToken: string, lang: string): Promise<RefreshResult> {
  const response = await backendRequest("/user/auth/refresh-token", { method: "GET", lang, token: refreshToken });
  const data = (response.body as { data?: { accessToken?: unknown; refreshToken?: unknown } } | null)?.data;
  if (
    response.status !== null &&
    response.status >= 200 &&
    response.status < 300 &&
    typeof data?.accessToken === "string" &&
    typeof data.refreshToken === "string"
  ) {
    return { ok: true, accessToken: data.accessToken, refreshToken: data.refreshToken };
  }
  const ok = response.status !== null && response.status >= 200 && response.status < 300;
  return { ok: false, outcome: ok ? "try-later" : refreshFailure(response.status) };
}

export function refreshTokens(refreshToken: string, lang: string, now = Date.now()): Promise<RefreshResult> {
  for (const [key, entry] of recent) if (now - entry.at > KEEP_MS) recent.delete(key);
  const existing = recent.get(refreshToken);
  if (existing) return existing.promise;
  const promise = callRefresh(refreshToken, lang);
  recent.set(refreshToken, { at: now, promise });
  // A temporary failure is not remembered: the next request may try again.
  void promise.then((result) => {
    if (!result.ok && result.outcome === "try-later") recent.delete(refreshToken);
  });
  return promise;
}

export function withTokens(session: SessionData, result: { accessToken: string; refreshToken: string }): SessionData {
  return { ...session, accessToken: result.accessToken, refreshToken: result.refreshToken };
}
