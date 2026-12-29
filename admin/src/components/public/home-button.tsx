"use client";

import { House, LogIn } from "lucide-react";

import { ButtonLink } from "@/components/ui/button";

const icons = { dashboard: House, signIn: LogIn } as const;

/**
 * The one button of the not-found pages: the person's dashboard, or sign-in. The icon is chosen
 * here, in a Client Component, because icons passed as elements from a Server Component broke the
 * production build's rendering (Next 16.4.6, Turbopack).
 */
export function HomeButton({ href, kind, children }: { href: string; kind: keyof typeof icons; children: string }) {
  return (
    <ButtonLink href={href} icon={icons[kind]} size="lg" className="w-full sm:w-auto">
      {children}
    </ButtonLink>
  );
}
