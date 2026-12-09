import { cn } from "@/lib/cn";

export type StatusTone = "success" | "pending" | "progress" | "danger" | "info" | "neutral";

const dots: Record<StatusTone, string> = {
  success: "bg-success",
  pending: "bg-pending",
  progress: "bg-progress",
  danger: "bg-danger",
  info: "bg-info",
  neutral: "bg-outline-strong",
};

/* A light tint of the status colour behind dark text keeps the words at 7:1 or better. */
const tints: Record<StatusTone, string> = {
  success: "bg-success/12 border-success/40",
  pending: "bg-pending/15 border-pending/50",
  progress: "bg-progress/12 border-progress/40",
  danger: "bg-danger/10 border-danger/40",
  info: "bg-info/12 border-info/40",
  neutral: "bg-surface-muted border-outline",
};

/** Status as words plus a coloured dot. Colour is never the only signal. */
export function StatusBadge({ tone, children, className }: { tone: StatusTone; children: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-pill border px-3 py-1 text-caption font-semibold whitespace-nowrap text-fg",
        tints[tone],
        className,
      )}
    >
      <span aria-hidden="true" className={cn("size-2.5 flex-none rounded-pill", dots[tone])} />
      {children}
    </span>
  );
}

/** A number in a pill, for menu items and the notifications button. */
export function CountBadge({ count, className, max = 99 }: { count: number; className?: string; max?: number }) {
  if (count <= 0) return null;
  const text = count > max ? `${max}+` : String(count);
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex h-6 min-w-6 items-center justify-center rounded-pill bg-danger px-1.5 text-caption leading-none font-bold text-on-danger tabular-nums",
        className,
      )}
    >
      {text}
    </span>
  );
}
