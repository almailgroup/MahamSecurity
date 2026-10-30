"use client";

import { Input } from "@/components/ui/input";
import { APP_CURRENCY_SYMBOL } from "@/constants/currency";
import { cn } from "@/lib/utils";
import { Banknote } from "lucide-react";
import type { InputHTMLAttributes } from "react";

type PenaltyAmountInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "inputMode"> & {
  containerClassName?: string;
};

/** Penalty amount field with the same Banknote currency affordance used on Deduct penalty. */
export function PenaltyAmountInput({
  className,
  containerClassName,
  ...props
}: PenaltyAmountInputProps) {
  return (
    <div className={cn("relative", containerClassName)}>
      <span
        className={cn(
          "pointer-events-none absolute start-2.5 top-1/2 z-10 flex size-7 -translate-y-1/2 items-center justify-center rounded-full bg-foreground/10 text-muted-foreground",
          props.disabled && "opacity-50"
        )}
      >
        <Banknote className="size-3.5" aria-hidden />
      </span>
      <Input
        type="text"
        inputMode="decimal"
        autoComplete="off"
        className={cn(
          // Keep amount readable in dark mode even when disabled (opacity-50 washes out text).
          "ps-12 pe-14 text-foreground dark:text-white placeholder:text-muted-foreground",
          "disabled:opacity-100 disabled:text-foreground dark:disabled:text-white",
          "disabled:bg-muted/60 dark:disabled:bg-muted/40",
          className
        )}
        {...props}
      />
      <span
        className={cn(
          "pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground",
          props.disabled && "opacity-70"
        )}
      >
        {APP_CURRENCY_SYMBOL}
      </span>
    </div>
  );
}
