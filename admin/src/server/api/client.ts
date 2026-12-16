import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getLocale } from "@/i18n/server";
import { fail, mapApiError, type ActionError } from "@/lib/action-result";

import { refreshTokens, withTokens } from "../session/refresh";
import { deleteSession, readSession, readSessionUncached, writeSession } from "../session/store";
import type { SessionData } from "../session/types";
import { backendRequest, type BackendRequest, type BackendResponse } from "./backend";

export type ApiOk<T> = { ok: true; status: number; data: T; message?: string; meta?: unknown };
export type ApiFail = { ok: false; status: number | null; error: ActionError };
export type ApiResult<T> = ApiOk<T> | ApiFail;

type CallOptions = Omit<BackendRequest, "token" | "lang">;

/** Header set by the proxy with the page being shown, so a page can come back to it. */
export const PATH_HEADER = "x-maham-path";

export function toResult<T>(response: BackendResponse): ApiResult<T> {
  const { status, body } = response;
  if (status !== null && status >= 200 && status < 300) {
    const record = (typeof body === "object" && body !== null ? body : {}) as {
      data?: T;
      message?: unknown;
      meta?: unknown;
    };
    return {
      ok: true,
      status,
      data: record.data as T,
      message: typeof record.message === "string" ? record.message : undefined,
      meta: record.meta,
    };
  }
  return { ok: false, status, error: mapApiError(status, body) };
}

/** Calls that need no session: sign-in, two-step sign-in, forgot password. */
export async function publicApi<T>(path: string, options: CallOptions & { lang: string }): Promise<ApiResult<T>> {
  return toResult<T>(await backendRequest(path, options));
}

/**
 * Calls from Server Components (pages and layouts). The proxy has already refreshed a token that was
 * about to end. If the backend still says 401, the browser goes to the refresh route, which tries
 * once more and comes back to this page, or ends the session.
 */
export async function pageApi<T>(path: string, options: CallOptions = {}): Promise<ApiResult<T>> {
  const lang = await getLocale();
  const session = await readSession();
  if (!session) redirect(`/${lang}/login`);
  const result = toResult<T>(await backendRequest(path, { ...options, lang, token: session.accessToken }));
  if (!result.ok && result.error.kind === "signedOut") {
    const here = (await headers()).get(PATH_HEADER) ?? `/${lang}/dashboard`;
    redirect(`/api/session/refresh?next=${encodeURIComponent(here)}`);
  }
  return result;
}

/**
 * Calls from Server Actions. On a 401 it refreshes once (shared with any parallel refresh), saves
 * the new tokens and repeats the call. If that does not help, the session is cleared and the result
 * says `signedOut`; the page then opens sign-in with "Your session has ended".
 */
export async function actionApi<T>(
  path: string,
  options: CallOptions & { lang: string },
  given?: SessionData | null,
): Promise<ApiResult<T> & { session?: SessionData }> {
  let session = given ?? (await readSessionUncached());
  if (!session) return { ...fail({ kind: "signedOut" }), status: 401 };
  let response = await backendRequest(path, { ...options, token: session.accessToken });
  if (response.status === 401) {
    const refreshed = await refreshTokens(session.refreshToken, options.lang);
    if (!refreshed.ok) {
      if (refreshed.outcome === "try-later") return { ...fail({ kind: "network" }), status: null };
      await deleteSession();
      return { ...fail({ kind: "signedOut" }), status: 401 };
    }
    session = withTokens(session, refreshed);
    await writeSession(session);
    response = await backendRequest(path, { ...options, token: session.accessToken });
    if (response.status === 401) {
      await deleteSession();
      return { ...fail({ kind: "signedOut" }), status: 401 };
    }
  }
  return { ...toResult<T>(response), session };
}
