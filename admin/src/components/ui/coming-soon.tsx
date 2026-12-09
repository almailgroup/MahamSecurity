import { Construction } from "lucide-react";

/** The placeholder shown on pages that are not built yet. Server Component. */
export function ComingSoon({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-card border border-outline bg-surface px-6 py-12 text-center">
      <span className="flex size-16 items-center justify-center rounded-pill bg-surface-muted text-fg">
        <Construction aria-hidden="true" className="size-8" strokeWidth={2} />
      </span>
      <p className="text-heading font-semibold text-fg">{title}</p>
      <p className="max-w-prose text-body text-fg-muted">{detail}</p>
    </div>
  );
}
