import Image from "next/image";

import { cn } from "@/lib/cn";

/** Maham logo with the product name. Works in Server and Client Components. */
export function BrandMark({
  title,
  subtitle,
  size = "md",
  className,
}: {
  title: string;
  subtitle?: string;
  size?: "md" | "lg";
  className?: string;
}) {
  const pixels = size === "lg" ? 72 : 44;
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <Image
        src="/maham-icon.png"
        alt=""
        width={pixels}
        height={pixels}
        priority={size === "lg"}
        className="flex-none rounded-control border border-outline bg-logo-bg"
      />
      <div className="flex min-w-0 flex-col">
        <span className={cn("font-bold text-fg", size === "lg" ? "text-heading" : "text-body leading-tight")}>
          {title}
        </span>
        {subtitle ? <span className="text-caption text-fg-muted">{subtitle}</span> : null}
      </div>
    </div>
  );
}
