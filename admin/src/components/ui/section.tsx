import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/** A white card with a section heading (22px semibold). */
export function Section({
  title,
  description,
  children,
  className,
  id,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  const headingId = id ? `${id}-heading` : undefined;
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={cn("flex flex-col gap-5 rounded-card border border-outline bg-surface p-5 shadow-card sm:p-7", className)}
    >
      <div className="flex flex-col gap-1">
        <h2 id={headingId} className="text-heading font-semibold text-fg">
          {title}
        </h2>
        {description ? <div className="text-body text-fg-muted">{description}</div> : null}
      </div>
      {children}
    </section>
  );
}
