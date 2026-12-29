"use client";

import type { LucideIcon } from "lucide-react";
import { useId } from "react";

import { useLocale } from "@/i18n/client";
import { cn } from "@/lib/cn";
import { capitalizeLabel } from "@/lib/text";

export type SegmentOption = { value: string; label: string; icon?: LucideIcon };

/**
 * Two or three choices side by side, one always chosen (radio buttons that look like a
 * segmented control). 48px tall, 17px semibold. On a narrow screen they stack: two choices below
 * 360px, three below 480px (three in a phone-wide row squeeze their words into many lines).
 */
export function SegmentedChoice({
  name,
  legend,
  options,
  value,
  onValueChange,
  className,
}: {
  name: string;
  legend: string;
  options: SegmentOption[];
  value: string;
  onValueChange: (value: string) => void;
  className?: string;
}) {
  const locale = useLocale();
  const base = useId();
  return (
    <fieldset className={cn("flex flex-col gap-2", className)}>
      <legend className="mb-2 text-label font-medium text-fg">{legend}</legend>
      <div
        className={cn(
          "grid auto-cols-fr grid-flow-row gap-1.5 rounded-control border-[1.5px] border-outline-strong/50 bg-surface-muted p-1",
          options.length > 2 ? "min-[480px]:grid-flow-col" : "min-[360px]:grid-flow-col",
        )}
      >
        {options.map((option) => {
          const id = `${base}-${option.value}`;
          const checked = option.value === value;
          const Icon = option.icon;
          return (
            <label
              key={option.value}
              htmlFor={id}
              className={cn(
                "relative flex min-h-control-md cursor-pointer items-center justify-center gap-2 rounded-[0.5rem] px-3 py-1.5 text-center text-label font-semibold transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus",
                checked ? "bg-selected text-on-selected shadow-[0_1px_3px_rgb(15_23_42/0.2)]" : "text-fg hover:bg-surface",
              )}
            >
              <input
                id={id}
                type="radio"
                name={name}
                value={option.value}
                checked={checked}
                onChange={() => onValueChange(option.value)}
                className="sr-only"
              />
              {Icon ? <Icon aria-hidden="true" className="size-icon flex-none" strokeWidth={2.25} /> : null}
              <span className="btn-label">{capitalizeLabel(option.label, locale)}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
