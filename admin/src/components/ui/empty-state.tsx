import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/* No client hooks here, so Server Components can use EmptyState and pass it an icon. */

export function StateFrame({
  icon: Icon,
  iconClassName,
  children,
  action,
  className,
  role,
}: {
  icon: LucideIcon;
  iconClassName?: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
  role?: "status" | "alert";
}) {
  return (
    <div
      role={role}
      className={cn(
        "flex flex-col items-center gap-4 rounded-card border border-dashed border-outline-strong/40 bg-surface px-6 py-12 text-center",
        className,
      )}
    >
      <span className={cn("flex size-16 items-center justify-center rounded-pill bg-brand-soft text-brand", iconClassName)}>
        <Icon aria-hidden="true" className="size-8" strokeWidth={2} />
      </span>
      <div className="max-w-prose text-body text-fg">{children}</div>
      {action ? (
        <div className="flex w-full justify-center sm:w-auto [&>*]:w-full sm:[&>*]:w-auto">{action}</div>
      ) : null}
    </div>
  );
}

/** Nothing to show yet: an icon, one sentence and the one useful action. */
export function EmptyState({
  icon,
  children,
  action,
  className,
}: {
  icon: LucideIcon;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <StateFrame icon={icon} iconClassName="text-fg" action={action} className={className}>
      {children}
    </StateFrame>
  );
}
