import "server-only";

import { redirect } from "next/navigation";

import { canAccess, type AccessRule, type Viewer } from "@/config/access";
import { getLocale } from "@/i18n/server";

import { getServerSettings } from "./settings";
import { readSession } from "./session/store";
import type { SessionData } from "./session/types";
import { imageUrl, thumbnailKey } from "./session/user";

export function viewerOf(session: SessionData): Viewer {
  return { userType: session.user.userType, permissions: session.permissions };
}

/** The session, or straight to sign-in. The proxy already sends signed-out people there. */
export async function requireSession(): Promise<SessionData> {
  const session = await readSession();
  if (!session) redirect(`/${await getLocale()}/login`);
  return session;
}

export type Access = { allowed: boolean; session: SessionData; viewer: Viewer };

/**
 * Page guard. `const access = await requireAccess(pageAccess.companies)`, then
 * `if (!access.allowed) return <NoAccess />`. The platform owner is always allowed.
 */
export async function requireAccess(rule: AccessRule): Promise<Access> {
  const session = await requireSession();
  const viewer = viewerOf(session);
  return { allowed: canAccess(viewer, rule), session, viewer };
}

/** Full address of the signed-in person's photo, or null. */
export function photoUrl(session: SessionData): string | null {
  try {
    return imageUrl(getServerSettings().imageBaseUrl, session.user.photo);
  } catch {
    return null;
  }
}

/** Full address of the photo's small thumbnail (made by the backend after upload), or null. */
export function thumbnailUrl(session: SessionData): string | null {
  const key = thumbnailKey(session.user.photo);
  if (!key) return null;
  try {
    return imageUrl(getServerSettings().imageBaseUrl, key);
  } catch {
    return null;
  }
}
