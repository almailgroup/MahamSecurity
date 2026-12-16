"use client";

import { ArrowLeft, Pencil, Plus, ShieldCheck, Users } from "lucide-react";

import { ButtonLink, type ButtonSize, type ButtonVariant } from "@/components/ui/button";

const icons = { add: Plus, edit: Pencil, back: ArrowLeft, roles: ShieldCheck, people: Users } as const;

/**
 * A link button whose icon is picked here, in a Client Component: Server Components pass the
 * icon's name, never the icon itself (see profile-link.tsx for why).
 */
export function TeamLink({
  href,
  icon,
  variant = "primary",
  size = "lg",
  className,
  children,
}: {
  href: string;
  icon?: keyof typeof icons;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: string;
}) {
  return (
    <ButtonLink
      href={href}
      variant={variant}
      size={size}
      icon={icon ? icons[icon] : undefined}
      flipIconInRtl={icon === "back"}
      className={className}
    >
      {children}
    </ButtonLink>
  );
}
