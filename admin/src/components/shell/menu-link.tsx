"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { PrefetchOptions } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { useEffect, useRef, type ComponentProps } from "react";

/** How long the pointer stays on an item before its page loads: passing over the menu loads nothing. */
const HOVER_MS = 80;
/** Load the whole page, data included, not only its loading screen. */
const WHOLE_PAGE = { kind: "full" } as PrefetchOptions;

/**
 * A menu item's link. Its loading screen is ready as soon as the menu shows (Next.js does that for
 * every link). When the pointer rests on it, a finger touches it, or the keyboard reaches it, the
 * whole page starts loading too, so it is often ready by the time of the click.
 */
export function MenuLink({ href, onMouseEnter, onMouseLeave, onTouchStart, onFocus, onBlur, ...props }: ComponentProps<typeof Link> & { href: string }) {
  const router = useRouter();
  const timer = useRef<number | undefined>(undefined);
  const cancel = () => window.clearTimeout(timer.current);
  const loadSoon = () => {
    cancel();
    timer.current = window.setTimeout(() => router.prefetch(href, WHOLE_PAGE), HOVER_MS);
  };
  useEffect(() => cancel, []);
  return (
    <Link
      {...props}
      href={href}
      onMouseEnter={(event) => {
        loadSoon();
        onMouseEnter?.(event);
      }}
      onMouseLeave={(event) => {
        cancel();
        onMouseLeave?.(event);
      }}
      onFocus={(event) => {
        loadSoon();
        onFocus?.(event);
      }}
      onBlur={(event) => {
        cancel();
        onBlur?.(event);
      }}
      onTouchStart={(event) => {
        router.prefetch(href, WHOLE_PAGE);
        onTouchStart?.(event);
      }}
    />
  );
}
