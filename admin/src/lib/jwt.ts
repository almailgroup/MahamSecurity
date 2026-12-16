/**
 * Reading the backend's tokens without verifying them. Only used to decide *when* to refresh; the
 * backend still verifies every token it receives. Pure, so it runs anywhere and is easy to test.
 */

export type TokenClaims = { exp?: number; iat?: number; id?: string };

/** How close to expiry the access token may get before the proxy refreshes it. */
export const REFRESH_WINDOW_MS = 2 * 60 * 1000;

/** A token issued this recently counts as just refreshed (used to stop refresh loops). */
export const FRESH_TOKEN_MS = 30 * 1000;

function decodeBase64Url(part: string): string {
  const base64 = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=");
  if (typeof atob === "function") {
    const binary = atob(base64);
    return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
  }
  return Buffer.from(base64, "base64").toString("utf8");
}

/** The payload of a JWT, or null when it is not one. */
export function readClaims(token: string | null | undefined): TokenClaims | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) return null;
  try {
    const claims = JSON.parse(decodeBase64Url(parts[1])) as unknown;
    return typeof claims === "object" && claims !== null ? (claims as TokenClaims) : null;
  } catch {
    return null;
  }
}

/** When the token expires, in milliseconds since 1970, or null when it does not say. */
export function expiresAt(token: string | null | undefined): number | null {
  const exp = readClaims(token)?.exp;
  return typeof exp === "number" && Number.isFinite(exp) ? exp * 1000 : null;
}

/**
 * True when the access token expires within the window (or already has). A token without `exp`
 * is left alone: the single retry after a 401 covers it.
 */
export function needsRefresh(accessToken: string, now = Date.now(), windowMs = REFRESH_WINDOW_MS): boolean {
  const expiry = expiresAt(accessToken);
  return expiry !== null && expiry - now <= windowMs;
}

/** True when the token was issued within the last 30 seconds. */
export function isFreshToken(token: string, now = Date.now(), withinMs = FRESH_TOKEN_MS): boolean {
  const iat = readClaims(token)?.iat;
  return typeof iat === "number" && now - iat * 1000 <= withinMs;
}

/**
 * What a failed refresh means. The server said no (401, 403, 404, 409, 422): the session is over.
 * No answer or a server error: keep the session and try again on the next request.
 */
export function refreshFailure(status: number | null): "ended" | "try-later" {
  if (status === null || status >= 500 || status === 429) return "try-later";
  return "ended";
}
