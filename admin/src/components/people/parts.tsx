"use client";

import { ArrowLeft, ExternalLink, Pencil, Plus, QrCode, ShieldCheck } from "lucide-react";

import { ButtonLink, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { useI18n } from "@/i18n/client";

const icons = { add: Plus, edit: Pencil, back: ArrowLeft, external: ExternalLink, qr: QrCode, roles: ShieldCheck } as const;

export type PeopleLinkIcon = keyof typeof icons;

/** A link button whose icon is picked here: Server Components pass the icon's name only. */
export function PeopleLink({
  href,
  icon,
  variant = "primary",
  size = "lg",
  className,
  ariaLabel,
  newTab,
  children,
}: {
  href: string;
  icon?: PeopleLinkIcon;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  ariaLabel?: string;
  newTab?: boolean;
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
      aria-label={ariaLabel}
      {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children}
    </ButtonLink>
  );
}

/** "On" with a green dot or "Off" with a grey one. */
export function OnOffBadge({ active }: { active: boolean }) {
  const { t } = useI18n();
  return <StatusBadge tone={active ? "success" : "neutral"}>{active ? t("companyPeople.status.on") : t("companyPeople.status.off")}</StatusBadge>;
}
