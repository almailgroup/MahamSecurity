import "server-only";

import { refresh } from "next/cache";

import { readSessionUncached, writeSession } from "./session/store";
import type { SessionData, SessionUser } from "./session/types";

/**
 * Changes part of the stored user summary after a successful save, then refreshes the page so
 * the menu and top bar show it. Server Actions only. `base` is the session an `actionApi` call
 * returned (it may hold renewed tokens).
 */
export async function updateSessionUser(changes: Partial<SessionUser>, base?: SessionData | null): Promise<void> {
  const session = base ?? (await readSessionUncached());
  if (!session) return;
  await writeSession({ ...session, user: { ...session.user, ...changes } });
  refresh();
}
