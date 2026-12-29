"use client";

import { CircleAlert, CircleCheck, Info, X } from "lucide-react";
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/cn";

import { IconButton } from "./button";

export type ToastKind = "success" | "error" | "info";

type Toast = { id: number; kind: ToastKind; message: string };

type ToastApi = {
  /** Success and info messages stay 6 seconds; errors stay until dismissed. */
  show: (kind: ToastKind, message: string) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
  dismiss: (id: number) => void;
};

/** How long success and info messages stay, in milliseconds (at least 5 seconds). */
export const TOAST_DURATION = 6000;

const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = use(ToastContext);
  if (!api) throw new Error("useToast() needs a <ToastProvider> above it.");
  return api;
}

const icons = { success: CircleCheck, error: CircleAlert, info: Info } as const;
const accents: Record<ToastKind, string> = {
  success: "border-s-success",
  error: "border-s-danger",
  info: "border-s-info",
};
const iconColours: Record<ToastKind, string> = {
  success: "text-fg",
  error: "text-danger-fg",
  info: "text-fg",
};

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: number) => void }) {
  const { t } = useI18n();
  const Icon = icons[toast.kind];
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (toast.kind === "error" || paused) return;
    const timer = window.setTimeout(() => onDismiss(toast.id), TOAST_DURATION);
    return () => window.clearTimeout(timer);
  }, [toast, paused, onDismiss]);

  return (
    <li
      className={cn(
        "pointer-events-auto flex w-full items-start gap-3 rounded-card border border-outline border-s-4 bg-surface py-3 ps-4 pe-2 shadow-raised",
        accents[toast.kind],
      )}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span className="flex h-control-md flex-none items-center">
        <Icon aria-hidden="true" className={cn("size-6", iconColours[toast.kind])} strokeWidth={2.25} />
      </span>
      <p className="flex min-h-control-md flex-1 items-center py-2 text-body text-fg">{toast.message}</p>
      <IconButton icon={X} label={t("a11y.dismiss")} onClick={() => onDismiss(toast.id)} />
    </li>
  );
}

/** Holds the toast region. It is always in the page so screen readers announce new messages. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback((kind: ToastKind, message: string) => {
    const id = nextId.current++;
    setToasts((list) => [...list.slice(-3), { id, kind, message }]);
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      show,
      dismiss,
      success: (message) => show("success", message),
      error: (message) => show("error", message),
      info: (message) => show("info", message),
    }),
    [show, dismiss],
  );

  return (
    <ToastContext value={api}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center p-4 md:justify-end md:p-6"
      >
        <ol className="flex w-full max-w-[30rem] flex-col gap-3">
          {toasts.map((toast) => (
            <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
          ))}
        </ol>
      </div>
    </ToastContext>
  );
}
