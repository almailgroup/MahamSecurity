"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/** Server data already shown once. A page loaded again brings new objects; a remembered page the same ones. */
const shownBefore = new WeakSet<object>();

/**
 * For pages that change live (SOS, tasks, support…). The browser remembers pages opened in the last
 * 30 seconds so they open again at once (`staleTimes` in next.config.ts). Live changes that came while
 * the page was closed are not in that copy, so when it is shown again, read it once more from the server.
 * `serverData` is a list or object the page got from the server.
 */
export function useFreshOnReturn(serverData: object) {
  const router = useRouter();
  // In development React runs effects twice on purpose; that second run is not a return.
  const handled = useRef<object | null>(null);
  useEffect(() => {
    if (handled.current === serverData) return;
    handled.current = serverData;
    if (shownBefore.has(serverData)) router.refresh();
    else shownBefore.add(serverData);
  }, [router, serverData]);
}
