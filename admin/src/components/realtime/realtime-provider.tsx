"use client";

import { createContext, use, useEffect, useRef, useState, type ReactNode } from "react";
import type { Socket } from "socket.io-client";

import { useI18n } from "@/i18n/client";
import { getSocketAuth } from "@/server/actions/session";

type Handler = (payload: unknown) => void;
type Subscribe = (event: string, handler: Handler) => () => void;

const RealtimeContext = createContext<Subscribe | null>(null);

/**
 * One Socket.IO connection for the signed-in pages (websocket transport, `auth: { token, lang }`
 * like the old portal). The token comes from a Server Action, stays in memory only and is asked
 * for again on every reconnection, so a renewed token is used. With no socket address, or when
 * the server cannot be reached, nothing happens and nothing is shown: pages work without it.
 *
 * Later features listen with `useRealtimeEvent("sos", handler)`; they never open their own socket.
 */
export function RealtimeProvider({ socketUrl, children }: { socketUrl: string | null; children: ReactNode }) {
  const { locale } = useI18n();
  const handlers = useRef(new Map<string, Set<Handler>>());
  const [subscribe] = useState<Subscribe>(() => (event: string, handler: Handler) => {
    const set = handlers.current.get(event) ?? new Set<Handler>();
    set.add(handler);
    handlers.current.set(event, set);
    return () => {
      set.delete(handler);
    };
  });

  useEffect(() => {
    if (!socketUrl) return;
    let socket: Socket | null = null;
    let stopped = false;
    void (async () => {
      const first = await getSocketAuth().catch(() => null);
      if (!first || stopped) return;
      const { io } = await import("socket.io-client");
      if (stopped) return;
      socket = io(socketUrl, {
        transports: ["websocket"],
        reconnectionDelayMax: 30_000,
        auth: (send) => {
          getSocketAuth()
            .then((auth) => send({ token: auth?.token ?? "", lang: locale }))
            .catch(() => send({ token: "", lang: locale }));
        },
      });
      socket.onAny((event: string, payload: unknown) => {
        handlers.current.get(event)?.forEach((handler) => {
          try {
            handler(payload);
          } catch {
            // One listener's mistake must not stop the others.
          }
        });
      });
      // Connection problems stay quiet: the page keeps working with its own data.
      socket.on("connect_error", () => undefined);
    })();
    return () => {
      stopped = true;
      socket?.disconnect();
    };
  }, [socketUrl, locale]);

  return <RealtimeContext value={subscribe}>{children}</RealtimeContext>;
}

/** Runs `handler` for every `event` from the server while the component is on screen. */
export function useRealtimeEvent(event: string, handler: Handler) {
  const subscribe = use(RealtimeContext);
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    if (!subscribe) return;
    return subscribe(event, (payload) => latest.current(payload));
  }, [subscribe, event]);
}
