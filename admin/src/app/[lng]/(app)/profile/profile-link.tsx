"use client";

import { KeyRound, Mail, ShieldCheck, Smartphone } from "lucide-react";

import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/cn";

const icons = { email: Mail, mobile: Smartphone, password: KeyRound, twoStep: ShieldCheck } as const;

/**
 * A secondary link button on the profile page. The icon is chosen here, in a Client Component:
 * passing these Lucide icons as elements from the Server Component broke the production build's
 * rendering (Next 16.4.6, Turbopack), because the same icons are also used by client code.
 */
export function ProfileLink({
  href,
  icon,
  className,
  children,
}: {
  href: string;
  icon: keyof typeof icons;
  className?: string;
  children: string;
}) {
  return (
    <ButtonLink href={href} variant="secondary" size="md" icon={icons[icon]} className={cn(className)}>
      {children}
    </ButtonLink>
  );
}
