"use client";

import type { LucideIcon } from "lucide-react";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import {
  cloneElement,
  isValidElement,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
} from "react";

import { useI18n, useLocale } from "@/i18n/client";
import { cn } from "@/lib/cn";
import { capitalizeLabel } from "@/lib/text";

export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";

/**
 * An icon: a Lucide component (`icon={Plus}`) in Client Components, or an element
 * (`icon={<Plus />}`) when the button is used from a Server Component, because components
 * cannot be passed from the server to the client.
 */
export type IconProp = LucideIcon | ReactElement<{ className?: string }>;

export function renderIcon(icon: IconProp, className: string, strokeWidth = 2.25): ReactNode {
  if (isValidElement(icon)) {
    return cloneElement(icon, { className: cn(className, icon.props.className), "aria-hidden": "true" } as {
      className?: string;
    });
  }
  const Icon = icon;
  return <Icon aria-hidden="true" className={className} strokeWidth={strokeWidth} />;
}
/** lg: 56px, the main action of a page or form. md: 48px, actions in rows, cards and toolbars. */
export type ButtonSize = "lg" | "md";

const base =
  "relative inline-flex max-w-full items-center justify-center rounded-control border-[1.5px] text-center font-semibold leading-snug select-none transition-[color,background-color,border-color,box-shadow] duration-150 cursor-pointer";

const sizes: Record<ButtonSize, string> = {
  lg: "min-h-control-lg px-6 py-2 text-body",
  md: "min-h-control-md px-5 py-1.5 text-label",
};

const variants: Record<ButtonVariant, string> = {
  primary: "border-transparent bg-brand text-on-brand shadow-[0_1px_2px_rgb(15_23_42/0.18)] hover:bg-brand-hover",
  secondary: "border-outline-strong/50 bg-surface text-fg shadow-[0_1px_2px_rgb(15_23_42/0.06)] hover:border-outline-strong hover:bg-surface-muted",
  danger: "border-transparent bg-danger text-on-danger shadow-[0_1px_2px_rgb(15_23_42/0.18)] hover:bg-danger-hover",
  ghost: "border-transparent bg-transparent text-brand underline decoration-2 decoration-brand/40 underline-offset-4 hover:bg-brand-soft hover:decoration-brand",
};

const disabledStyles: Record<ButtonVariant, string> = {
  primary: "border-transparent bg-disabled-bg text-disabled-fg cursor-not-allowed",
  secondary: "border-outline bg-disabled-bg text-disabled-fg cursor-not-allowed",
  danger: "border-transparent bg-disabled-bg text-disabled-fg cursor-not-allowed",
  ghost: "border-transparent bg-transparent text-disabled-fg no-underline cursor-not-allowed",
};

export function buttonClasses({
  variant = "primary",
  size = "lg",
  fullWidth = false,
  disabled = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  disabled?: boolean;
  className?: string;
}): string {
  return cn(
    base,
    sizes[size],
    disabled ? disabledStyles[variant] : variants[variant],
    fullWidth && "w-full",
    className,
  );
}

function ButtonContent({
  icon,
  iconPosition = "start",
  flipIconInRtl,
  busy,
  children,
}: {
  icon?: IconProp;
  iconPosition?: "start" | "end";
  flipIconInRtl?: boolean;
  busy?: boolean;
  children: ReactNode;
}) {
  const locale = useLocale();
  const slot =
    busy || icon ? (
      <span className="btn-icon-slot">
        {busy ? (
          <LoaderCircle aria-hidden="true" className="size-icon animate-spin" strokeWidth={2.25} />
        ) : icon ? (
          renderIcon(icon, cn("size-icon", flipIconInRtl && "rtl:-scale-x-100"))
        ) : null}
      </span>
    ) : null;
  const atEnd = iconPosition === "end" && !busy;
  return (
    <span className="inline-flex items-start gap-2">
      {atEnd ? null : slot}
      <span className="btn-label">{capitalizeLabel(children, locale)}</span>
      {atEnd ? slot : null}
    </span>
  );
}

type CommonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Icon shown before the label (at the logical start). */
  icon?: IconProp;
  /** Keep "start". "end" is only for Next-style buttons whose arrow follows the word. */
  iconPosition?: "start" | "end";
  /** Mirror the icon in right-to-left languages (arrows and chevrons that point). */
  flipIconInRtl?: boolean;
  fullWidth?: boolean;
  children: ReactNode;
};

export type ButtonProps = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
    /** Shows a spinner, keeps the size and blocks clicks. Focus stays on the button. */
    busy?: boolean;
    ref?: Ref<HTMLButtonElement>;
  };

/** A button that always shows its word. */
export function Button({
  variant = "primary",
  size = "lg",
  icon,
  iconPosition,
  flipIconInRtl,
  fullWidth,
  busy = false,
  disabled = false,
  type = "button",
  className,
  onClick,
  children,
  ref,
  ...rest
}: ButtonProps) {
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (busy) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled && !busy}
      aria-disabled={busy || undefined}
      aria-busy={busy || undefined}
      data-busy={busy || undefined}
      className={buttonClasses({
        variant,
        size,
        fullWidth,
        disabled: disabled && !busy,
        className: cn(busy && "cursor-progress", className),
      })}
      onClick={handleClick}
      {...rest}
    >
      <ButtonContent icon={icon} iconPosition={iconPosition} flipIconInRtl={flipIconInRtl} busy={busy}>
        {children}
      </ButtonContent>
    </button>
  );
}

export type ButtonLinkProps = CommonProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "children" | "href"> & {
    href: string;
    prefetch?: boolean;
  };

/** Looks like a button, navigates like a link. */
export function ButtonLink({
  variant = "primary",
  size = "lg",
  icon,
  iconPosition,
  flipIconInRtl,
  fullWidth,
  className,
  children,
  href,
  ...rest
}: ButtonLinkProps) {
  return (
    <Link href={href} className={buttonClasses({ variant, size, fullWidth, className })} {...rest}>
      <ButtonContent icon={icon} iconPosition={iconPosition} flipIconInRtl={flipIconInRtl}>
        {children}
      </ButtonContent>
    </Link>
  );
}

export type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  /** Required: the button has no visible word, so this is its name for screen readers. */
  label: string;
  icon: IconProp;
  variant?: "ghost" | "secondary";
  /** md: 48 × 48. lg: 56 × 56 (toolbars and headers). */
  size?: ButtonSize;
  /** Mirror the icon in right-to-left languages (back arrows, chevrons). */
  flipInRtl?: boolean;
  ref?: Ref<HTMLButtonElement>;
};

/** Only for close, back and clear-field, where the symbol is universal. */
export function IconButton({
  label,
  icon,
  variant = "ghost",
  size = "md",
  flipInRtl = false,
  type = "button",
  className,
  ref,
  ...rest
}: IconButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex flex-none items-center justify-center rounded-control border-[1.5px] transition-colors duration-150 cursor-pointer",
        size === "lg" ? "size-control-lg" : "size-control-md",
        variant === "secondary"
          ? "border-outline-strong/50 bg-surface text-fg hover:border-outline-strong hover:bg-surface-muted"
          : "border-transparent bg-transparent text-fg hover:bg-surface-muted",
        "disabled:cursor-not-allowed disabled:text-disabled-fg",
        className,
      )}
      {...rest}
    >
      {renderIcon(icon, cn("size-5", flipInRtl && "rtl:-scale-x-100"))}
    </button>
  );
}

/** Inline spinner with a word, for places that are not buttons. */
export function Spinner({ className }: { className?: string }) {
  const { t } = useI18n();
  return (
    <span role="status" className={cn("inline-flex items-center gap-3 text-fg-muted", className)}>
      <LoaderCircle aria-hidden="true" className="size-6 animate-spin" />
      <span>{t("common.loading")}</span>
    </span>
  );
}
