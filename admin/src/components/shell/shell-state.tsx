"use client";

import { createContext, use, useLayoutEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";

import type { Viewer } from "@/config/access";
import type { MenuCounts } from "@/config/menu";

type ShellState = {
  viewer: Viewer;
  counts: MenuCounts;
  /** Merges new numbers (from the socket) into the badges. */
  updateCounts: (counts: MenuCounts) => void;
};

/**
 * The badge numbers live in a small store of their own, not in the context value. A new number then
 * redraws only the badges. A context change would also reach a page still arriving from the server,
 * and React would draw that page a second time in the browser (two copies for a moment).
 */
type CountsStore = {
  get: () => MenuCounts;
  subscribe: (onChange: () => void) => () => void;
  set: (counts: MenuCounts) => void;
  merge: (counts: MenuCounts) => void;
};

function sameCounts(a: MenuCounts, b: MenuCounts): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((key) => a[key as keyof MenuCounts] === b[key as keyof MenuCounts]);
}

function createCountsStore(initial: MenuCounts): CountsStore {
  let counts = initial;
  const listeners = new Set<() => void>();
  const change = (next: MenuCounts) => {
    if (sameCounts(counts, next)) return;
    counts = next;
    for (const listener of listeners) listener();
  };
  return {
    get: () => counts,
    subscribe: (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    set: change,
    merge: (next) => change({ ...counts, ...next }),
  };
}

type ShellContext = { viewer: Viewer; store: CountsStore };

const ShellStateContext = createContext<ShellContext | null>(null);

/**
 * What the menu and top bar show: who is signed in (for the menu rules) and the badge numbers.
 * The server sends fresh values on every page refresh; the socket updates them in between.
 */
export function ShellStateProvider({
  viewer,
  counts: serverCounts,
  children,
}: {
  viewer: Viewer;
  counts: MenuCounts;
  children: ReactNode;
}) {
  const [store] = useState(() => createCountsStore(serverCounts));
  const serverKey = JSON.stringify(serverCounts);
  // Fresh numbers from the server (a page refresh) replace what the socket sent.
  useLayoutEffect(() => {
    store.set(JSON.parse(serverKey) as MenuCounts);
  }, [store, serverKey]);
  const viewerKey = JSON.stringify(viewer);
  const value = useMemo<ShellContext>(
    () => ({ viewer: JSON.parse(viewerKey) as Viewer, store }),
    [viewerKey, store],
  );
  return <ShellStateContext value={value}>{children}</ShellStateContext>;
}

export function useShellState(): ShellState {
  const value = use(ShellStateContext);
  if (!value) throw new Error("useShellState() needs a <ShellStateProvider> above it.");
  const { viewer, store } = value;
  const counts = useSyncExternalStore(store.subscribe, store.get, store.get);
  return { viewer, counts, updateCounts: store.merge };
}
