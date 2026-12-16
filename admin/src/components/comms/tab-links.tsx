"use client";

import Link from "next/link";

import { CountBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/cn";

export type TabLink = { id: string; label: string; href: string; count?: number; countLabel?: string };

/**
 * Views of one page as pill-shaped links (the address keeps the choice, so Back works). The current
 * one is filled and marked for screen readers.
 */
export function TabLinks({ tabs, current, label }: { tabs: TabLink[]; current: string; label: string }) {
  if (tabs.length < 2) return null;
  return (
    <nav aria-label={label} className="flex flex-wrap gap-3">
      {tabs.map((tab) => {
        const active = tab.id === current;
        return (
          <Link
            key={tab.id}
            href={tab.href}
            scroll={false}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-control-md items-center gap-2 rounded-pill border-2 px-5 py-1.5 text-label font-semibold transition-colors",
              active ? "border-selected bg-selected text-on-selected" : "border-outline-strong bg-surface text-fg hover:bg-surface-muted",
            )}
          >
            {tab.label}
            {tab.count ? <CountBadge count={tab.count} /> : null}
            {tab.count && tab.countLabel ? <span className="sr-only">{tab.countLabel}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
