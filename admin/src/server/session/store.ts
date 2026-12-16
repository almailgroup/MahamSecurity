import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";

import { getServerSettings } from "../settings";
import { sealValue, unsealValue } from "./seal";
import {
  COOKIES,
  cookieOptions,
  DEVICE_COOKIE_SECONDS,
  isDeviceId,
  newDeviceId,
  sealSession,
  sessionMaxAge,
  unsealSession,
} from "./session";
import type { SessionData } from "./types";

/*
 * Reading and writing the session cookies through next/headers.
 * Reading works everywhere on the server; writing only in Server Actions and Route Handlers.
 */

/** The current session, straight from the cookie. Null when signed out or the cookie is not valid. */
export async function readSessionUncached(): Promise<SessionData | null> {
  const store = await cookies();
  const value = store.get(COOKIES.session)?.value;
  if (!value) return null;
  try {
    return await unsealSession(value, getServerSettings().sessionSecret);
  } catch {
    // Settings missing: nobody can be signed in.
    return null;
  }
}

/** The current session, read once per render (Server Components). */
export const readSession = cache(readSessionUncached);

/** Server Actions and Route Handlers only. */
export async function writeSession(session: SessionData): Promise<void> {
  const store = await cookies();
  const value = await sealSession(session, getServerSettings().sessionSecret);
  store.set(COOKIES.session, value, cookieOptions(sessionMaxAge(session)));
}

/** Server Actions and Route Handlers only. */
export async function deleteSession(): Promise<void> {
  const store = await cookies();
  store.delete({ name: COOKIES.session, path: "/", secure: cookieOptions(1).secure });
}

/** This browser's device id; made and remembered the first time. Server Actions only. */
export async function getDeviceId(): Promise<string> {
  const store = await cookies();
  const existing = store.get(COOKIES.device)?.value;
  if (isDeviceId(existing)) return existing;
  const id = newDeviceId();
  store.set(COOKIES.device, id, cookieOptions(DEVICE_COOKIE_SECONDS));
  return id;
}

/** Short-lived sealed cookies for multi-step flows (forgot password, 2FA step, email change). */
export async function readSealedCookie<T>(name: keyof typeof COOKIES): Promise<T | null> {
  const store = await cookies();
  return unsealValue<T>(name, store.get(COOKIES[name])?.value, getServerSettings().sessionSecret);
}

export async function writeSealedCookie<T>(name: keyof typeof COOKIES, data: T, maxAgeSeconds: number): Promise<void> {
  const store = await cookies();
  const value = await sealValue(name, data, getServerSettings().sessionSecret, maxAgeSeconds);
  store.set(COOKIES[name], value, cookieOptions(maxAgeSeconds));
}

export async function deleteSealedCookie(name: keyof typeof COOKIES): Promise<void> {
  const store = await cookies();
  store.delete({ name: COOKIES[name], path: "/", secure: cookieOptions(1).secure });
}
