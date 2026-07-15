"use client";

import type React from "react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export type SelfiePreviewDetail = {
  label: string;
  value: string;
};

interface SelfiePreviewModalProps {
  imageUrl: string;
  closeLabel: string;
  onClose: () => void;
  /** Primary heading (e.g. Reminder #2 / Check In) */
  title?: string;
  /** Small status chip next to title */
  badge?: string;
  details?: SelfiePreviewDetail[];
  /** Fallback caption / alt text when title is not provided */
  imageAlt?: string;
}

const SelfiePreviewModal: React.FC<SelfiePreviewModalProps> = ({
  imageUrl,
  closeLabel,
  onClose,
  title,
  badge,
  details,
  imageAlt,
}) => {
  const [mounted, setMounted] = useState(false);
  const [hasError, setHasError] = useState(false);

  const heading = title || imageAlt || "";
  const hasHeader = Boolean(heading || badge || (details && details.length > 0));

  useEffect(() => {
    setMounted(true);
    setHasError(false);
  }, [imageUrl]);

  useEffect(() => {
    if (!imageUrl) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [imageUrl, onClose]);

  if (!imageUrl || !mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px] pointer-events-auto"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="relative flex w-full max-w-2xl max-h-[90vh] flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-2xl dark:bg-[#050505] dark:shadow-secondary/20"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={heading || "Selfie preview"}
      >
        {hasHeader ? (
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-5 py-4">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {heading ? (
                  <h3 className="truncate text-base font-semibold text-foreground">{heading}</h3>
                ) : null}
                {badge ? (
                  <Badge variant="lightWarning" size="sm" className="shrink-0">
                    {badge}
                  </Badge>
                ) : null}
              </div>
              {details && details.length > 0 ? (
                <dl className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {details.map((item) => (
                    <div key={`${item.label}-${item.value}`} className="min-w-0">
                      <dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                        {item.label}
                      </dt>
                      <dd className="truncate text-sm font-medium text-foreground">{item.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              title={closeLabel}
              aria-label={closeLabel}
              className="h-8 w-8 shrink-0 rounded-full bg-secondary/20 p-0 text-secondary hover:bg-secondary hover:text-white dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
              onClick={onClose}
            >
              <X size={16} />
            </Button>
          </div>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            title={closeLabel}
            aria-label={closeLabel}
            className="absolute right-3 top-3 z-10 h-8 w-8 rounded-full bg-black/40 p-0 text-white hover:bg-black/60"
            onClick={onClose}
          >
            <X size={16} />
          </Button>
        )}

        <div className="min-h-0 flex-1 overflow-auto bg-muted/30 p-4 dark:bg-black/40">
          {hasError ? (
            <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border px-6 py-10 text-center text-sm text-muted-foreground">
              <span>Failed to load image</span>
              <span className="max-w-full break-all text-xs opacity-70">{imageUrl}</span>
            </div>
          ) : (
            <img
              src={imageUrl}
              alt={heading || "Selfie"}
              className="mx-auto max-h-[calc(90vh-8rem)] w-full rounded-xl object-contain"
              onError={() => setHasError(true)}
            />
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default SelfiePreviewModal;
