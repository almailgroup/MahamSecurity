"use client";

import { CircleAlert, LoaderCircle, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";

import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/cn";

import { Button } from "./button";
import { StateFrame } from "./empty-state";

/** Something failed to load, with a Try again button. */
export function ErrorState({
  children,
  onRetry,
  retrying = false,
  className,
}: {
  children: ReactNode;
  onRetry?: () => void;
  retrying?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  return (
    <StateFrame
      role="alert"
      icon={CircleAlert}
      iconClassName="text-danger-fg"
      className={className}
      action={
        onRetry ? (
          <Button variant="primary" size="lg" icon={RefreshCw} onClick={onRetry} busy={retrying}>
            {t("common.tryAgain")}
          </Button>
        ) : null
      }
    >
      {children}
    </StateFrame>
  );
}

/** Loading, always with the word "Loading…". `variant="skeleton"` shows grey rows instead of a spinner. */
export function LoadingState({
  variant = "spinner",
  rows = 3,
  className,
}: {
  variant?: "spinner" | "skeleton";
  rows?: number;
  className?: string;
}) {
  const { t } = useI18n();
  if (variant === "skeleton") {
    return (
      <div
        role="status"
        className={cn("flex flex-col gap-3 rounded-card border border-outline bg-surface p-4 shadow-card", className)}
      >
        <span className="text-label font-medium text-fg-muted">{t("common.loading")}</span>
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} aria-hidden="true" className="skeleton h-row rounded-control" />
        ))}
      </div>
    );
  }
  return (
    <div
      role="status"
      className={cn(
        "flex flex-col items-center gap-4 rounded-card border border-outline bg-surface px-6 py-10 text-center",
        className,
      )}
    >
      <LoaderCircle aria-hidden="true" className="size-10 animate-spin text-fg" strokeWidth={2} />
      <span className="text-body font-medium text-fg">{t("common.loading")}</span>
    </div>
  );
}
