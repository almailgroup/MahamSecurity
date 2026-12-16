"use client";

import { ArrowLeft, ArrowRight, Building2, ExternalLink, Pencil, Plus } from "lucide-react";

import { ButtonLink, type ButtonSize, type ButtonVariant } from "@/components/ui/button";

const icons = {
  add: Plus,
  edit: Pencil,
  back: ArrowLeft,
  forward: ArrowRight,
  company: Building2,
  external: ExternalLink,
} as const;

export type AreaIcon = keyof typeof icons;

/**
 * A link button whose icon is picked here, in a Client Component: Server Components pass the icon's
 * name, never the icon itself (see profile-link.tsx for why).
 */
export function AreaLink({
  href,
  icon,
  variant = "primary",
  size = "lg",
  className,
  ariaLabel,
  current,
  newTab,
  children,
}: {
  href: string;
  icon?: AreaIcon;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  ariaLabel?: string;
  /** Marks the link of the page or tab being shown. */
  current?: boolean;
  /** Opens in a new tab (files and photos on the storage). */
  newTab?: boolean;
  children: string;
}) {
  return (
    <ButtonLink
      href={href}
      variant={variant}
      size={size}
      icon={icon ? icons[icon] : undefined}
      flipIconInRtl={icon === "back" || icon === "forward"}
      className={className}
      aria-label={ariaLabel}
      aria-current={current ? "page" : undefined}
      {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children}
    </ButtonLink>
  );
}
