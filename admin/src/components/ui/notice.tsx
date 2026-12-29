import { CircleAlert, CircleCheck, Info } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

export type NoticeKind = "info" | "success" | "error";

const icons = { info: Info, success: CircleCheck, error: CircleAlert } as const;
const accents: Record<NoticeKind, string> = {
  info: "border-info/30 border-s-info bg-info/8",
  success: "border-success/30 border-s-success bg-success/8",
  error: "border-danger/30 border-s-danger bg-danger/6",
};
const iconColours: Record<NoticeKind, string> = {
  info: "text-info",
  success: "text-success",
  error: "text-danger-fg",
};

/**
 * A message that stays on the page (unlike a toast), in the toast's style: for example
 * "Your session has ended" above the sign-in form. Errors are announced at once.
 */
export function Notice({
  kind = "info",
  children,
  action,
  className,
}: {
  kind?: NoticeKind;
  children: ReactNode;
  /** A button under the text, such as Try again. */
  action?: ReactNode;
  className?: string;
}) {
  const Icon = icons[kind];
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-3 rounded-card border border-s-4 px-4 py-3.5",
        accents[kind],
        className,
      )}
    >
      <span className="flex min-h-7 flex-none items-center">
        <Icon
          aria-hidden="true"
          className={cn("size-6", iconColours[kind])}
          strokeWidth={2.25}
        />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <p className="text-body text-fg">{children}</p>
        {action ? <div className="flex flex-wrap gap-3 [&>*]:w-full sm:[&>*]:w-auto">{action}</div> : null}
      </div>
    </div>
  );
}
