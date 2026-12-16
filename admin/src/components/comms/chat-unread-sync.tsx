"use client";

import { useEffect, useRef } from "react";

import { useRealtimeEmit, useRealtimeEvent, useRealtimeStatus } from "@/components/realtime/realtime-provider";
import { useShellState } from "@/components/shell/shell-state";
import { positiveCount } from "@/lib/menu-counts";

/**
 * The Chat menu badge: the inbox's unread total (`meta.unreadTotal` of any `chatInbox` answer, the
 * total over every conversation whatever was searched), asked for on connecting and after each
 * chat change, like the old portal's badge. Renders nothing; with no socket the badge stays empty.
 */
export function ChatUnreadSync() {
  const { updateCounts } = useShellState();
  const emit = useRealtimeEmit();
  const status = useRealtimeStatus();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const ask = () => emit("chatGetInbox", { page: 1, limit: 1 });

  useEffect(() => {
    if (status === "live") emit("chatGetInbox", { page: 1, limit: 1 });
  }, [emit, status]);

  useRealtimeEvent("chatInbox", (payload) => {
    const meta = (payload as { meta?: { unreadTotal?: unknown } } | null)?.meta;
    if (meta && "unreadTotal" in meta) updateCounts({ chat: positiveCount(meta.unreadTotal) });
  });

  const later = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(ask, 500);
  };
  // Any of these can change the unread total.
  useRealtimeEvent("chatInboxUpdated", later);
  useRealtimeEvent("chatMessage", later);
  useRealtimeEvent("chatReadDone", later);
  useRealtimeEvent("chatCleared", later);
  useRealtimeEvent("chatConversationDeleted", later);
  useRealtimeEvent("chatGroupRemoved", later);
  useRealtimeEvent("chatGroupDeleted", later);

  return null;
}
