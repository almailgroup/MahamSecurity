import "server-only";

import { PANEL_USER_TYPES, type AccountPanel } from "@/config/panels";
import { isNextForPanel } from "@/lib/panel-routing";
import { safeNextPath } from "@/lib/next-path";

import { sealValue, unsealValue } from "./seal";
import { isDeviceId } from "./session";
import type { SessionData } from "./types";

/**
 * The sign-in handoff (plan §2): the welcome address signs the person in but keeps no session. It
 * seals the new session into a one-minute pass and the browser posts it (a self-submitting form,
 * never the address bar) to `<panel origin>/api/session/accept`, which sets that address's own
 * session and device cookies. The pass is encrypted and authenticated with MAHAM_SESSION_SECRET,
 * names its purpose, target panel and expiry, and carries a random nonce so no two are alike.
 */

export const HANDOFF_PURPOSE = "handoff";
export const HANDOFF_SECONDS = 60;

export type HandoffPass = {
  session: SessionData;
  /** The device id used at sign-in, so sign-out on the panel ends the same device's session. */
  deviceId: string;
  panel: AccountPanel;
  /** A page of the target panel to open after the handoff, or null for its Dashboard. */
  next: string | null;
  nonce: string;
};

export async function sealHandoff(
  pass: Omit<HandoffPass, "nonce">,
  secret: string,
  now = Date.now(),
): Promise<string> {
  const next = isNextForPanel(safeNextPath(pass.next), pass.panel) ? safeNextPath(pass.next) : null;
  const sealed: HandoffPass = { ...pass, next, nonce: crypto.randomUUID() };
  return sealValue(HANDOFF_PURPOSE, sealed, secret, HANDOFF_SECONDS, now);
}

/**
 * Nonces of passes already used, each kept until its pass has expired, so a pass opens a session
 * only once. Kept in this server's memory: on Vercel a second instance would not know a nonce the
 * first one saw, so this narrows the minute a copied pass could be replayed but does not close
 * it everywhere; the Origin check and the one-minute expiry still apply.
 */
const usedNonces = new Map<string, number>();
const MAX_REMEMBERED = 10_000;

/** True the first time a nonce is seen (and remembers it), false after that. */
function claimNonce(nonce: string, now: number): boolean {
  for (const [key, until] of usedNonces) {
    if (until <= now) usedNonces.delete(key);
  }
  if (usedNonces.has(nonce)) return false;
  // Never grows without bound: the oldest entries go first (a Map keeps insertion order).
  while (usedNonces.size >= MAX_REMEMBERED) {
    const oldest = usedNonces.keys().next().value;
    if (oldest === undefined) break;
    usedNonces.delete(oldest);
  }
  usedNonces.set(nonce, now + (HANDOFF_SECONDS + 5) * 1000);
  return true;
}

export type HandoffCheck =
  | { ok: true; pass: HandoffPass }
  /** invalid: missing, changed, expired or not a handoff pass; wrong-panel: made for another address; wrong-type: the account does not belong to that panel. */
  | { ok: false; reason: "invalid" | "wrong-panel" | "wrong-type" };

/** Opens a pass posted to `panel`'s address. */
export async function openHandoff(
  value: unknown,
  secret: string,
  panel: AccountPanel,
  now = Date.now(),
): Promise<HandoffCheck> {
  if (typeof value !== "string" || value.length > 20_000) return { ok: false, reason: "invalid" };
  const pass = await unsealValue<HandoffPass>(HANDOFF_PURPOSE, value, secret, now);
  if (
    !pass ||
    typeof pass.nonce !== "string" ||
    !isDeviceId(pass.deviceId) ||
    typeof pass.session?.accessToken !== "string" ||
    typeof pass.session?.refreshToken !== "string" ||
    !pass.session.user ||
    !Array.isArray(pass.session.permissions)
  ) {
    return { ok: false, reason: "invalid" };
  }
  if (pass.panel !== panel) return { ok: false, reason: "wrong-panel" };
  if (!PANEL_USER_TYPES[panel].includes(pass.session.user.userType)) return { ok: false, reason: "wrong-type" };
  // Last, so a pass refused for another reason is not used up.
  if (!claimNonce(pass.nonce, now)) return { ok: false, reason: "invalid" };
  const next = isNextForPanel(safeNextPath(pass.next), panel) ? safeNextPath(pass.next) : null;
  return { ok: true, pass: { ...pass, next } };
}
