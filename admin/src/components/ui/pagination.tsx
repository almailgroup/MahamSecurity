"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/cn";

import { Button, ButtonLink } from "./button";

type PaginationProps = {
  page: number;
  totalPages: number;
  className?: string;
} & (
  | { onPageChange: (page: number) => void; hrefForPage?: never }
  | { hrefForPage: (page: number) => string; onPageChange?: never }
);

/** Big Previous / Next buttons and the words "Page 2 of 10". No tiny page numbers. */
export function Pagination({ page, totalPages, className, onPageChange, hrefForPage }: PaginationProps) {
  const { t } = useI18n();
  if (totalPages <= 1) return null;
  const hasPrevious = page > 1;
  const hasNext = page < totalPages;

  const step = (target: number, enabled: boolean, label: string, which: "previous" | "next") => {
    const icon = which === "previous" ? ChevronLeft : ChevronRight;
    if (hrefForPage && enabled) {
      return (
        <ButtonLink
          href={hrefForPage(target)}
          variant="secondary"
          size="lg"
          icon={icon}
          iconPosition={which === "next" ? "end" : "start"}
          flipIconInRtl
          rel={which === "previous" ? "prev" : "next"}
        >
          {label}
        </ButtonLink>
      );
    }
    return (
      <Button
        variant="secondary"
        size="lg"
        icon={icon}
        iconPosition={which === "next" ? "end" : "start"}
        flipIconInRtl
        disabled={!enabled}
        onClick={() => onPageChange?.(target)}
      >
        {label}
      </Button>
    );
  };

  return (
    <nav
      aria-label={t("a11y.pagination")}
      className={cn("flex flex-wrap items-center justify-between gap-3", className)}
    >
      {step(page - 1, hasPrevious, t("common.previous"), "previous")}
      <p
        className="order-first w-full text-center text-body font-semibold text-fg sm:order-none sm:w-auto"
        aria-live="polite"
      >
        {t("common.pageOf", { page, total: totalPages })}
      </p>
      {step(page + 1, hasNext, t("common.next"), "next")}
    </nav>
  );
}
