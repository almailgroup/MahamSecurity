"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";

import { useRealtimeEvent } from "@/components/realtime/realtime-provider";
import { endSession } from "@/server/actions/auth";
import { loadMenuCountsAction, reloadPermissions } from "@/server/actions/session";

import { useShellState } from "./shell-state";

/** The socket events every signed-in page reacts to. Renders nothing. */
export function ShellEvents() {
  const router = useRouter();
  const { updateCounts } = useShellState();

  // The server signed this person out (password changed by an admin, account switched off…).
  // Its reason (an English sentence) becomes plain words on the sign-in page.
  useRealtimeEvent("forceLogout", (payload) => {
    startTransition(async () => {
      await endSession("forced", (payload as { reason?: unknown } | null)?.reason);
    });
  });

  // The sub admin's or company staff member's role changed: reload the permissions, then the menu and page follow.
  useRealtimeEvent("roleUpdated", () => {
    startTransition(async () => {
      const result = await reloadPermissions();
      if (!result.ok && result.error.kind === "signedOut") await endSession("ended");
      else router.refresh();
    });
  });

  useRealtimeEvent("notificationCount", (payload) => {
    const count = Number((payload as { count?: unknown } | null)?.count);
    if (Number.isFinite(count)) updateCounts({ notifications: Math.max(0, count) });
  });

  useRealtimeEvent("notification", () => {
    void loadMenuCountsAction().then((result) => {
      if (result.ok) updateCounts(result.data);
    });
  });

  return null;
}
