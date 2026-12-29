"use client";

import { Check, X } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

import { useI18n, useLocale } from "@/i18n/client";
import { cn } from "@/lib/cn";
import { capitalizeLabel } from "@/lib/text";

import { Button } from "./button";

/** A choice that can be switched on and off. 48px tall, 17px semibold, with a tick when on. */
export function Chip({
  selected,
  children,
  className,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & { selected: boolean; children: string }) {
  const locale = useLocale();
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "inline-flex min-h-control-md items-center gap-2 rounded-pill border-[1.5px] px-4 py-1.5 text-label leading-snug font-semibold transition-colors cursor-pointer",
        selected
          ? "border-selected bg-selected text-on-selected"
          : "border-outline-strong/50 bg-surface text-fg hover:border-outline-strong hover:bg-surface-muted",
        className,
      )}
      {...rest}
    >
      {selected ? <Check aria-hidden="true" className="size-icon flex-none" strokeWidth={2.5} /> : null}
      <span className="btn-label">{capitalizeLabel(children, locale)}</span>
    </button>
  );
}

/**
 * Visible filters: fields and chips laid out in a card. The "Clear filters" button only appears
 * when at least one filter is set.
 */
export function FilterBar({
  children,
  chips,
  active,
  onClear,
  summary,
  label,
  className,
}: {
  /** Search box and selects. */
  children?: ReactNode;
  /** Chip choices, shown under the fields. */
  chips?: ReactNode;
  /** True when something is filtered. */
  active: boolean;
  onClear: () => void;
  /** Result count in words, announced politely. */
  summary?: string;
  label?: string;
  className?: string;
}) {
  const { t } = useI18n();
  return (
    <section
      aria-label={label}
      className={cn("flex flex-col gap-4 rounded-card border border-outline bg-surface p-4 shadow-card sm:p-5", className)}
    >
      {children ? <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">{children}</div> : null}
      {chips ? <div className="flex flex-wrap gap-3">{chips}</div> : null}
      {summary || active ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline pt-4">
          <p aria-live="polite" className="text-body text-fg">
            {summary}
          </p>
          {active ? (
            <Button variant="ghost" size="md" icon={X} onClick={onClear}>
              {t("common.clearFilters")}
            </Button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
