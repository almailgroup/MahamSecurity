import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

export type Detail = { label: string; value: ReactNode; ltr?: boolean };

/**
 * Label and value pairs (a description list). Empty values are written as `empty` so a missing
 * detail reads as "Not set" rather than a blank space. No client hooks: Server Components use it.
 */
export function DetailList({ items, empty, className }: { items: Detail[]; empty: string; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2", className)}>
      {items.map((item) => {
        const blank = item.value === null || item.value === undefined || item.value === "";
        return (
          <div key={item.label} className="flex min-w-0 flex-col gap-1">
            <dt className="text-caption font-medium text-fg-muted">{item.label}</dt>
            <dd className={cn("text-body break-words text-fg", blank && "text-fg-muted")}>
              {blank ? (
                empty
              ) : item.ltr ? (
                <bdi dir="ltr">{item.value}</bdi>
              ) : typeof item.value === "string" ? (
                // Typed text keeps its own direction (an English note on the Arabic page ends with its full stop).
                <bdi>{item.value}</bdi>
              ) : (
                item.value
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
