import "server-only";

import { expiresAt } from "@/lib/jwt";

import { sealValue, unsealValue } from "./seal";
import type { SessionData } from "./types";

/** Cookies are Secure (HTTPS only) in production; `next dev` on http://localhost needs them without. */
export const secureCookies = process.env.NODE_ENV === "production";

/** `__Host-` names make the browser insist on Secure, Path=/ and no Domain. */
const name = (base: string) => (secureCookies ? `__Host-${base}` : base);

export const COOKIES = {
  /** Sealed session: tokens, user summary and permissions. */
  session: name("maham-session"),
  /** Random device id `ADMIN-<uuid>` sent as deviceId at sign-in and sign-out. */
  device: name("maham-device"),
  /** Sealed forgot-password progress (the reset token never goes in the address). */
  reset: name("maham-reset"),
  /** Sealed "password accepted, waiting for the authenticator code" step of sign-in. */
  twoStep: name("maham-2fa"),
  /** Sealed progress of changing your own email address or mobile number. */
  credential: name("maham-credential"),
  /** Sealed note that the authenticator code was checked, before changing someone else's password. */
  verified: name("maham-verified"),
} as const;

export type CookieOptions = {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
  path: "/";
  maxAge: number;
};

export const cookieOptions = (maxAgeSeconds: number): CookieOptions => ({
  httpOnly: true,
  secure: secureCookies,
  sameSite: "lax",
  path: "/",
  maxAge: Math.max(1, Math.floor(maxAgeSeconds)),
});

const SESSION_PURPOSE = "session";
/** Used when the refresh token does not say when it ends. */
const DEFAULT_SESSION_SECONDS = 7 * 24 * 60 * 60;
/** Browsers keep a cookie at most 400 days. */
export const DEVICE_COOKIE_SECONDS = 400 * 24 * 60 * 60;

/** The session lasts as long as its refresh token. */
export function sessionMaxAge(session: SessionData, now = Date.now()): number {
  const end = expiresAt(session.refreshToken);
  if (end === null) return DEFAULT_SESSION_SECONDS;
  return Math.max(60, Math.floor((end - now) / 1000));
}

export async function sealSession(session: SessionData, secret: string, now = Date.now()): Promise<string> {
  return sealValue(SESSION_PURPOSE, session, secret, sessionMaxAge(session, now), now);
}

export async function unsealSession(value: string | undefined | null, secret: string): Promise<SessionData | null> {
  const session = await unsealValue<SessionData>(SESSION_PURPOSE, value, secret);
  if (!session || typeof session.accessToken !== "string" || typeof session.refreshToken !== "string") return null;
  if (!session.user || !Array.isArray(session.permissions)) return null;
  return session;
}

/** A new random device id. No fingerprinting: it is just remembered in a cookie. */
export function newDeviceId(): string {
  return `ADMIN-${crypto.randomUUID()}`;
}

export function isDeviceId(value: string | undefined): value is string {
  return typeof value === "string" && /^ADMIN-[0-9a-f-]{36}$/.test(value);
}
