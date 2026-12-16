"use client";

import { createContext, use, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Socket } from "socket.io-client";

import { useI18n } from "@/i18n/client";
import { getSocketAuth } from "@/server/actions/session";

type Handler = (payload: unknown) => void;

/** "off": no socket address is set. "connecting": first try. "live": connected. "down": lost or refused. */
export type RealtimeStatus = "off" | "connecting" | "live" | "down";

type Realtime = {
  subscribe: (event: string, handler: Handler) => () => void;
  /** Sends an event when connected; returns false (and sends nothing) otherwise. */
  emit: (event: string, payload?: unknown) => boolean;
  /** Runs `handler` on every (re)connection. */
  onConnect: (handler: () => void) => () => void;
  status: () => RealtimeStatus;
  watchStatus: (listener: () => void) => () => void;
};

const RealtimeContext = createContext<Realtime | null>(null);

function createRealtime(initial: RealtimeStatus) {
  const handlers = new Map<string, Set<Handler>>();
  const connectHandlers = new Set<() => void>();
  const statusListeners = new Set<() => void>();
  let status: RealtimeStatus = initial;
  let socket: Socket | null = null;

  const realtime: Realtime = {
    subscribe(event, handler) {
      const set = handlers.get(event) ?? new Set<Handler>();
      set.add(handler);
      handlers.set(event, set);
      return () => {
        set.delete(handler);
      };
    },
    emit(event, payload) {
      if (!socket?.connected) return false;
      if (payload === undefined) socket.emit(event);
      else socket.emit(event, payload);
      return true;
    },
    onConnect(handler) {
      connectHandlers.add(handler);
      return () => {
        connectHandlers.delete(handler);
      };
    },
    status: () => status,
    watchStatus(listener) {
      statusListeners.add(listener);
      return () => {
        statusListeners.delete(listener);
      };
    },
  };

  const setStatus = (next: RealtimeStatus) => {
    if (status === next) return;
    status = next;
    statusListeners.forEach((listener) => listener());
  };

  const dispatch = (event: string, payload: unknown) => {
    handlers.get(event)?.forEach((handler) => {
      try {
        handler(payload);
      } catch {
        // One listener's mistake must not stop the others.
      }
    });
  };

  const attach = (next: Socket | null) => {
    socket = next;
    if (!next) return;
    next.onAny(dispatch);
    next.on("connect", () => {
      setStatus("live");
      connectHandlers.forEach((handler) => {
        try {
          handler();
        } catch {
          // Same as above.
        }
      });
    });
    next.on("disconnect", () => setStatus("down"));
    // Connection problems stay quiet: the page keeps working with its own data.
    next.on("connect_error", () => setStatus("down"));
  };

  return { realtime, attach, setStatus };
}

/**
 * One Socket.IO connection for the signed-in pages (websocket transport, `auth: { token, lang }`
 * like the old portal). The token comes from a Server Action, stays in memory only and is asked
 * for again on every reconnection, so a renewed token is used. With no socket address, or when
 * the server cannot be reached, pages keep working with their own data; only the chat and ticket
 * conversation screens say that live updates are off (see `LiveOffNote`).
 *
 * Features listen with `useRealtimeEvent("sosAlert", handler)`, send with `useRealtimeEmit()`,
 * re-ask for data after a reconnection with `useRealtimeConnect(handler)` and read
 * `useRealtimeStatus()`; they never open their own socket.
 */
export function RealtimeProvider({ socketUrl, children }: { socketUrl: string | null; children: ReactNode }) {
  const { locale } = useI18n();
  const [hub] = useState(() => createRealtime(socketUrl ? "connecting" : "off"));

  useEffect(() => {
    if (!socketUrl) {
      hub.setStatus("off");
      return;
    }
    hub.setStatus("connecting");
    let socket: Socket | null = null;
    let stopped = false;
    void (async () => {
      const first = await getSocketAuth().catch(() => null);
      if (stopped) return;
      if (!first) {
        hub.setStatus("down");
        return;
      }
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
      hub.attach(socket);
    })();
    return () => {
      stopped = true;
      socket?.disconnect();
      hub.attach(null);
    };
  }, [hub, socketUrl, locale]);

  return <RealtimeContext value={hub.realtime}>{children}</RealtimeContext>;
}

/** Runs `handler` for every `event` from the server while the component is on screen. */
export function useRealtimeEvent(event: string, handler: Handler) {
  const realtime = use(RealtimeContext);
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    if (!realtime) return;
    return realtime.subscribe(event, (payload) => latest.current(payload));
  }, [realtime, event]);
}

const noEmit = () => false;

/** `emit(event, payload)` on the shared socket; false when it is not connected. */
export function useRealtimeEmit(): (event: string, payload?: unknown) => boolean {
  const realtime = use(RealtimeContext);
  return realtime ? realtime.emit : noEmit;
}

/**
 * Runs `handler` now when connected, and again after every reconnection: the place to join rooms
 * and ask for data that only arrives over the socket.
 */
export function useRealtimeConnect(handler: () => void, enabled = true) {
  const realtime = use(RealtimeContext);
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    if (!realtime || !enabled) return;
    if (realtime.status() === "live") latest.current();
    return realtime.onConnect(() => latest.current());
  }, [realtime, enabled]);
}

const offStatus = () => "off" as const;
const noWatch = () => () => undefined;
const serverStatus = () => "connecting" as const;

/** The socket's state, updated as it connects and drops. */
export function useRealtimeStatus(): RealtimeStatus {
  const realtime = use(RealtimeContext);
  return useSyncExternalStore(realtime?.watchStatus ?? noWatch, realtime?.status ?? offStatus, serverStatus);
}
