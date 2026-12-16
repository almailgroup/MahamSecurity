"use client";

import { ClipboardCheck, Send, type LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";

/**
 * The last step before saving or sending: one sentence of who gets it and in which languages, what
 * else happens, then the main button. Same native modal as ConfirmDialog (Escape and the backdrop
 * go back), but the main button is the brand colour: this is not a destructive action.
 */
export function ReviewDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  busy = false,
  sending = false,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
  /** A send (paper plane) rather than a save. */
  sending?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const bodyId = useId();
  const Icon: LucideIcon = sending ? Send : ClipboardCheck;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      returnFocus.current = document.activeElement as HTMLElement | null;
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
      confirmRef.current?.focus();
    } else if (!open && dialog.open) {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
      if (returnFocus.current?.isConnected) returnFocus.current.focus();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="confirm-dialog"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      onClick={(event) => {
        if (event.target === ref.current && !busy) onCancel();
      }}
    >
      <div className="flex flex-col gap-5 p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-12 flex-none items-center justify-center rounded-pill bg-surface-muted text-fg">
            <Icon aria-hidden="true" className="size-6" strokeWidth={2.25} />
          </span>
          <h2 id={titleId} className="pt-2 text-heading font-semibold text-fg">
            {title}
          </h2>
        </div>
        <div id={bodyId} className="flex flex-col gap-3 text-body text-fg">
          {children}
        </div>
        <ButtonRow stack="always">
          <Button variant="secondary" size="lg" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button ref={confirmRef} size="lg" icon={Icon} onClick={onConfirm} busy={busy}>
            {confirmLabel}
          </Button>
        </ButtonRow>
      </div>
    </dialog>
  );
}
