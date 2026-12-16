"use client";

import { createContext, use, useCallback, useMemo, useState, type ReactNode } from "react";

import type { Viewer } from "@/config/access";
import type { MenuCounts } from "@/config/menu";

type ShellState = {
  viewer: Viewer;
  counts: MenuCounts;
  /** Merges new numbers (from the socket) into the badges. */
  updateCounts: (counts: MenuCounts) => void;
};

const ShellStateContext = createContext<ShellState | null>(null);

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
  const serverKey = JSON.stringify(serverCounts);
  const [seenKey, setSeenKey] = useState(serverKey);
  const [counts, setCounts] = useState(serverCounts);
  if (seenKey !== serverKey) {
    setSeenKey(serverKey);
    setCounts(serverCounts);
  }
  const updateCounts = useCallback((next: MenuCounts) => setCounts((current) => ({ ...current, ...next })), []);
  const value = useMemo(() => ({ viewer, counts, updateCounts }), [viewer, counts, updateCounts]);
  return <ShellStateContext value={value}>{children}</ShellStateContext>;
}

export function useShellState(): ShellState {
  const value = use(ShellStateContext);
  if (!value) throw new Error("useShellState() needs a <ShellStateProvider> above it.");
  return value;
}
