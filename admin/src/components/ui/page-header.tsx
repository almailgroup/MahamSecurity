import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/**
 * Page title, a one-line description and the page's main action at the logical end.
 * On narrow screens the action goes full width under the title.
 */
export function PageHeader({
  title,
  description,
  note,
  action,
  className,
}: {
  title: string;
  description?: string;
  /** A short fact under the description, for example the number of rows ("134 accounts"). */
  note?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "mb-6 flex flex-col gap-4 md:mb-8 md:flex-row md:items-start md:justify-between md:gap-8",
        className,
      )}
    >
      <div className="min-w-0">
        <h1 className="text-title font-bold text-fg">{title}</h1>
        {description ? <p className="mt-2 max-w-prose text-body text-fg-muted">{description}</p> : null}
        {note ? <p className="mt-2 text-body font-semibold text-fg">{note}</p> : null}
      </div>
      {action ? <div className="flex w-full flex-none md:w-auto [&>*]:w-full md:[&>*]:w-auto">{action}</div> : null}
    </header>
  );
}
