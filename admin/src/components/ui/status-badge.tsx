import { cn } from "@/lib/cn";

export type StatusTone = "success" | "pending" | "progress" | "danger" | "info" | "neutral";

/* The status colour is only a small light with a soft halo; the words carry the meaning. */
const lights: Record<StatusTone, string> = {
  success: "bg-success ring-success/20",
  pending: "bg-pending ring-pending/25",
  progress: "bg-progress ring-progress/20",
  danger: "bg-danger ring-danger/20",
  info: "bg-info ring-info/20",
  neutral: "bg-outline-strong ring-outline-strong/20",
};

/** Status as words on a quiet grey chip, with a coloured light. Colour is never the only signal. */
export function StatusBadge({ tone, children, className }: { tone: StatusTone; children: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-lg border border-outline bg-surface-muted px-2.5 py-0.5 text-caption font-medium whitespace-nowrap text-fg",
        className,
      )}
    >
      <span aria-hidden="true" className={cn("size-2 flex-none rounded-pill ring-[3px]", lights[tone])} />
      {children}
    </span>
  );
}

/** A number in a pill, for menu items and the notifications button: dark on light, light on dark. */
export function CountBadge({ count, className, max = 99 }: { count: number; className?: string; max?: number }) {
  if (count <= 0) return null;
  const text = count > max ? `${max}+` : String(count);
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex h-6 min-w-6 items-center justify-center rounded-pill bg-fg px-2 text-caption leading-none font-semibold text-surface tabular-nums",
        className,
      )}
    >
      {text}
    </span>
  );
}
